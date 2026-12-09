import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';
import { buildFixtureSplats, FIXTURE_NOTE } from './fixture-splats';
import { isSplatAssetPath, loadSplatAsset } from './load-splat-asset';

/**
 * ch17 splat 查看器主入口。
 *
 * 三件事：
 * 1. spark 渲染管线接入（SparkRenderer 与 WebGLRenderer 同一循环）；
 * 2. 相机交互（OrbitControls）；
 * 3. 与普通网格管线的共存形态——splat 点云和常规 Mesh 放同一个 scene，
 *    共用一台相机与一次 render 调用，这是本章「与网格管线共存」叙事的实物支撑。
 */

const hud = document.getElementById('hud') as HTMLDivElement;
function setHud(lines: string): void {
  hud.textContent = lines;
}

// --- 渲染器与场景 ----------------------------------------------------------

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111318);

const camera = new THREE.PerspectiveCamera(
  55,
  window.innerWidth / window.innerHeight,
  0.01,
  1000,
);
camera.position.set(2.6, 1.8, 3.2);

// spark 的渲染节点必须挂进场景：它接管 splat 的排序与绘制入口，
// 普通网格仍走 WebGLRenderer 常规路径，两者在同一 render 调用里各走各路。
const spark = new SparkRenderer({ renderer });
scene.add(spark);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.3, 0);
controls.enableDamping = true;
controls.update();

// --- 网格管线参照物（共存形态演示） ----------------------------------------
// 一个带光照响应的普通盒体：splat 不受场景光照影响（颜色烘焙在高斯点里），
// 网格则依赖灯光——两者的这一差异正是选型边界表的「可编辑性」行的实物注脚。
scene.add(new THREE.AmbientLight(0xffffff, 0.5));
const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
keyLight.position.set(3, 5, 2);
scene.add(keyLight);

const referenceBox = new THREE.Mesh(
  new THREE.BoxGeometry(0.7, 0.7, 0.7),
  new THREE.MeshStandardMaterial({ color: 0x4a7dbe, roughness: 0.45, metalness: 0.15 }),
);
referenceBox.position.set(1.9, 0.35, 0.6);
scene.add(referenceBox);

const grid = new THREE.GridHelper(8, 16, 0x3a4150, 0x23272f);
grid.position.y = -0.55;
scene.add(grid);

// --- splat 主体：真实资产优先，缺失时退回 fixture 冒烟夹具 ------------------

const params = new URLSearchParams(window.location.search);
const assetParam = params.get('asset');
let splatMesh: SplatMesh;
let sourceLabel: string;

if (assetParam && isSplatAssetPath(assetParam)) {
  sourceLabel = assetParam;
  splatMesh = loadSplatAsset(assetParam, setHud);
  // 真实重建资产的取景：gsplat 训练前对场景做过中心化+缩放，bonsai 实测包围盒
  // 约 ±6（平均半径 2.3），默认相机距离 4.4 会扎进树冠内部——按量得的场景中心
  // 拉到 9 倍距离外整树取景。fixture 尺寸是设定值，保持原相机不动。
  camera.position.set(7.3, 7.0, 12.5);
  controls.target.set(-0.6, -0.3, 0.1);
  controls.update();
} else {
  sourceLabel = FIXTURE_NOTE;
  splatMesh = new SplatMesh({ constructSplats: buildFixtureSplats });
}
scene.add(splatMesh);

// --- 冒烟探针：无头截图冒烟依赖这两个 window 标志 ---------------------------
// ready 置真代表首帧渲染完成；splatCount 供冒烟脚本断言点云确实进入了管线。
declare global {
  interface Window {
    __splatViewerReady: boolean;
    __splatViewerSplats: number;
  }
}
window.__splatViewerReady = false;
window.__splatViewerSplats = -1;

function updateSplatCount(): void {
  const packed = splatMesh.packedSplats;
  if (packed && packed.numSplats > 0) {
    window.__splatViewerSplats = packed.numSplats;
  } else if (splatMesh.isInitialized) {
    // 真实资产路径下 packedSplats 就绪前保持 -1，冒烟脚本据 ready+count 双条件判定
    window.__splatViewerSplats = 0;
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let frames = 0;
renderer.setAnimationLoop(() => {
  controls.update();
  referenceBox.rotation.y += 0.004;
  splatMesh.rotation.y += 0.0015;
  renderer.render(scene, camera);
  frames++;
  updateSplatCount();
  if (frames === 30) {
    window.__splatViewerReady = true;
    setHud(`${sourceLabel}\nsplats: ${window.__splatViewerSplats}\ndrag to orbit / scroll to zoom`);
  }
});
