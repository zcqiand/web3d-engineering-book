/**
 * ch24 入口 —— LOD 预算演示页：低模先行 + 滞回判档 + 释放管理。
 * 用法：index.html?mode=auto（自动推拉）/ ?mode=manual（滚轮推拉）/ ?dist=N（定距）
 * 读数：首帧渲染后取 renderer.info 计数与档位读数，写到 window.__ch24Readings
 * 与 window.__ch24State，供取数臂抓取；HUD 实时显示档位/距离/计数。
 */
import * as THREE from 'three';
import { setupDemo, autoDistance, DIST_MIN, DIST_MAX, type DemoMode } from './demo-scene.ts';
import { sampleFrameRate, formatReading, type Reading } from './perf-meter.ts';

declare global {
  interface Window {
    __ch24Readings?: Reading[];
    __ch24State?: { tier: string; requestedTier: string; distance: number };
  }
}

function readMode(): DemoMode {
  const raw = new URLSearchParams(window.location.search).get('mode') ?? 'manual';
  return raw === 'auto' ? 'auto' : 'manual';
}

function readDist(): number | null {
  const raw = new URLSearchParams(window.location.search).get('dist');
  if (raw === null) return null;
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) ? value : null;
}

const status = document.getElementById('status') ?? document.body;
const hud = document.getElementById('hud') ?? document.body;
const app = document.getElementById('app') ?? document.body;
const mode = readMode();
const dist = readDist();

const demo = setupDemo();
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(app.clientWidth || 640, app.clientHeight || 480);
app.appendChild(renderer.domElement);

// 定距/初始距离：dist 参数优先，否则按模式给初值（manual 起步 40=mid 带内）
if (dist !== null) {
  demo.camera.position.set(0, 4, dist);
  demo.camera.lookAt(0, 1.2, 0);
}

// manual 模式滚轮推拉（推近=前滚）
const onWheel = (event: WheelEvent): void => {
  event.preventDefault();
  const next = THREE.MathUtils.clamp(
    demo.camera.position.z + (event.deltaY > 0 ? 4 : -4),
    DIST_MIN,
    DIST_MAX,
  );
  demo.camera.position.set(0, 4, next);
  demo.camera.lookAt(0, 1.2, 0);
};
window.addEventListener('wheel', onWheel, { passive: false });

const startTime = performance.now();
let frame = 0;

const loop = (): void => {
  frame += 1;
  if (mode === 'auto') {
    const d = autoDistance(performance.now() - startTime);
    demo.camera.position.set(0, 4, d);
    demo.camera.lookAt(0, 1.2, 0);
  }
  demo.controller.update(demo.distance);
  renderer.render(demo.scene, demo.camera);
  if (frame % 10 === 0) {
    hud.textContent = `档位=${demo.controller.tier} 生效=${demo.activeTier} 距离=${demo.distance.toFixed(1)}`
      + ` 显存几何=${renderer.info.memory.geometries} 显存贴图=${renderer.info.memory.textures}`;
  }
  requestAnimationFrame(loop);
};
renderer.render(demo.scene, demo.camera);
loop();

// 读数留痕：帧率窗跑 2 秒后成组写入 window，状态行同步
const frameRate = await sampleFrameRate({
  raf: (callback) => requestAnimationFrame(() => callback(performance.now())),
  now: () => performance.now(),
  windowMs: 2000,
});
const memory = renderer.info.memory;
const readings: Reading[] = [
  { name: 'LOD 档位', value: demo.controller.tier === 'high' ? 3 : demo.controller.tier === 'mid' ? 2 : 1, unit: '档(high=3/mid=2/low=1)' },
  { name: '相机距离', value: Number(demo.distance.toFixed(1)), unit: '世界单位' },
  { name: '显存几何计数', value: memory.geometries, unit: '个' },
  { name: '显存贴图计数', value: memory.textures, unit: '张' },
  frameRate,
];
window.__ch24Readings = readings;
window.__ch24State = {
  tier: demo.controller.tier,
  requestedTier: demo.requestedTier,
  distance: demo.distance,
};
status.textContent = `形态=${mode} · ${readings.map(formatReading).join(' · ')}`;
