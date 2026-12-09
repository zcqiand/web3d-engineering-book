import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// AI 生成资产入 Web 渲染：加载格式转换后的未压缩 glb。
// 底座沿用第 1 章工程模板克隆叠加，不重新搭建；本章产物未经压缩，
// 解码器面按第 9 章判例一句带过——未压缩文件用不上那三件解码器。

// 档位从地址参数取：?variant=a|b（提示词对照两档）
const VARIANT = new URLSearchParams(window.location.search).get('variant') ?? 'a';
const GLB_URL = `/assets/glb/robot-tier-${VARIANT}.glb`;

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

// 光照两档完全一致：对照截图的同机位同光照由这里保证，页面侧不做任何分档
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

// 加载完成后按包围盒取景：两档生成件尺寸不同也不用手调
const loader = new GLTFLoader();
loader.load(GLB_URL, (gltf) => {
  const model = gltf.scene;
  // 几何档产物不带贴图：挂一个标准材质再渲染，两档同一份材质参数
  const partMaterial = new THREE.MeshStandardMaterial({
    color: '#c8ccd4',
    metalness: 0.15,
    roughness: 0.55,
  });
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) mesh.material = partMaterial;
  });

  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  // 居中后底面在 -height/2，再抬半高让底面正好落在网格平面上
  model.position.sub(center);
  model.position.y += size.y / 2;
  scene.add(model);

  // 1.25 的余量系数：生成件形状不规则，取景贴公式下限会把顶部裁掉
  const radius = Math.max(size.x, size.y, size.z) * 0.5;
  const dist = (radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.25;
  // 同机位：正偏斜上 45 度方向，视线对准模型竖直中部，两档截图取景角度逐字一致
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
    }
  });
  stats.innerHTML = `
    <div class="row"><span>档位</span><b>${VARIANT}</b></div>
    <div class="row"><span>顶点</span><b>${vertices}</b></div>
    <div class="row"><span>三角形</span><b>${triangles}</b></div>
    <div class="row"><span>包围盒</span><b>${size.x.toFixed(3)} × ${size.y.toFixed(3)} × ${size.z.toFixed(3)}</b></div>`;

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.render(scene, camera);
});
