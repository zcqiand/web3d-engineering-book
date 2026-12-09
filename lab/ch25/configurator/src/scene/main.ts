/**
 * ch25 入口 —— 智能舱室配置器 demo 装配（装配层交付）：三模块接线 + 相机复用接入
 * + LOD 三档接入 + HUD（当前配置/报价单/生效档）。
 *
 * 三模块接线面（config-state 模块接口契约）：
 *   config-state（配置单一数据源）→ variant-manager（变体切换+材质联动）
 *                                 → ambient-linkage（氛围灯两路联动）
 *                                 → quote-mapper（报价映射，装配层，订阅同一配置源）
 * 数据流：任一 UI 写入 configState.set → 三模块各自订阅联动 → 报价单实时刷新。
 *
 * 用法：web/index.html 默认交互态；?mode=dispose 首帧渲染后执行整机拆解，
 * 把 renderer.info.memory 释放计数写入 window.__ch25State 供取数臂核对。
 */
import * as THREE from 'three';
import { createConfigState, type ConfigStateShape } from '../config/config-state.ts';
import { createVariantManager } from '../config/variant-manager.ts';
import { createAmbientLinkage } from '../light/ambient-linkage.ts';
import { buildAllFamilies, type AssetFamily } from '../assets/procedural-family.ts';
import { createQuoteMapper, type PriceTable, type QuoteLine } from '../quote/quote-mapper.ts';
import priceTableJson from '../quote/price-table.json';
// 复用自 lab/ch07/camera-rig：相机组件原样接入，取景算法不重写（初始视角对准舱室只写配置差异）
import { CameraRig } from './camera-rig.ts';
import { DEFAULT_TUNING } from './controls-setup.ts';
// 复用自 lab/ch24/lod-budget：LOD 三级切换控制器，档位枚举 high/mid/low 沿 ch24 口径
import { LodController, validateThresholds, type LodTier } from './lod-controller.ts';

const priceTable = priceTableJson as PriceTable;

declare global {
  interface Window {
    __ch25State?: {
      config: ConfigStateShape;
      quote: { lines: QuoteLine[]; total: number };
      tier: LodTier;
      tierJudgedDistance: number;
      applied: { seat: string; trim: string; ambient: string };
      disposed?: { geometries: number; textures: number };
    };
  }
}

// ---------- 场景与舱室壳体（装配层胶水：舱室为演示背景面，非三模块成员） ----------
const app = document.getElementById('app') ?? document.body;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1d24);

function buildCabinShell(): THREE.Group {
  const cabin = new THREE.Group();
  cabin.name = 'cabin-shell';
  const shellMaterial = new THREE.MeshStandardMaterial({ color: 0x353a44, roughness: 0.9 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 2.4), shellMaterial);
  floor.position.set(0, -0.03, 0);
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.6, 0.06), shellMaterial);
  backWall.position.set(0, 0.8, -1.2);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.6, 2.4), shellMaterial);
  leftWall.position.set(-1.6, 0.8, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.6, 2.4), shellMaterial);
  rightWall.position.set(1.6, 0.8, 0);
  // 基础照明：一盏环境光 + 一盏主方向光（氛围灯之外的常态照明）
  cabin.add(new THREE.AmbientLight(0xffffff, 0.35));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.1);
  keyLight.position.set(2, 3, 2);
  cabin.add(keyLight);
  cabin.add(floor, backWall, leftWall, rightWall);
  return cabin;
}

const cabin = buildCabinShell();
scene.add(cabin);

// ---------- 渲染器（先建：相机取其 dom 做交互面，LOD 档变调其呈现分辨率） ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(app.clientWidth || 640, app.clientHeight || 480);
const TIER_PIXEL_RATIO: Record<LodTier, number> = { high: 1.0, mid: 0.75, low: 0.55 };
renderer.setPixelRatio(TIER_PIXEL_RATIO.low * window.devicePixelRatio); // low 先行，判定后即调
app.appendChild(renderer.domElement);

// ---------- 三模块接线 ----------
const configState = createConfigState();
const families: AssetFamily[] = buildAllFamilies();

