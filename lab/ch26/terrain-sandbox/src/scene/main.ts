/**
 * ch26 入口 —— 生态地形沙盘 demo 装配（装配层交付）：地形 + 散布 + 巡检路径 + 相机 + HUD。
 *
 * 三模块接线面（接口契约冻结，接缝只传数据）：
 *   heightfield（高程噪声地形）→ instanced-scatter（植被/岩石两族实例化网格）
 *                              → patrol-path（巡检路径折线可视化）
 * 相机复用 lab/ch07/camera-rig（复制件原样接入，沙盘尺度差异只落配置参数面：
 * fov/裁剪面按全域机位取值、缩放限位按 120 见方覆写，算法零改动）。
 *
 * 用法：web/index.html 默认交互态；?mode=dispose 首帧渲染后整机拆解，
 * HUD 三项读数与释放计数写入 window.__ch26State 供取数臂核对（沿 ch25 制式）。
 */
import * as THREE from 'three';
import { createHeightfield, DEFAULT_TERRAIN_CONFIG } from '../terrain/heightfield.ts';
import { buildAllPrototypes } from '../assets/prototypes.ts';
import { createScatterField } from '../scatter/instanced-scatter.ts';
import { createPatrolPath, DEFAULT_PATROL_WAYPOINTS } from '../path/patrol-path.ts';
// 复用自 lab/ch07/camera-rig：相机组件原样接入（复制件），取景算法不重写，差异只落配置参数面
import { CameraRig } from './camera-rig.ts';
import { DEFAULT_TUNING } from './controls-setup.ts';

declare global {
  interface Window {
    __ch26State?: {
      instances: { trees: number; rocks: number };
      hud: { instances: number; drawCalls: number; fps: number };
      pathPoints: number;
      disposed?: { geometries: number; textures: number };
    };
  }
}

// ---------- 场景与光照（装配层胶水） ----------
const app = document.getElementById('app') ?? document.body;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fb8d8);
scene.add(new THREE.AmbientLight(0xffffff, 0.45));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.2);
keyLight.position.set(60, 90, 40);
scene.add(keyLight);

// ---------- 渲染器（先建：相机取其 dom 做交互面） ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(app.clientWidth || 960, app.clientHeight || 600);
renderer.setPixelRatio(window.devicePixelRatio);
app.appendChild(renderer.domElement);

// ---------- 三模块接线（地形 → 散布 → 巡检路径） ----------
const heightfield = createHeightfield(DEFAULT_TERRAIN_CONFIG);
const terrainMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
const terrain = new THREE.Mesh(heightfield.geometry, terrainMaterial);
terrain.name = 'terrain';
scene.add(terrain);

const protos = buildAllPrototypes();
const field = createScatterField(heightfield, DEFAULT_TERRAIN_CONFIG, protos.tree, protos.rock);
scene.add(field.trees, field.rocks);

const patrolPath = createPatrolPath(heightfield, DEFAULT_PATROL_WAYPOINTS);
scene.add(patrolPath.line);

// ---------- 相机复用接入（ch7 camera-rig，只写配置差异不触算法） ----------
const rig = new CameraRig(
  renderer.domElement,
  // 配置参数差异：沙盘 120 见方，fov/裁剪面按全域机位取值（ch7 组件参数面，算法零改动）
  { fov: 55, near: 0.1, far: 400, aspect: (app.clientWidth || 960) / (app.clientHeight || 600) },
  // 手感参数沿用 ch7 默认档
  DEFAULT_TUNING,
);
// 配置参数差异：缩放限位按沙盘尺度覆写（ch7 组件参数面，算法零改动）
rig.controls.minDistance = 20;
rig.controls.maxDistance = 260;
rig.perspective.position.set(90, 70, 90);
// 初始机位对准整片沙盘：包围盒自动取景（ch7 组件出口，零重写）
rig.frameObject(terrain);

// ---------- HUD（实例数 / Draw Call 数 / 帧率 三项读数） ----------
const hudInstances = document.getElementById('hud-instances');
const hudCalls = document.getElementById('hud-drawcalls');
const hudFps = document.getElementById('hud-fps');
const status = document.getElementById('status');

let lastCalls = 0;
let fps = 0;

function updateHud(): void {
  const instanceTotal = field.counts.trees + field.counts.rocks;
  if (hudInstances) hudInstances.textContent = `实例数 ${instanceTotal}`;
  if (hudCalls) hudCalls.textContent = `Draw Call 数 ${lastCalls}`;
  if (hudFps) hudFps.textContent = `帧率 ${fps}`;
}

// ---------- 状态留痕出口（取数臂读 window.__ch26State，沿 ch25 制式） ----------
function publishState(): void {
  window.__ch26State = {
    instances: { trees: field.counts.trees, rocks: field.counts.rocks },
    hud: {
      instances: field.counts.trees + field.counts.rocks,
      drawCalls: lastCalls,
      fps,
    },
    pathPoints: patrolPath.points.length,
  };
}

/** 整机拆解：路径/散布/资产/地形逐一 dispose + 退出场景，释放计数留痕（沿 ch25 制式） */
function teardownAndReport(publishTimer: number): void {
  const memory = renderer.info.memory;
  const before = { geometries: memory.geometries, textures: memory.textures };
  patrolPath.dispose();
  field.dispose();
  protos.tree.dispose();
  protos.rock.dispose();
  terrainMaterial.dispose();
  heightfield.dispose();
  scene.clear();
  window.clearInterval(publishTimer);
  const after = renderer.info.memory;
  const disposed = {
    geometries: before.geometries - after.geometries,
    textures: before.textures - after.textures,
  };
  window.__ch26State = {
    instances: { trees: 0, rocks: 0 },
    hud: { instances: 0, drawCalls: 0, fps: 0 },
    pathPoints: 0,
    disposed,
  };
  if (status) {
    status.textContent = `已拆解 · 释放几何=${disposed.geometries} · 释放贴图=${disposed.textures}`;
  }
}

// ---------- 主循环：相机推进 + 渲染 + HUD 刷新 + 帧率计量 + 定期留痕 ----------
const mode = new URLSearchParams(window.location.search).get('mode');
const publishTimer = window.setInterval(publishState, 500);
let frame = 0;
let fpsFrames = 0;
let fpsWindowStart = performance.now();

const loop = (): void => {
  frame += 1;
  rig.update();
  renderer.render(scene, rig.activeCamera);
  // Draw Call 数在渲染后立即取数：renderer.info.render.calls 为上一帧实际调用次数
  lastCalls = renderer.info.render.calls;
  // 帧率按 1 秒滚动窗口计量，窗口收口时刷一次 HUD
  fpsFrames += 1;
  const now = performance.now();
  if (now - fpsWindowStart >= 1000) {
    fps = Math.round((fpsFrames * 1000) / (now - fpsWindowStart));
    fpsFrames = 0;
    fpsWindowStart = now;
    updateHud();
  }
  if (frame % 10 === 0) updateHud();
  if (frame === 1) {
    updateHud();
    publishState();
    if (mode === 'dispose') teardownAndReport(publishTimer);
  }
  requestAnimationFrame(loop);
};

updateHud();
publishState();
renderer.render(scene, rig.activeCamera);
loop();
