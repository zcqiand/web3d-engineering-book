import * as THREE from 'three';
import { buildTriangle } from './geometry';
import { params, type MeshParams } from './params';

// 场景三件套沿用 ch01 模板（初始化细节回指第 1 章）；相机位置 (3, 2.5, 3) 承接第 1 章「坐标从哪来」悬念
const scene = new THREE.Scene();
scene.background = new THREE.Color('#1a1a2e');

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(3, 2.5, 3);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
document.querySelector<HTMLDivElement>('#app')!.appendChild(renderer.domElement);

// 光照沿用 ch01 口径：MeshStandardMaterial 依赖光照才有明暗
scene.add(new THREE.AmbientLight('#ffffff', 0.5));
const keyLight = new THREE.DirectionalLight('#ffffff', 1.2);
keyLight.position.set(3, 5, 2);
scene.add(keyLight);

// HMR：只热更 params 模块，改颜色即时生效且不重置场景（与 ch01 模板同形态）
function applyParams(p: MeshParams): void {
  (triangle.material as THREE.MeshStandardMaterial).color.set(p.triangleColor);
}

renderer.setAnimationLoop(() => renderer.render(scene, camera));

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

if (import.meta.hot) {
  import.meta.hot.accept('./params', (newModule) => {
    Object.assign(params, (newModule as unknown as { params: MeshParams }).params);
    applyParams(params);
  });
}

// —— 绕序翻转验证开关（正文对照实验入口）：'ccw' 改 'cw' 后三个顶点不变、只有排列顺序翻转，三角形应从可见变为消失（反面被默认背面剔除）
const WINDING: 'ccw' | 'cw' = 'ccw';

// 材质 side 默认 FrontSide：只渲染正面——绕序对照实验正是利用这一默认行为；想两面都可见可改 THREE.DoubleSide（朝向判断依旧存在，只是不再剔除反面）
const triangle = new THREE.Mesh(
  buildTriangle(WINDING),
  new THREE.MeshStandardMaterial({ color: params.triangleColor }),
);
// computeVertexNormals 从绕序推导顶点朝向数据，供光照使用，法线详见第 3 章
triangle.geometry.computeVertexNormals();
scene.add(triangle);