const variantManager = createVariantManager(scene, families, configState, {
  onVariantChange: () => {
    // 材质联动接线点：换挂即换材质（对象整体换挂，材质随变体走），HUD 即时刷新
    updateHud();
  },
});

const ambientLinkage = createAmbientLinkage(scene, configState);

const quoteMapper = createQuoteMapper(configState, priceTable);
quoteMapper.onChange(() => updateHud());

// ---------- 相机复用接入（ch7 camera-rig，只写配置差异不触算法） ----------
const rig = new CameraRig(
  renderer.domElement,
  // 配置参数差异：舱室尺度小，fov/裁剪面按舱内机位取值（ch7 组件参数面，算法零改动）
  { fov: 55, near: 0.05, far: 40, aspect: (app.clientWidth || 640) / (app.clientHeight || 480) },
  // 手感参数沿用 ch7 默认档
  DEFAULT_TUNING,
);
// 配置参数差异：缩放限位按舱室尺度收紧（ch7 组件参数面覆写，算法零改动）
rig.controls.minDistance = 0.6;
rig.controls.maxDistance = 14;
rig.perspective.position.set(1.6, 1.5, 2.2);
// 初始视角对准舱室：包围盒自动取景直接框整个舱室壳体（ch7 组件出口，零重写）
rig.frameObject(cabin);

// ---------- LOD 三档接入（ch24 控制器，high/mid/low 沿 ch24 枚举口径） ----------
// 阈值按舱室尺度取滞回带 1 个世界单位（进/退档错开防抖）；资产族本体为程序化单精度
// 程序化面，三档在本装配层的生效面=整景呈现分辨率（high=1.0 / mid=0.75 / low=0.55）。
const LOD_THRESHOLDS = { nearDown: 4, nearUp: 3, farDown: 9, farUp: 8 };
if (!validateThresholds(LOD_THRESHOLDS)) throw new Error('main: LOD 阈值滞回带非法');
const lodController = new LodController({
  thresholds: LOD_THRESHOLDS,
  onTierChange: (_from, to) => {
    renderer.setPixelRatio(TIER_PIXEL_RATIO[to] * window.devicePixelRatio);
    updateHud();
  },
});
// 判定距离（HUD 展示与留痕用）：控制器本体只持档位，距离由装配层逐帧喂入
let judgedDistance = 0;

// ---------- HUD（当前配置 / 报价单 / 生效档） ----------
const configLines = document.getElementById('config-lines');
const quoteLines = document.getElementById('quote-lines');
const quoteTotal = document.getElementById('quote-total');
const tierLines = document.getElementById('tier-lines');
const status = document.getElementById('status');

function updateHud(): void {
  const config = configState.get();
  if (configLines) {
    configLines.innerHTML =
      `座椅：${priceTable.items[config.seatVariant]?.label ?? config.seatVariant}<br>` +
      `内饰：${priceTable.items[config.trimVariant]?.label ?? config.trimVariant}<br>` +
      `氛围灯：${config.ambient.on ? `开 · 强度 ${config.ambient.intensity.toFixed(1)}` : '关'}`;
  }
  if (quoteLines && quoteTotal) {
    quoteLines.innerHTML = quoteMapper
      .lines()
      .map((line) => `<div class="quote-line"><span>${line.label}</span><span>￥${line.amount}</span></div>`)
      .join('');
    quoteTotal.textContent = `￥${quoteMapper.total()}`;
  }
  if (tierLines) {
    tierLines.textContent = `${lodController.tier}（判定距离 ${judgedDistance.toFixed(1)}）`;
  }
}

