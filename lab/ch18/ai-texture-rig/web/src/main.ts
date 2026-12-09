import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// ch18 lab：AI 产物入 Three.js 材质链与绑定预览的两段验证。
// 档位从地址参数取：?mode=textured|rigged|bonetest（默认 textured），
// 三档共用一套场景与光照，差异只来自资产与验证逻辑本身。
//
// textured 档：载入贴图化 glb，实读内嵌贴图的 texture.colorSpace，
// 不合 ch4 口径（albedo=sRGB、normal/roughness=linear）就在装载端纠偏并把
// 纠偏事实写进读数面板——校验纪律的可视化落点。
// rigged 档：载入绑骨 glb，SkeletonHelper 骨骼可视化，初始态截图用。
// bonetest 档：单骨程序化转动——不给 AnimationMixer 播任何剪辑（本资产
// 无动画剪辑），直接驱动一根骨，用蒙皮顶点位移实测「网格跟骨」是否成立。
//   这是 auto-rig 产物可用性的实物证据，而不是肉眼印象。

const MODE = new URLSearchParams(window.location.search).get('mode') ?? 'textured';
const GLB_URLS: Record<string, string> = {
  textured: '/assets/glb/robot-tier-a-textured.glb',
  rigged: '/assets/glb/robot-tier-a-rigged.glb',
};
const GLB_URL = GLB_URLS[MODE === 'textured' ? 'textured' : 'rigged'];
const BONE_TEST_ANGLE_DEG = 30;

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

// 光照沿 ch15/ch16 对照帧口径：同机位同光照，差异只允许来自资产本身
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
const setStats = (rows: [string, string][]) => {
  stats.innerHTML = rows
    .map(([k, v]) => `<div class="row"><span>${k}</span><b>${v}</b></div>`)
    .join('');
};

// 骨骼可视化：helper 要挂在模型根上，它会自行遍历收集全部骨件
function addSkeletonHelper(root: THREE.Object3D): void {
  scene.add(new THREE.SkeletonHelper(root));
}

// 加载后居中、底面贴地、按包围盒取景（公式沿 ch15：1.25 余量 + 上 45 度机位）
function frame(model: THREE.Object3D): void {
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  model.position.sub(center);
  model.position.y += size.y / 2;
  const radius = Math.max(size.x, size.y, size.z) * 0.5;
  const dist = (radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.25;
  camera.position.set(dist * 0.9, dist * 0.5, dist * 0.45);
  camera.lookAt(0, size.y * 0.45, 0);
}

// 渲染端几何读数：顶点与三角形实测值（沿 ch16 判例）
function countGeometry(model: THREE.Object3D): { vertices: number; triangles: number } {
  let vertices = 0;
  let triangles = 0;
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      const geo = mesh.geometry;
      const pos = geo.getAttribute('position');
      vertices += pos ? pos.count : 0;
      triangles += geo.index ? geo.index.count / 3 : pos.count / 3;
    }
  });
  return { vertices, triangles };
}

// ---- textured 档：色彩空间实读核对 + 装载端纠偏 ----
// 读在改之前：面板同时呈现「glb 实读值」与「是否需要纠偏」，
// 这样截图本身就是色彩空间校验的存证，而不是一条顺口声明。
interface ColorSpaceRow {
  label: string;
  read: string;
  corrected: boolean;
}
function auditColorSpace(model: THREE.Object3D): ColorSpaceRow[] {
  const rows: ColorSpaceRow[] = [];
  // glTF 装载器对 metallicRoughness 纹理的槽位落点随版本演进（
  // metallicRoughnessMap / roughnessMap+metalnessMap 两代形态），
  // 所以槽位不预设、全枚举，按贴图对象去重——同一张贴图只报一次，
  // 槽位名进读数，实况以装载结果为准
  const slots: { key: string; label: string; expect: string }[] = [
    { key: 'map', label: 'albedo', expect: THREE.SRGBColorSpace },
    { key: 'normalMap', label: 'normal', expect: THREE.LinearSRGBColorSpace },
    { key: 'metallicRoughnessMap', label: 'metallicRoughness', expect: THREE.LinearSRGBColorSpace },
    { key: 'roughnessMap', label: 'roughness', expect: THREE.LinearSRGBColorSpace },
    { key: 'metalnessMap', label: 'metalness', expect: THREE.LinearSRGBColorSpace },
  ];
  const seen = new Set<string>();
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial;
      for (const e of slots) {
        const tex = std[e.key as 'map'] as THREE.Texture | null;
        if (!tex || seen.has(tex.uuid)) continue;
        seen.add(tex.uuid);
        const read = tex.colorSpace;
        // 与 ch4 口径不符时在装载端纠正：生成端（trimesh 导出）按 glTF
        // 规范置标，但「规范默认」不等于「核对过」——逐张贴图实读才算校验
        const corrected = read !== e.expect;
        if (corrected) tex.colorSpace = e.expect;
        rows.push({ label: e.label, read, corrected });
      }
    }
  });
  return rows;
}

