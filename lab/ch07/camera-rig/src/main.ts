import * as THREE from 'three';
import { params, type LabParams } from './params';
import { CameraRig } from './camera-rig';
import { createDemoScene } from './demo-scene';

// 场景与渲染器沿用 ch01 模板底座（初始化清单回指第 1 章，不重讲）
const app = document.querySelector<HTMLDivElement>('#app')!;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
app.appendChild(renderer.domElement);

const demo = createDemoScene();

// 相机组件：fov 60 / near 0.1 / far 100 即前六章模板一直在用的三个遗产参数，
// 本章正文正式立词解释它们（透视投影与正交投影、视锥与裁剪面的定义位兑现）
const rig = new CameraRig(renderer.domElement, {
  fov: 60,
  near: 0.1,
  far: 100,
  aspect: window.innerWidth / window.innerHeight,
});
rig.perspective.position.set(3, 2.5, 3);
rig.controls.target.set(0.9, 1.1, 0);

// 启动即自动取景：打开页面第一眼就是「相机自己找到机位」的结果，
// 后续所有裁剪对照都在这个已取景的基准距离上展开
rig.frameObject(demo.doorRoot);

// 控制条三控件：投影切换 / 一键取景 / 裁剪演示开关
const panel = document.createElement('div');
panel.className = 'panel';
app.appendChild(panel);
panel.innerHTML =
  '<button id="projection"></button><button id="frame">一键取景</button><button id="clipping"></button>';
const projectionButton = panel.querySelector<HTMLButtonElement>('#projection')!;
const clippingButton = panel.querySelector<HTMLButtonElement>('#clipping')!;

function sync(): void {
  projectionButton.textContent =
    rig.projection === 'ortho' ? '投影：正交（点击切透视）' : '投影：透视（点击切正交）';
  clippingButton.textContent = params.clippingMode === 'broken' ? '裁剪：失当' : '裁剪：正常';
  demo.applyClippingMode(params.clippingMode, rig);
}
sync();

// 渲染循环：相机阻尼每帧推进（rig.update），render 的相机入参永远取生效相机
renderer.setAnimationLoop(() => {
  rig.update();
  renderer.render(demo.scene, rig.activeCamera);
});

projectionButton.addEventListener('click', () => {
  rig.switchProjection();
  sync();
});

panel.querySelector<HTMLButtonElement>('#frame')!.addEventListener('click', () => {
  rig.frameObject(demo.doorRoot);
});

clippingButton.addEventListener('click', () => {
  params.clippingMode = params.clippingMode === 'broken' ? 'ok' : 'broken';
  sync();
});

window.addEventListener('resize', () => {
  rig.handleResize(window.innerWidth / window.innerHeight);
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// HMR 通路（ch01 模板形态）：改 params.ts 即时生效、不重置场景
if (import.meta.hot) {
  import.meta.hot.accept('./params', (newModule) => {
    Object.assign(params, (newModule as unknown as { params: LabParams }).params);
    sync();
  });
}
