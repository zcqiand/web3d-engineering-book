import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// 精修前后资产回 Web 渲染对照：坯件与精修件同场景同机位同光照上屏。
// 底座沿用第 1 章工程模板克隆叠加，不重新搭建（沿 ch15 判例）。
// 与 ch15 的差别只有一处语义：这里保留 glb 内嵌材质原样渲染——
// 法线贴图是本章烘焙管线的正式产物，加载端不许覆盖掉它。

// 档位从地址参数取：?variant=raw|refined（坯件与精修件对照），
// 两件共用一套渲染代码，切换只换加载路径，页面侧不做任何分档
const VARIANT = new URLSearchParams(window.location.search).get('variant') ?? 'raw';
const GLB_URLS: Record<string, string> = {
  raw: '/assets/glb/gen-tier-a.glb',
  refined: '/assets/glb/robot-tier-a-refined.glb',
};
const GLB_URL = GLB_URLS[VARIANT] ?? GLB_URLS.raw;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#1a1a2e');

const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.01,
  50,
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
document.querySelector<HTMLDivElement>('#app')!.appendChild(renderer.domElement);

// 光照与 ch15 对照帧逐字一致：差异只允许来自资产本身
scene.add(new THREE.AmbientLight('#ffffff', 0.5));
const keyLight = new THREE.DirectionalLight('#ffffff', 1.6);
keyLight.position.set(2, 4, 3);
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight('#8fb0ff', 0.4);
fillLight.position.set(-3, 1.5, -2);
scene.add(fillLight);

const grid = new THREE.GridHelper(2, 20, '#3a3a5c', '#2a2a44');
scene.add(grid);

const stats = document.querySelector<HTMLDivElement>('#stats')!;

const loader = new GLTFLoader();
loader.load(GLB_URL, (gltf) => {
  const model = gltf.scene;
  // 材质原样保留：内嵌法线贴图直接生效，只统计不改动
  let normalMapCount = 0;
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  // 居中后底面在 -height/2，再抬半高让底面正好落在网格平面上
  model.position.sub(center);
  model.position.y += size.y / 2;
  scene.add(model);

  // 取景公式沿 ch15：1.25 余量系数 + 正偏斜上 45 度同机位
  const radius = Math.max(size.x, size.y, size.z) * 0.5;
  const dist = (radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.25;
  camera.position.set(dist * 0.9, dist * 0.5, dist * 0.45);
  camera.lookAt(0, size.y * 0.45, 0);

  // 读数从加载后的几何属性里取：渲染端视角的顶点与三角形实测值
  let vertices = 0;
  let triangles = 0;
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      const geo = mesh.geometry as THREE.BufferGeometry;
      const pos = geo.getAttribute('position');
      vertices += pos ? pos.count : 0;
      triangles += geo.index ? geo.index.count / 3 : pos.count / 3;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (std.normalMap) normalMapCount += 1;
      }
    }
  });
  stats.innerHTML = `
    <div class="row"><span>档位</span><b>${VARIANT}</b></div>
    <div class="row"><span>顶点</span><b>${vertices}</b></div>
    <div class="row"><span>三角形</span><b>${triangles}</b></div>
    <div class="row"><span>法线贴图材质</span><b>${normalMapCount}</b></div>
    <div class="row"><span>包围盒</span><b>${size.x.toFixed(3)} × ${size.y.toFixed(3)} × ${size.z.toFixed(3)}</b></div>`;

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.render(scene, camera);
});
