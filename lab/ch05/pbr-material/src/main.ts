import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { params } from './params';
import { makeWoodTextureGroup } from './textures';
import { verifyRoundtrip } from './roundtrip';

// 场景三件套沿用 ch01 模板底座（初始化清单回指第 1 章，不重讲）
const scene = new THREE.Scene(); scene.background = new THREE.Color('#1a1a2e');
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0.2, 3.8);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio); renderer.setSize(window.innerWidth, window.innerHeight);
const app = document.querySelector<HTMLDivElement>('#app')!; app.appendChild(renderer.domElement);

// IBL 配光：环境贴图（输入资源）经 PMREMGenerator（预处理手段）生成环境光照——
// 三者各司其职不互指；金属表面在缺环境光照时无法正确显影，off 档只留一盏直射灯作对照
const pmrem = new THREE.PMREMGenerator(renderer);
const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const keyLight = new THREE.DirectionalLight(0xffffff, 1.0);
keyLight.position.set(2, 3, 2);
scene.add(keyLight);

// 左=金属球（零贴图纯参数：金属度满档、粗糙度由滑条驱动）；右=木立方（贴图组材质：
// 粗糙度绝对值由数据贴图 G 通道承载，材质标量保持缺省 1 相乘）——参数驱动 vs 贴图驱动
const metalMat = new THREE.MeshStandardMaterial({ color: '#ffc355', metalness: 1.0, roughness: params.roughness });
const metal = new THREE.Mesh(new THREE.SphereGeometry(0.8, 64, 32), metalMat);
metal.position.x = -1.15;

const wood = makeWoodTextureGroup();
const woodMat = new THREE.MeshStandardMaterial({
  map: wood.baseColor,           // 槽位1 基色（sRGB）
  roughnessMap: wood.metalRough, // 槽位2 金属度-粗糙度贴图的 G 通道（Linear 数据档）
  normalMap: wood.normal,        // 槽位3 法线（Linear 数据档）
  aoMap: wood.ao,                // 槽位4 AO（Linear 数据档）
  metalness: 0.0,                // 木材非金属：金属度恒 0，无需接金属度槽（B 通道已写 0）
});
wood.ao.channel = 0; // AO 槽与其余成员共用同一套 UV 展开（ch4 的 UV 口径回指）
const woodCube = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), woodMat);
woodCube.position.x = 1.15;
scene.add(metal, woodCube);

// 控制条：粗糙度滑条（0.1-0.6 连续可调，两端即双态对照点）+ IBL on/off 开关
const panel = document.createElement('div'); panel.className = 'panel'; app.appendChild(panel);
panel.innerHTML = '粗糙度 <input id="rough" type="range" min="0.1" max="0.6" step="0.01"> <button id="ibl"></button>';
const roughInput = panel.querySelector<HTMLInputElement>('#rough')!;
const iblButton = panel.querySelector<HTMLButtonElement>('#ibl')!;
roughInput.addEventListener('input', () => { params.roughness = Number(roughInput.value); sync(); });
iblButton.addEventListener('click', () => { params.ibl = params.ibl === 'on' ? 'off' : 'on'; sync(); });

function sync(): void {
  metalMat.roughness = params.roughness;
  // off 档把环境光照整体摘除（scene.environment 置空）：单一变量对照，直射灯仍在场
  scene.environment = params.ibl === 'on' ? envTexture : null;
  roughInput.value = String(params.roughness);
  iblButton.textContent = `IBL: ${params.ibl}`;
}
sync();
renderer.setAnimationLoop(() => renderer.render(scene, camera));

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight);
});

// glTF 回环验证：加载 Blender 导出的双材质 glb，console 输出参数存活清单
verifyRoundtrip();

// HMR 通路（ch01 模板形态）：改 params.ts 即时生效、不重置场景
if (import.meta.hot) {
  import.meta.hot.accept('./params', (newModule) => {
    Object.assign(params, (newModule as unknown as { params: typeof params }).params);
    sync();
  });
}
