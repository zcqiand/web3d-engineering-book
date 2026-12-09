import * as THREE from 'three';
import { params, type LabParams } from './params';
import { createDoorRig } from './scene-graph';
import { applyPivotMode } from './pivot-demo';
import { dumpMatrixChain } from './matrix-debug';

// 场景三件套沿用 ch01 模板底座（初始化清单回指第 1 章，不重讲）
const scene = new THREE.Scene(); scene.background = new THREE.Color('#1a1a2e');
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(3.4, 2.4, 3.8);
camera.lookAt(1.1, 1.1, 0);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio); renderer.setSize(window.innerWidth, window.innerHeight);
const app = document.querySelector<HTMLDivElement>('#app')!; app.appendChild(renderer.domElement);

// 光照沿模板双灯口径（环境光 + 一盏平行灯拉明暗面），配光参数语义回指 ch5，不重讲
scene.add(new THREE.AmbientLight('#ffffff', 0.5));
const keyLight = new THREE.DirectionalLight('#ffffff', 1.2);
keyLight.position.set(3, 5, 2);
scene.add(keyLight);

// 地面：开合方向需要一个参照面，门扇扫过的弧线才看得出来（中心随门洞右移对准取景）
const ground = new THREE.Mesh(
  new THREE.BoxGeometry(6, 0.1, 5),
  new THREE.MeshStandardMaterial({ color: '#2c2c44' }),
);
ground.position.set(0.9, -0.05, 0);
scene.add(ground);

// 三层门装：frame（父）→ leaf（子）→ handle（孙），挂接关系与传播路径见 scene-graph.ts
const rig = createDoorRig();
scene.add(rig.root);

// 控制条：开关门 + Pivot 两态切换 + 打印矩阵级联
const panel = document.createElement('div'); panel.className = 'panel'; app.appendChild(panel);
panel.innerHTML = '<button id="door"></button><button id="pivot"></button><button id="dump">打印矩阵级联</button>';
const doorButton = panel.querySelector<HTMLButtonElement>('#door')!;
const pivotButton = panel.querySelector<HTMLButtonElement>('#pivot')!;
const dumpButton = panel.querySelector<HTMLButtonElement>('#dump')!;

// 开合动画的当前值：目标值由 params.doorOpen 决定，当前值每帧向目标值靠拢，
// 门是渐开的而非瞬移——两态切换保留「门在动」的直观反馈
let openT = 0;

function sync(): void {
  applyPivotMode(params.pivotMode, rig);
  doorButton.textContent = params.doorOpen ? '关门' : '开门';
  pivotButton.textContent = `Pivot: ${params.pivotMode}`;
}
sync();

// 启动即打印一次：零操作也能看到三层两空间的数值基线（此时全关，最好对照）
dumpMatrixChain(rig, openT);

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const target = params.doorOpen ? 1 : 0;
  // 帧率无关缓动：步进比例按真实秒差折算（Clock.getDelta），
  // 高刷屏不会快进、低刷屏不会拖沓——与模板「时钟口径」同一理由
  const k = 1 - Math.exp(-6 * clock.getDelta());
  openT += (target - openT) * k;
  rig.setOpenT(openT);
  renderer.render(scene, camera);
});

doorButton.addEventListener('click', () => {
  params.doorOpen = !params.doorOpen;
  sync();
});

pivotButton.addEventListener('click', () => {
  params.pivotMode = params.pivotMode === 'wrong' ? 'zeroed' : 'wrong';
  sync();
  // 切档即打印：两态下局部数值不变、画面大变——「几何基准点」这一差异当场落进数值对照
  dumpMatrixChain(rig, openT);
});

dumpButton.addEventListener('click', () => dumpMatrixChain(rig, openT));

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// HMR 通路（ch01 模板形态）：改 params.ts 即时生效、不重置场景
if (import.meta.hot) {
  import.meta.hot.accept('./params', (newModule) => {
    Object.assign(params, (newModule as unknown as { params: LabParams }).params);
    sync();
  });
}
