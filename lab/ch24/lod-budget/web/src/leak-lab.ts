/**
 * leak-lab 挂件 —— 泄漏与规范释放对照实验页（arm2 实测挂件，独立于演示四模块）。
 * 只消费 asset-family / dispose-manager 既有模块，不改其本体逻辑。
 *
 * 实验设计：同一资产（high 档）逐轮「装载-渲染上传-卸载-移出场景-再渲染-采样」，
 * 两条路径各 20 轮，逐轮取 renderer.info.memory（geometries/textures 计数）：
 *   规范释放路径（先跑）：DisposeManager.release 逐一 dispose，计数回落、基线持平；
 *   泄漏路径（后跑）：releaseWithoutManager 只解引用不 dispose，计数逐轮爬升不回落。
 * 先跑规范路径再跑泄漏路径，两组曲线共用同一渲染器计数器且同基线起步，可直接对照。
 * 对照曲线画入页内 canvas（2D API 直出，非外挂绘图库），终态读数随文注。
 * 数据面：window.__leakLab = { done, baseline, dispose[], leak[] }，供取数臂抓取。
 */
import * as THREE from 'three';
import { createTierAsset } from './asset-family.ts';
import { DisposeManager, releaseWithoutManager } from './dispose-manager.ts';

/** 单轮采样：轮次 + 渲染器内存注册表计数 */
interface Sample {
  round: number;
  geometries: number;
  textures: number;
}

declare global {
  interface Window {
    __leakLab?: {
      done: boolean;
      baseline: Sample;
      dispose: Sample[];
      leak: Sample[];
    };
  }
}

const ROUNDS = 20;

const summary = document.getElementById('summary') ?? document.body;
const stage = document.getElementById('stage') ?? document.body;
const chartCanvas = document.getElementById('chart') as HTMLCanvasElement | null;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(320, 240);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x101623);
const camera = new THREE.PerspectiveCamera(50, 320 / 240, 0.1, 100);
camera.position.set(0, 2, 5);
camera.lookAt(0, 1, 0);
scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const key = new THREE.DirectionalLight(0xffffff, 1.0);
key.position.set(3, 6, 4);
scene.add(key);

const manager = new DisposeManager();

function renderOnce(): void {
  renderer.render(scene, camera);
}

function sample(round: number): Sample {
  const memory = renderer.info.memory;
  return { round, geometries: memory.geometries, textures: memory.textures };
}

renderOnce();
const baseline = sample(0);

const disposePath: Sample[] = [];
for (let i = 1; i <= ROUNDS; i += 1) {
  const asset = createTierAsset('high');
  const mesh = new THREE.Mesh(asset.geometry, asset.material);
  mesh.position.y = 1;
  scene.add(mesh);
  renderOnce();
  manager.register(`round-${i}`, asset);
  manager.release(`round-${i}`);
  scene.remove(mesh);
  renderOnce();
  disposePath.push(sample(i));
}

const leakPath: Sample[] = [];
for (let i = 1; i <= ROUNDS; i += 1) {
  const asset = createTierAsset('high');
  const mesh = new THREE.Mesh(asset.geometry, asset.material);
  mesh.position.y = 1;
  scene.add(mesh);
  renderOnce();
  releaseWithoutManager(scene, mesh);
  renderOnce();
  leakPath.push(sample(i));
}

window.__leakLab = { done: true, baseline, dispose: disposePath, leak: leakPath };

/** 曲线绘制：两组实测读数画入页内 canvas */
function drawChart(): void {
  const canvas = chartCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const width = canvas.width;
  const height = canvas.height;
  const left = 70;
  const right = 30;
  const top = 56;
  const bottom = 46;
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const maxCount = Math.max(
    baseline.geometries,
    ...disposePath.map((s) => s.geometries),
    ...leakPath.map((s) => s.geometries),
  ) + 1;

  ctx.fillStyle = '#101623';
  ctx.fillRect(0, 0, width, height);

  // 坐标网格
  ctx.strokeStyle = '#2a3550';
  ctx.fillStyle = '#8fa3c8';
  ctx.font = '13px sans-serif';
  ctx.lineWidth = 1;
  const ySteps = 5;
  for (let s = 0; s <= ySteps; s += 1) {
    const y = top + (plotH * s) / ySteps;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(left + plotW, y);
    ctx.stroke();
    const label = Math.round(maxCount - (maxCount * s) / ySteps);
    ctx.fillText(String(label), 12, y + 4);
  }
  ctx.fillText('轮次', left + plotW / 2 - 16, height - 10);
  ctx.fillText('渲染器内存计数（个/张）', 12, height - 28);
  for (const round of [1, 5, 10, 15, 20]) {
    const x = left + (plotW * (round - 1)) / (ROUNDS - 1);
    ctx.fillText(String(round), x - 6, top + plotH + 20);
  }

  const pointX = (round: number): number => left + (plotW * (round - 1)) / (ROUNDS - 1);
  const pointY = (count: number): number => top + plotH * (1 - count / maxCount);

  const drawSeries = (
    data: Sample[],
    pick: (s: Sample) => number,
    color: string,
    dashed: boolean,
  ): void => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.setLineDash(dashed ? [6, 5] : []);
    ctx.beginPath();
    data.forEach((s, idx) => {
      const x = pointX(s.round);
      const y = pointY(pick(s));
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    data.forEach((s) => {
      ctx.beginPath();
      ctx.arc(pointX(s.round), pointY(pick(s)), 3, 0, Math.PI * 2);
      ctx.fill();
    });
  };

  drawSeries(disposePath, (s) => s.geometries, '#7ad97a', false);
  drawSeries(disposePath, (s) => s.textures, '#7ad97a', true);
  drawSeries(leakPath, (s) => s.geometries, '#e88f6a', false);
  drawSeries(leakPath, (s) => s.textures, '#e88f6a', true);

  // 图例
  const legend: { color: string; dashed: boolean; text: string }[] = [
    { color: '#7ad97a', dashed: false, text: '规范释放·显存几何计数' },
    { color: '#7ad97a', dashed: true, text: '规范释放·显存贴图计数' },
    { color: '#e88f6a', dashed: false, text: '泄漏路径·显存几何计数' },
    { color: '#e88f6a', dashed: true, text: '泄漏路径·显存贴图计数' },
  ];
  legend.forEach((item, idx) => {
    const x = left + 14 + (idx % 2) * 330;
    const y = top - 34 + Math.floor(idx / 2) * 20;
    ctx.strokeStyle = item.color;
    ctx.fillStyle = item.color;
    ctx.lineWidth = 2.5;
    ctx.setLineDash(item.dashed ? [6, 5] : []);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 30, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#dfe6f3';
    ctx.font = '13px sans-serif';
    ctx.fillText(item.text, x + 38, y + 4);
  });
}
drawChart();

const leakEnd = leakPath[leakPath.length - 1];
const disposeEnd = disposePath[disposePath.length - 1];
summary.textContent = ''
  + `基线：显存几何计数（${baseline.geometries} 个）· 显存贴图计数（${baseline.textures} 张）｜`
  + `规范释放路径终态：显存几何计数（${disposeEnd.geometries} 个）· 显存贴图计数（${disposeEnd.textures} 张）｜`
  + `泄漏路径终态：显存几何计数（${leakEnd.geometries} 个）· 显存贴图计数（${leakEnd.textures} 张）｜`
  + `轮数：两路径各 ${ROUNDS} 轮`;
