/**
 * ch23 入口 —— 三态经 URL 参数分别加载，供无头浏览器取数与截图。
 * 用法：index.html?mode=baseline / index.html?mode=instanced / index.html?mode=batched
 * 读数：首帧渲染后取 Draw Call 计数，再跑 2 秒帧率窗；完成后把结构化读数组
 * 写到 window.__ch23Readings 并更新页面状态行，供取数臂抓取。
 */
import * as THREE from 'three';
import { createStage, buildBaselineTrees } from './baseline-scene.ts';
import { buildInstancedTrees } from './instanced-forest.ts';
import { buildBatchedTrees } from './batched-merge.ts';
import { sampleDrawCalls, sampleFrameRate, formatReading, type Reading } from './perf-meter.ts';

type Mode = 'baseline' | 'instanced' | 'batched';
const MODES: readonly Mode[] = ['baseline', 'instanced', 'batched'];

declare global {
  interface Window {
    __ch23Readings?: Reading[];
  }
}

function readMode(): Mode {
  const raw = new URLSearchParams(window.location.search).get('mode') ?? 'baseline';
  return (MODES as readonly string[]).includes(raw) ? (raw as Mode) : 'baseline';
}

const status = document.getElementById('status') ?? document.body;
const app = document.getElementById('app') ?? document.body;
const mode = readMode();
const stage = createStage();

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(app.clientWidth || 640, app.clientHeight || 480);
app.appendChild(renderer.domElement);

if (mode === 'baseline') {
  const meshes = buildBaselineTrees(stage);
  status.textContent = `形态=baseline 物件数=${meshes.length}`;
} else if (mode === 'instanced') {
  const mesh = buildInstancedTrees(stage);
  status.textContent = `形态=instanced 实例数=${mesh.count}`;
} else {
  const batched = buildBatchedTrees(stage);
  status.textContent = `形态=batched 批内物件数=${batched.instanceCount}`;
}

renderer.render(stage.scene, stage.camera);

const meter = { getDrawCalls: () => renderer.info.render.calls };
const drawCalls = sampleDrawCalls(meter);
const frameRate = await sampleFrameRate({
  raf: (callback) => requestAnimationFrame(() => callback(performance.now())),
  now: () => performance.now(),
  windowMs: 2000,
});
const readings: Reading[] = [drawCalls, frameRate];
window.__ch23Readings = readings;
status.textContent = `${status.textContent} · ${readings.map(formatReading).join(' · ')}`;

const loop = (): void => {
  renderer.render(stage.scene, stage.camera);
  requestAnimationFrame(loop);
};
loop();
