import * as THREE from 'three';
import { variant } from './params';
import { createLoaderChain } from './loader-setup';
import { CameraRig } from '../../../ch07/camera-rig/src/camera-rig';

// 场景底座沿用 ch01 模板口径（初始化清单回指第 1 章，不重讲）；
// 对照的前提是同机位同光照——机位由相机组件统一取景，光照写死在这一处，
// 五种变体共用同一个场景实例，画面里除资产外没有任何可变因素
const app = document.querySelector<HTMLDivElement>('#app')!;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#1a1a2e');
scene.add(new THREE.AmbientLight('#ffffff', 0.5));
const keyLight = new THREE.DirectionalLight('#ffffff', 1.2);
keyLight.position.set(3, 5, 2);
scene.add(keyLight);
const ground = new THREE.Mesh(
  new THREE.BoxGeometry(12, 0.1, 12),
  new THREE.MeshStandardMaterial({ color: '#2c2c44' }),
);
ground.position.set(0, -0.05, 0);
scene.add(ground);

// 相机组件跨章复用（只消费不改接口）：同机位取景在五种变体间保持逐参数一致
const rig = new CameraRig(renderer.domElement, {
  fov: 60,
  near: 0.1,
  far: 100,
  aspect: window.innerWidth / window.innerHeight,
});
rig.perspective.position.set(8, 6, 10);
rig.controls.target.set(0, 0.5, 0);

// 解码链三件套一次配齐，五种变体共用
const { loader, dracoLoader, ktx2Loader } = createLoaderChain(renderer);

// ---------------------------------------------------------------------------
// 加载与打点：先自己 fetch 拿到字节（网络段计时），再交给 GLTFLoader 解析
// （解码段计时）。把两段拆开是刻意的——「解码成本」指加载端把压缩数据还原
// 为可用数据所付的运行时开销，混在下载耗时的笼统数字里就看不清它了。
// ---------------------------------------------------------------------------
interface LoadStats {
  bytes: number;
  networkMs: number;
  decodeMs: number;
  extensionsUsed: string[];
  triangles: number;
  textureLines: string[];
}

const panel = document.createElement('div');
panel.className = 'panel';
app.appendChild(panel);
const variants = ['baseline', 'draco', 'ktx2', 'meshopt', 'combo'] as const;
const labels: Record<(typeof variants)[number], string> = {
  baseline: '基准件',
  draco: 'Draco',
  ktx2: 'KTX2',
  meshopt: 'meshopt',
  combo: 'Draco+KTX2 组合',
};
panel.innerHTML =
  '<div id="variants"></div><div id="stats">加载中…</div>';
const variantNav = panel.querySelector<HTMLDivElement>('#variants')!;
for (const v of variants) {
  const link = document.createElement('a');
  link.href = `?variant=${v}`;
  link.textContent = labels[v];
  if (v === variant) link.className = 'active';
  variantNav.appendChild(link);
}

function renderStats(s: LoadStats): void {
  const rows: Array<[string, string]> = [
    ['文件体积', `${(s.bytes / 1048576).toFixed(2)} MB`],
    ['下载耗时', `${s.networkMs.toFixed(0)} ms（本地服务，仅作耗时参照）`],
    ['解码耗时', `${s.decodeMs.toFixed(0)} ms`],
    ['三角形数', s.triangles.toLocaleString()],
    ['贴图', s.textureLines.join('、') || '无'],
    ['携带扩展', s.extensionsUsed.join('、') || '无'],
  ];
  panel.querySelector<HTMLDivElement>('#stats')!.innerHTML =
    `<div class="title">${labels[variant]}</div>` +
    rows.map(([k, v]) => `<div class="row"><span>${k}</span><b>${v}</b></div>`).join('');
}

async function load(): Promise<void> {
  const path = `/assets/${variant}.glb`;
  const t0 = performance.now();
  const res = await fetch(path);
  const buffer = await res.arrayBuffer();
  const tNet = performance.now();
  try {
    const gltf = await loader.parseAsync(buffer, '');
    const tDecode = performance.now();

    let triangles = 0;
    gltf.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        const geo = mesh.geometry as THREE.BufferGeometry;
        const index = geo.getIndex();
        triangles += index ? index.count / 3 : geo.getAttribute('position').count / 3;
      }
    });
        // parser.json 是 glTF 原始 JSON（three 的类型面只给 any），纹理逐个取 mimeType 标进面板
    const json = gltf.parser.json as { textures?: Array<{ source?: number }>; images?: Array<{ mimeType?: string }> };
    const textureLines = (json.textures ?? []).map((t) => {
      const image = json.images?.[t.source ?? 0];
      return image ? (image.mimeType ?? '未知').replace('image/', '') : '未知';
    });

    scene.add(gltf.scene);
    rig.frameObject(gltf.scene);
    renderStats({
      bytes: buffer.byteLength,
      networkMs: tNet - t0,
      decodeMs: tDecode - tNet,
      extensionsUsed: gltf.parser.json.extensionsUsed ?? [],
      triangles,
      textureLines,
    });
  } catch (err) {
    // 解码失败在此处是有效观察结果：缺解码器的文件就该在这里暴露，
    // 报错原文照实展示，不用笼统的「加载失败」盖住原因
    panel.querySelector<HTMLDivElement>('#stats')!.innerHTML =
      `<div class="title">${labels[variant]}</div>` +
      `<div class="row"><span>解码失败</span><b>${(err as Error).message}</b></div>`;
  }
}
load();

// 渲染循环：相机阻尼每帧推进，render 的相机入参永远取生效相机
renderer.setAnimationLoop(() => {
  rig.update();
  renderer.render(scene, rig.activeCamera);
});

window.addEventListener('resize', () => {
  rig.handleResize(window.innerWidth / window.innerHeight);
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// 离开页面释放解码器 wasm 资源：Draco/KTX2 解码器持有各自的 worker 池
window.addEventListener('unload', () => {
  dracoLoader.dispose();
  ktx2Loader.dispose();
});