function runTextured(model: THREE.Object3D): void {
  const { vertices, triangles } = countGeometry(model);
  const rows = auditColorSpace(model);
  frame(model);
  scene.add(model);
  const lines: [string, string][] = [
    ['模式', 'textured'],
    ['顶点', String(vertices)],
    ['三角形', String(triangles)],
  ];
  for (const r of rows) {
    const mark = r.corrected ? `（实读 ${r.read || '空'}，已纠偏→锁定口径）` : `（实读 ${r.read} ✓）`;
    lines.push([r.label, mark]);
  }
  setStats(lines);
  renderer.render(scene, camera);
}

// ---- rigged / bonetest 档：骨骼可视化 + 单骨蒙皮位移实测 ----
// 采样一批蒙皮顶点，转骨前后各取一次蒙皮后位置，位移统计就是
// 「网格跟着骨走」的量化凭据（applyBoneTransform 读的是当前蒙皮结果，
// 两次采样同一批顶点同一套算法，差值只来自骨姿态变化）。
const SAMPLE_COUNT = 600;
function sampleSkinned(mesh: THREE.SkinnedMesh): THREE.Vector3[] {
  const pos = mesh.geometry.getAttribute('position');
  const step = Math.max(1, Math.floor(pos.count / SAMPLE_COUNT));
  const out: THREE.Vector3[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += step) {
    mesh.applyBoneTransform(i, v);
    out.push(v.clone());
  }
  return out;
}

function displacement(a: THREE.Vector3[], b: THREE.Vector3[]): { mean: number; max: number } {
  let sum = 0;
  let max = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const d = a[i].distanceTo(b[i]);
    sum += d;
    if (d > max) max = d;
  }
  return { mean: sum / n, max };
}

// 选被驱动骨：在有子骨的骨件里挑蒙皮加权顶点最多的——子骨保证转动
// 会带动链上后继骨，加权多保证网格形变肉眼可见，选择完全确定可复跑
function pickTestBone(mesh: THREE.SkinnedMesh): THREE.Bone {
  const skeleton = mesh.skeleton;
  const geo = mesh.geometry;
  // glTF 装载器产出的属性都是普通 BufferAttribute（无 interleaved 布局），
  // 类型断言只为满足 Vector4.fromBufferAttribute 的签名收窄
  const skinIndex = geo.getAttribute('skinIndex') as THREE.BufferAttribute;
  const skinWeight = geo.getAttribute('skinWeight') as THREE.BufferAttribute;
  const weighted = new Array<number>(skeleton.bones.length).fill(0);
  const v = new THREE.Vector4();
  for (let i = 0; i < skinIndex.count; i++) {
    v.fromBufferAttribute(skinWeight, i);
    const idx = new THREE.Vector4().fromBufferAttribute(skinIndex, i);
    if (v.x > 0) weighted[idx.x]++;
    if (v.y > 0) weighted[idx.y]++;
    if (v.z > 0) weighted[idx.z]++;
    if (v.w > 0) weighted[idx.w]++;
  }
  let best: THREE.Bone | null = null;
  let bestCount = -1;
  for (const bone of skeleton.bones) {
    const hasChild = bone.children.some((c) => (c as THREE.Bone).isBone);
    if (!hasChild) continue;
    const ji = skeleton.bones.indexOf(bone);
    if (weighted[ji] > bestCount) {
      bestCount = weighted[ji];
      best = bone;
    }
  }
  if (!best) throw new Error('骨架结构异常：找不到带子骨的骨件，单骨测试无法进行');
  return best;
}

