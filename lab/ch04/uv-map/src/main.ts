import * as THREE from 'three';
import { params, type ColorSpaceTier } from './params';

// 场景三件套沿用 ch01 模板底座（初始化清单回指第 1 章，不重讲）；两块方块都用
// MeshBasicMaterial（不经光照直出贴图颜色），让画面差异唯一归因于贴图的色彩空间解释方式
const scene = new THREE.Scene(); scene.background = new THREE.Color('#1a1a2e');
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 3.1);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio); renderer.setSize(window.innerWidth, window.innerHeight);
const app = document.querySelector<HTMLDivElement>('#app')!; app.appendChild(renderer.domElement);

// 程序化棋盘格贴图（DataTexture，零外部图片资产）：格色用蓝/橙彩对而非黑白——
// 黑白只有明度一个观察维度，彩对能把色彩解释错位带来的色相与饱和度偏移一并暴露
function makeCheckerTexture(): THREE.DataTexture {
  const N = 8;
  const data = new Uint8Array(N * N * 4);
  const blue = [64, 118, 220], orange = [235, 148, 60];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    data.set([...((x + y) % 2 === 0 ? blue : orange), 255], (y * N + x) * 4);
  }
  const tex = new THREE.DataTexture(data, N, N);
  tex.magFilter = THREE.NearestFilter;          // 保留格边锐利，平铺边界看得更清
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; // 平铺重复依赖环绕模式，缺省 ClampToEdge 会糊边
  tex.needsUpdate = true;
  return tex;
}

// 左块=固定参照（恒为 sRGB 正确档）；右块=对照块，档位由 params 切换——同一张贴图、
// 同一布局，唯一变量是 colorSpace：sRGB 档声明感知空间，管线先解码再渲染，色彩正常；
// linear 档把同一份 sRGB 编码数据当作线性数值跳过解码，输出前又被整体提亮，
// 呈现为发灰/过亮的可复现故障态。注意 uv 属性（几何属性清单新成员）与贴图（图像
// 资源）是两路数据：贴图怎么解释属于资源侧配置，落在 texture.colorSpace，与几何无关
const referenceTex = makeCheckerTexture();
referenceTex.colorSpace = THREE.SRGBColorSpace;
const demoTex = makeCheckerTexture();

function applyTier(tex: THREE.DataTexture, tier: ColorSpaceTier): void {
  tex.colorSpace = tier === 'srgb' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true; // 解释方式变更必须显式重上传，否则 GPU 沿用旧解释
}

const left = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ map: referenceTex })); left.position.x = -0.95;
const right = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ map: demoTex })); right.position.x = 0.95;
scene.add(left, right);

const info = document.createElement('div'); info.className = 'info'; app.appendChild(info);

// HMR 通路（沿用 ch01 模板形态）：切档与改平铺数即时生效、不重置场景
function sync(): void {
  applyTier(demoTex, params.colorSpaceTier);
  referenceTex.repeat.set(params.repeat, params.repeat);
  demoTex.repeat.set(params.repeat, params.repeat);
  info.textContent = `左块=参照（sRGB 正确档） | 右块当前档位：${params.colorSpaceTier}`
    + (params.colorSpaceTier === 'srgb' ? '（正确：色彩正常）' : '（错位：发灰/过亮）');
}
sync();
renderer.setAnimationLoop(() => renderer.render(scene, camera));
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight);
});
if (import.meta.hot) {
  import.meta.hot.accept('./params', (newModule) => {
    Object.assign(params, (newModule as unknown as { params: typeof params }).params);
    sync();
  });
}
