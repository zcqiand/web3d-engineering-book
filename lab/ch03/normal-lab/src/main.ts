import * as THREE from 'three';
import { buildFaultyMesh } from './fault';
import { diagnoseBlackFace } from './diagnose';
import { params, type LabMode } from './params';

// 场景三件套与双光源沿用 ch01 模板口径（初始化细节回指第 1 章清单 1-6，不重讲）；黑面对照成立的前提是「同灯同材质，只动法线/绕序」——光照配置一变，暗色就无法归因到数据层故障
const scene = new THREE.Scene(); scene.background = new THREE.Color('#1a1a2e');
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(3.2, 2.4, 3.4); camera.lookAt(0, 0, 0);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio); renderer.setSize(window.innerWidth, window.innerHeight);
const app = document.querySelector<HTMLDivElement>('#app')!; app.appendChild(renderer.domElement);
const keyLight = new THREE.DirectionalLight('#ffffff', 1.2); keyLight.position.set(3, 5, 2);
scene.add(new THREE.AmbientLight('#ffffff', 0.5), keyLight);

// —— 黑面对照开关（正文对照实验入口）：healthy 正常参照件 / inward-normal 法线朝内（倒扣）/ flipped-winding 绕序翻转 ——
// 改 MODE 保存即触发 Vite 整页刷新，正好重建故障件；开场诊断同步打印新档位的判定
const MODE = 'inward-normal' as LabMode;
// 健康参照件与故障件必须同材质同灯，唯一变量是几何数据层（normal 属性 / index 绕序）
const baseMaterial = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
const faulty = MODE === 'healthy' ? new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), baseMaterial()) : buildFaultyMesh(MODE);
faulty.position.x = -1.2; scene.add(faulty);
console.log(`[normal-lab] MODE=${MODE} 开场诊断：`, diagnoseBlackFace(faulty));

// —— 平滑/硬边两态对照：同一份几何、同一盏灯，只差材质着色方式——观感差异全部来自「相邻面法线是否共享」：
// flatShading 关=顶点法线跨面插值过渡（平滑组态）；开=按面独立取朝向、棱线处法线断裂（硬边态，等价于 toNonIndexed 后逐面独立）
const shaft = new THREE.CylinderGeometry(0.45, 0.45, 1.7, 24);
const smoothSide = new THREE.Mesh(shaft, new THREE.MeshStandardMaterial({ color: params.accentColor }));
const hardSide = new THREE.Mesh(shaft, new THREE.MeshStandardMaterial({ color: params.accentColor, flatShading: true }));
smoothSide.position.set(1.3, 0, -0.7); hardSide.position.set(1.3, 0, 0.9);
scene.add(smoothSide, hardSide);

// —— computeVertexNormals 修复按钮位（控制台亦可调 __normalLab.repair()）：它从绕序推导顶点朝向数据——
// 对「法线朝内」生效（绕序完好，重算即归位）；对「绕序翻转」无效：根因在绕序本身，从错的绕序推导仍是朝内数据，
// 须先修 index 再重算——适用边界详见 README 验收第 4 项
const repair = (): void => {
  faulty.geometry.computeVertexNormals();
  console.log('[normal-lab] 修复后诊断：', diagnoseBlackFace(faulty));
};
const button = document.createElement('button');
button.textContent = 'computeVertexNormals 修复'; button.addEventListener('click', repair); app.appendChild(button);

// 控制台可调入口（零 any：显式收窄 globalThis 的类型再挂载）
(globalThis as { __normalLab?: { repair(): void; diagnose(): ReturnType<typeof diagnoseBlackFace> } }).__normalLab =
  { repair, diagnose: () => diagnoseBlackFace(faulty) };

// HMR：只热更 params 模块（与 ch01/ch02 同形态，改颜色即时生效且不重置场景）
function applyColors(): void {
  (faulty.material as THREE.MeshStandardMaterial).color.set(params.faultColor);
  (smoothSide.material as THREE.MeshStandardMaterial).color.set(params.accentColor);
  (hardSide.material as THREE.MeshStandardMaterial).color.set(params.accentColor);
}
applyColors(); renderer.setAnimationLoop(() => renderer.render(scene, camera));
window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
if (import.meta.hot) {
  import.meta.hot.accept('./params', (newModule) => {
    Object.assign(params, (newModule as unknown as { params: typeof params }).params); applyColors();
  });
}