// ---------- 控制面板接线（UI → configState.set 单一入口） ----------
function markActive(selector: string, value: string | undefined): void {
  for (const button of Array.from(document.querySelectorAll<HTMLButtonElement>(selector))) {
    button.classList.toggle('active', button.dataset.seat === value || button.dataset.trim === value);
  }
}
for (const button of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-seat]'))) {
  button.addEventListener('click', () => {
    configState.set({ seatVariant: button.dataset.seat as ConfigStateShape['seatVariant'] });
  });
}
for (const button of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-trim]'))) {
  button.addEventListener('click', () => {
    configState.set({ trimVariant: button.dataset.trim as ConfigStateShape['trimVariant'] });
  });
}
const ambientOn = document.getElementById('ambient-on') as HTMLInputElement | null;
const ambientIntensity = document.getElementById('ambient-intensity') as HTMLInputElement | null;
function pushAmbient(): void {
  if (!ambientOn || !ambientIntensity) return;
  configState.set({ ambient: { on: ambientOn.checked, intensity: Number(ambientIntensity.value) } });
}
ambientOn?.addEventListener('change', pushAmbient);
ambientIntensity?.addEventListener('input', pushAmbient);

// 高亮态跟随配置源（订阅驱动，UI 不自持状态）
configState.subscribe(() => {
  const config = configState.get();
  markActive('[data-seat]', config.seatVariant);
  markActive('[data-trim]', config.trimVariant);
  if (ambientOn && ambientIntensity) {
    ambientOn.checked = config.ambient.on;
    ambientIntensity.value = String(config.ambient.intensity);
  }
  updateHud();
});
markActive('[data-seat]', configState.get().seatVariant);
markActive('[data-trim]', configState.get().trimVariant);

// ---------- 状态留痕出口（取数臂读 window.__ch25State） ----------
function publishState(): void {
  const applied: Record<string, string> = {};
  for (const family of families) {
    for (const child of scene.children) {
      // 挂载对象名=族前缀+变体名（variant-manager 挂载面）
      if (child.name.startsWith(`${family.id}-`)) applied[family.id] = child.name;
    }
  }
  window.__ch25State = {
    config: configState.get(),
    quote: { lines: quoteMapper.lines(), total: quoteMapper.total() },
    tier: lodController.tier,
    tierJudgedDistance: judgedDistance,
    applied: { seat: applied.seat ?? '-', trim: applied.trim ?? '-', ambient: applied.ambient ?? '-' },
  };
}

/** 整机拆解：三模块逐一 dispose + 壳体退出，释放计数留痕（取数臂核对口径） */
function teardownAndReport(publishTimer: number): void {
  const memory = renderer.info.memory;
  const before = { geometries: memory.geometries, textures: memory.textures };
  ambientLinkage.dispose();
  variantManager.dispose();
  quoteMapper.dispose();
  // 舱室壳体三样走同一释放纪律（装配层自有物件不豁免；共享材质去重后一次 dispose）
  const seenMaterials = new Set<THREE.Material>();
  cabin.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry.dispose();
      const material = mesh.material as THREE.Material;
      if (!seenMaterials.has(material)) {
        seenMaterials.add(material);
        material.dispose();
      }
    }
  });
  scene.clear();
  window.clearInterval(publishTimer);
  const after = renderer.info.memory;
  const disposed = {
    geometries: before.geometries - after.geometries,
    textures: before.textures - after.textures,
  };
  window.__ch25State = {
    config: configState.get(),
    quote: { lines: quoteMapper.lines(), total: quoteMapper.total() },
    tier: lodController.tier,
    tierJudgedDistance: judgedDistance,
    applied: { seat: '-', trim: '-', ambient: '-' },
    disposed,
  };
  if (status) {
    status.textContent = `已拆解 · 释放几何=${disposed.geometries} · 释放贴图=${disposed.textures}`;
  }
}

// ---------- 主循环：相机推进 + LOD 逐帧判定 + 定期留痕 ----------
const mode = new URLSearchParams(window.location.search).get('mode');
const publishTimer = window.setInterval(publishState, 500);
let frame = 0;
const loop = (): void => {
  frame += 1;
  rig.update();
  judgedDistance = rig.perspective.position.distanceTo(rig.controls.target);
  lodController.update(judgedDistance);
  renderer.render(scene, rig.activeCamera);
  if (frame % 10 === 0) updateHud();
  if (frame === 1) {
    updateHud();
    if (mode === 'dispose') teardownAndReport(publishTimer);
  }
  requestAnimationFrame(loop);
};

variantManager.apply(); // 初始挂载：按缺省配置对齐场景
renderer.render(scene, rig.activeCamera);
loop();