function runRigged(model: THREE.Object3D, boneTest: boolean): void {
  // 用数组收集代替闭包内单变量赋值：严格模式下闭包赋值的 let 会被
  // TS 收窄成 never，数组方式类型面干净且语义相同
  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  model.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) skinnedMeshes.push(obj as THREE.SkinnedMesh);
  });
  if (skinnedMeshes.length === 0) {
    setStats([['模式', 'rigged'], ['结果', '骨架结构异常：glb 内无 SkinnedMesh']]);
    throw new Error('骨架结构异常：glb 内无 SkinnedMesh，按纪律停止，不做假造');
  }
  const mesh = skinnedMeshes[0];
  const bones = mesh.skeleton.bones;
  frame(model);
  scene.add(model);
  addSkeletonHelper(model);
  renderer.render(scene, camera); // 首帧：让 skeleton 建立 boneTexture，采样才有蒙皮结果可读

  const { vertices, triangles } = countGeometry(model);
  if (!boneTest) {
    setStats([
      ['模式', 'rigged（初始态）'],
      ['骨骼', String(bones.length)],
      ['顶点', String(vertices)],
      ['三角形', String(triangles)],
      ['蒙皮加权顶点', `${mesh.geometry.getAttribute('skinWeight').count}`],
    ]);
    return;
  }

  // 单骨程序化测试：试三个转轴取位移最大者——骨件局部轴向随绑骨模板
  // 而定（articulationxl 非人形命名），转轴不该靠猜，用实测位移选
  const bone = pickTestBone(mesh);
  const ji = bones.indexOf(bone);
  const baseline = sampleSkinned(mesh);
  const angle = THREE.MathUtils.degToRad(BONE_TEST_ANGLE_DEG);
  const trials: { axis: 'x' | 'y' | 'z'; mean: number; max: number }[] = [];
  for (const axis of ['x', 'y', 'z'] as const) {
    bone.rotation.set(0, 0, 0);
    bone.rotation[axis] = angle;
    mesh.skeleton.update();
    scene.updateMatrixWorld(true);
    renderer.render(scene, camera);
    const d = displacement(baseline, sampleSkinned(mesh));
    trials.push({ axis, ...d });
  }
  trials.sort((a, b) => b.max - a.max);
  const best = trials[0];
  // 定格最优转轴：截图里呈现的就是这一组实测形变
  bone.rotation.set(0, 0, 0);
  bone.rotation[best.axis] = angle;
  mesh.skeleton.update();
  scene.updateMatrixWorld(true);
  renderer.render(scene, camera);

  const meshFollows = best.max > 0.005;
  setStats([
    ['模式', 'bonetest（单骨转动后）'],
    ['驱动骨', `${bone.name}（joint ${ji}）`],
    ['角度', `${BONE_TEST_ANGLE_DEG}° 绕 ${best.axis} 轴`],
    ['平均位移', `${best.mean.toFixed(4)}`],
    ['最大位移', `${best.max.toFixed(4)}`],
    ['网格跟骨', meshFollows ? '是（蒙皮生效）' : '否（需人工排查）'],
  ]);
}

const loader = new GLTFLoader();
loader.load(
  GLB_URL,
  (gltf) => {
    if (MODE === 'textured') runTextured(gltf.scene);
    else runRigged(gltf.scene, MODE === 'bonetest');
  },
  undefined,
  (err) => {
    // 失败即停：加载失败进面板与控制台，截图会直接暴露，禁静默降级
    setStats([['结果', `glb 加载失败：${String(err)}`]]);
    throw new Error(`glb 加载失败：${String(err)}`);
  },
);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.render(scene, camera);
});
