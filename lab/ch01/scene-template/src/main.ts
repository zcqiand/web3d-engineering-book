import * as THREE from 'three';
import { params, type SceneParams } from './params';

// 场景三件套：scene 装内容、camera 定视角、renderer 画到屏幕。
// 选 WebGLRenderer：three 0.187.0 上最稳的主路线；WebGPU 回退开关留到 ch22。
const scene = new THREE.Scene();
scene.background = new THREE.Color('#1a1a2e');

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  100,
);
camera.position.set(3, 2.5, 3);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
document.querySelector<HTMLDivElement>('#app')!.appendChild(renderer.domElement);

// MeshStandardMaterial 无光照不可见；只留环境光会太平淡，
// 补一盏平行光（keyLight）拉开明暗面，立方体才有体积感。
const cube = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: params.cubeColor }),
);
scene.add(cube);
scene.add(new THREE.AmbientLight('#ffffff', 0.5));
const keyLight = new THREE.DirectionalLight('#ffffff', 1.2);
keyLight.position.set(3, 5, 2);
scene.add(keyLight);

// 首帧初始化与 HMR 回调共用同一参数应用路径，避免两套写法不一致
function applyParams(p: SceneParams): void {
  cube.material.color.set(p.cubeColor);
}
applyParams(params);

renderer.setAnimationLoop((timeMs) => {
  // 用时钟秒数而非帧差算转速：帧率波动不会改变旋转快慢
  const t = timeMs / 1000;
  cube.rotation.y = t * params.rotateSpeed;
  cube.rotation.x = t * params.rotateSpeed * 0.5;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
// 只热更 params 模块：逻辑保持运行、仅参数换新，动画不中断
if (import.meta.hot) {
  import.meta.hot.accept('./params', (newModule) => {
    Object.assign(params, (newModule as unknown as { params: SceneParams }).params);
    applyParams(params);
  });
}
