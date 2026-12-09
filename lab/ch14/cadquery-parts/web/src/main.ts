import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// 结构件入 Web 渲染：加载 cadquery-parts 导出的未压缩 glb。
// 底座沿用第 1 章工程模板：scene/camera/renderer 三件套与光照配置同款，
// 只把立方体换成 GLTFLoader 加载的支架产物。本章产物未经压缩，
// 解码器面按第 9 章判例一句带过——未压缩文件用不上那三件解码器。

// 变体档位从地址参数取：?variant=standard|compact|heavy
const VARIANT = new URLSearchParams(window.location.search).get('variant') ?? 'standard';
const GLB_URL = `/assets/glb/bracket-${VARIANT}.glb`;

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

// 光照同 ch1 口径：环境光打底 + 平行光拉开明暗面，金属感由标准材质自身给出
scene.add(new THREE.AmbientLight('#ffffff', 0.5));
const keyLight = new THREE.DirectionalLight('#ffffff', 1.6);
keyLight.position.set(2, 4, 3);
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight('#8fb0ff', 0.4);
fillLight.position.set(-3, 1.5, -2);
scene.add(fillLight);

// 地面网格给空间参照：格距 0.1 米，支架件正好落在米制量级上
const grid = new THREE.GridHelper(2, 20, '#3a3a5c', '#2a2a44');
scene.add(grid);

const stats = document.querySelector<HTMLDivElement>('#stats')!;

// 加载完成后按包围盒取景：相机始终框住整件，三档尺寸不同也不用手调
const loader = new GLTFLoader();
loader.load(GLB_URL, (gltf) => {
  const model = gltf.scene;
  // glb 未带材质（中转导出的网格纯体），挂一个标准材质再渲染：
  // 低金属度、中粗糙度，机械件灰不再依赖任何默认材质行为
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
  // 支架以毫米建型、导出时缩到米制：落点即「网格即属性缓冲」——
  // 进了浏览器仍是同一套属性数组，第 2 章的心智模型原样成立
  // 居中后底面在 -height/2，再抬半高让底面正好落在网格平面上
  model.position.sub(center);
  model.position.y += size.y / 2;
  scene.add(model);

  const radius = Math.max(size.x, size.y, size.z) * 0.5;
  const dist = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2));
  // 从立板开口侧斜上取景：孔位列于底板、筋板贴立板，两个特征面同时朝向相机
  camera.position.set(dist * 0.9, dist * 0.5, dist * 0.45);
  camera.lookAt(0, size.y * 0.18, 0);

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
    <div class="row"><span>变体</span><b>${VARIANT}</b></div>
    <div class="row"><span>顶点</span><b>${vertices}</b></div>
    <div class="row"><span>三角形</span><b>${triangles}</b></div>
    <div class="row"><span>包围盒(米)</span><b>${size.x.toFixed(3)} × ${size.y.toFixed(3)} × ${size.z.toFixed(3)}</b></div>`;

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.render(scene, camera);
});
