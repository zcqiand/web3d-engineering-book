import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { variant, ASSET_FILES, LABELS, VARIANTS } from './params';

// 场景底座沿用 ch01 模板口径（初始化清单回指第 1 章，不重讲）。
// 同机位同光照是四组修复对照可比性的前提：相机写死不随变体取景，
// 缩放异常变体因此能以「按对照机位显得极小」的方式把故障呈现出来——
// 自动取景会把两态都撑满画面，读数差异就被画面吃掉了。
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
// 参照网格：缩放异常的两态对照靠尺寸参照物才一眼可辨
const grid = new THREE.GridHelper(4, 8, '#4a4a6a', '#35354e');
grid.position.y = 0.001;
scene.add(grid);

// 相机固定机位：预期资产约 0.9 米高，取景框按这个档位定死
const camera = new THREE.PerspectiveCamera(
  50, window.innerWidth / window.innerHeight, 0.01, 100);
camera.position.set(2.2, 1.6, 3.2);
camera.lookAt(0, 0.35, 0);

// 本章资产零压缩（无压缩流水线产物），加载链只要 GLTFLoader 一件——
// 解码器面按需配置，无压缩资产不配解码器
const loader = new GLTFLoader();

// ---------------------------------------------------------------------------
// 渲染侧读数：定位树的「渲染侧」分支就靠这些读数分流。
// 资产侧定位复用第 11 章 asset-check 的输出，不在本工程里重复它。
// ---------------------------------------------------------------------------
interface Readouts {
  bytes: number;
  triangles: number;
  bbox: string;
  nodeScale: string;
  materials: string;
  orientation: string;
}

function sampleOrientation(root: THREE.Object3D): number | null {
  // 法线朝向抽样：逐抽样点算 normal 与「顶点指向包围盒中心反向」的夹角余弦，
  // 均值为正=朝外、为负=朝内（倒扣分支的定位读数，第 3 章抽样手法同源）。
  // 用包围盒中心而非顶点均值：重复顶点会把均值拉偏，包围盒中心更稳。
  let sum = 0;
  let count = 0;
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const center = new THREE.Vector3();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geo = mesh.geometry as THREE.BufferGeometry;
    const pos = geo.getAttribute('position');
    const nrm = geo.getAttribute('normal');
    if (!pos || !nrm) return;
    geo.computeBoundingBox();
    geo.boundingBox!.getCenter(center);
    for (let i = 0; i < pos.count; i += 7) {
      v.fromBufferAttribute(pos, i).sub(center);
      n.fromBufferAttribute(nrm, i);
      const vl = v.length() || 1;
      const nl = n.length() || 1;
      sum += v.dot(n) / (vl * nl);
      count++;
    }
  });
  return count ? sum / count : null;
}

function collectReadouts(
  root: THREE.Object3D,
  bytes: number,
  sourceJson: { meshes?: Array<{ primitives?: Array<{ material?: number }> }> },
): Readouts {
  let triangles = 0;
  let materialNames: string[] = [];
  let scaleText = '1.00';
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geo = mesh.geometry as THREE.BufferGeometry;
    const index = geo.getIndex();
    triangles += index ? index.count / 3 : geo.getAttribute('position').count / 3;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materialNames = materialNames.concat(mats.map((m) => m.name).filter(Boolean));
    // 节点缩放读数：错档缩放写在节点变换上，读数直接暴露它
    scaleText = mesh.scale.x.toFixed(2);
  });
  // 未挂接材质的判据只能落在文件侧：加载端会给缺材质的图元补默认材质，
  // 场景层数材质永远数不出「丢失」（白模现象就出在这，第 5 章收口）
  const prims = (sourceJson.meshes ?? []).flatMap((m) => m.primitives ?? []);
  const missing = prims.filter((p) => !('material' in p)).length;
  const materials = missing > 0
    ? `未挂接材质（${missing}/${prims.length} 个图元，落到默认白模）`
    : `${materialNames.length} 个（${materialNames.join('、')}）`;
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);
  const orient = sampleOrientation(root);
  const orientText = orient === null
    ? '无'
    : `${orient >= 0 ? '朝外' : '朝内'}（${orient >= 0 ? '+' : ''}${orient.toFixed(2)}）`;
  return {
    bytes,
    triangles,
    bbox: `${size.x.toFixed(3)} × ${size.y.toFixed(3)} × ${size.z.toFixed(3)} 米`,
    nodeScale: scaleText,
    materials,
    orientation: orientText,
  };
}

// 面板：变体导航 + 读数清单
const panel = document.createElement('div');
panel.className = 'panel';
app.appendChild(panel);
panel.innerHTML = '<div id="variants"></div><div id="stats">加载中…</div>';
const variantNav = panel.querySelector<HTMLDivElement>('#variants')!;
for (const key of VARIANTS) {
  const link = document.createElement('a');
  link.href = `?variant=${key}`;
  link.textContent = LABELS[key];
  if (key === variant) link.className = 'active';
  variantNav.appendChild(link);
}

function renderStats(s: Readouts): void {
  const rows: Array<[string, string, boolean?]> = [
    ['文件体积', `${(s.bytes / 1024).toFixed(1)} KB`],
    ['三角形数', s.triangles.toLocaleString()],
    ['包围盒', s.bbox],
    ['节点缩放', s.nodeScale, s.nodeScale !== '1.00'],
    ['材质', s.materials, s.materials.startsWith('未')],
    ['法线朝向抽样', s.orientation, s.orientation.startsWith('朝内')],
    ['渲染配置', '双面材质（排查基线）'],
  ];
  panel.querySelector<HTMLDivElement>('#stats')!.innerHTML =
    `<div class="title">${LABELS[variant]}</div>` +
    rows.map(([k, v, warn]) =>
      `<div class="row"><span>${k}</span><b class="${warn ? 'warn' : ''}">${v}</b></div>`,
    ).join('');
}

async function load(): Promise<void> {
  const path = `/assets/${ASSET_FILES[variant]}`;
  const res = await fetch(path);
  const buffer = await res.arrayBuffer();
  try {
    const gltf = await loader.parseAsync(buffer, '');
    // 排查基线：材质统一开双面。单面材质下绕序故障先表现为整面消失（背面
    // 剔除），这是定位树首层的分流判据；开双面后面回来了、光照仍按旧朝向算，
    // 故障才以黑面形态呈现，四组对照画面才落在同一个现象层比较
    gltf.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (std.isMeshStandardMaterial) std.side = THREE.DoubleSide;
      }
    });
    scene.add(gltf.scene);
    renderStats(collectReadouts(
      gltf.scene,
      buffer.byteLength,
      gltf.parser.json as { meshes?: Array<{ primitives?: Array<{ material?: number }> }> },
    ));
  } catch (err) {
    panel.querySelector<HTMLDivElement>('#stats')!.innerHTML =
      `<div class="title">${LABELS[variant]}</div>` +
      `<div class="row"><span>加载失败</span><b>${(err as Error).message}</b></div>`;
  }
}
load();

renderer.setAnimationLoop(() => {
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
