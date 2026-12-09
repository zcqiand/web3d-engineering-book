import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { variant } from './params';
import { runAlignmentChecks, type CheckResult } from './alignment';
import { createCompareScene } from './compare-scene';
import { CameraRig } from '../../../ch07/camera-rig/src/camera-rig';

// 场景与渲染器沿用 ch01 模板底座（初始化清单回指第 1 章，不重讲）
const app = document.querySelector<HTMLDivElement>('#app')!;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
app.appendChild(renderer.domElement);

const demo = createCompareScene();

// 相机组件跨章复用（只消费不改接口）：遗产参数与取景行为与第 7 章完全同款
const rig = new CameraRig(renderer.domElement, {
  fov: 60,
  near: 0.1,
  far: 100,
  aspect: window.innerWidth / window.innerHeight,
});
rig.perspective.position.set(0, 2, 5.5);
rig.controls.target.set(0, 1.2, 0);

// 加载对账后导出的资产：glb 由 blender/build_alignment_assets.py 产出，
// 两份文件同源异配置——对照的唯一变量是导出配置本身
const assetPath = `/assets/alignment-${variant}.glb`;
new GLTFLoader().load(assetPath, (gltf) => {
  demo.assetMount.add(gltf.scene);
  // 加载完成即跑三对账逐项断言：三项结果直接落进面板，
  // 「导出前对账 → 导出 → Web 端验证」链路的最后一环就是这三行判定
  renderChecks(runAlignmentChecks(gltf.scene));
  rig.frameObject(demo.bothRoot);
});

// 面板两件：变体切换（两态地址互跳）+ 断言结果清单
const panel = document.createElement('div');
panel.className = 'panel';
app.appendChild(panel);
panel.innerHTML =
  '<div id="variants"></div><div id="checks">断言等待资产加载…</div>';
const variants = panel.querySelector<HTMLDivElement>('#variants')!;
// 两态各挂一个链接：wrong 展示错误导出的偏差，fixed 展示对账后导出的零偏差
for (const [label, value] of [
  ['错误导出', 'wrong'],
  ['对账后导出', 'fixed'],
] as const) {
  const link = document.createElement('a');
  link.href = `?variant=${value}`;
  link.textContent = `查看${label}`;
  if (value === variant) link.className = 'active';
  variants.appendChild(link);
}

function renderChecks(results: CheckResult[]): void {
  const checks = panel.querySelector<HTMLDivElement>('#checks')!;
  checks.innerHTML = results
    .map(
      (r) =>
        `<div class="${r.pass ? 'pass' : 'fail'}">` +
        `${r.item}：${r.pass ? '对上' : '对不上'}——${r.detail}</div>`,
    )
    .join('');
}

// 渲染循环：相机阻尼每帧推进（rig.update），render 的相机入参永远取生效相机
renderer.setAnimationLoop(() => {
  rig.update();
  renderer.render(demo.scene, rig.activeCamera);
});

window.addEventListener('resize', () => {
  rig.handleResize(window.innerWidth / window.innerHeight);
  renderer.setSize(window.innerWidth, window.innerHeight);
});
