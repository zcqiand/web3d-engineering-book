/**
 * ch23 基线场景模块 —— 千级重复物件（千棵树级：同网格同材质，多份独立 Mesh）。
 * 公平性约定：三种形态（baseline/instanced/batched）共用同一份确定性物件排布、
 * 同一机位与同一组光照，只改变绘制组织方式，保证 Draw Call 与帧率读数可比。
 */
import * as THREE from 'three';

/** 物件数常量：千棵树级，可调 */
export const TREE_COUNT = 1000;

/** 种子固定的确定性伪随机，保证三态物件排布逐位一致 */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 生成确定性树排布：每棵树一个世界变换矩阵 */
export function createTreeTransforms(count: number = TREE_COUNT): THREE.Matrix4[] {
  const random = mulberry32(23);
  const transforms: THREE.Matrix4[] = [];
  for (let i = 0; i < count; i += 1) {
    const x = (random() - 0.5) * 40;
    const z = (random() - 0.5) * 40;
    const scale = 0.7 + random() * 0.6;
    const rotationY = random() * Math.PI * 2;
    transforms.push(new THREE.Matrix4().compose(
      new THREE.Vector3(x, 0, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotationY),
      new THREE.Vector3(scale, scale, scale),
    ));
  }
  return transforms;
}

export interface ForestStage {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  treeGeometry: THREE.BufferGeometry;
  treeMaterial: THREE.Material;
  transforms: THREE.Matrix4[];
}

/** 共享舞台：场景+机位+光照+树的网格与材质，三态完全一致 */
export function createStage(): ForestStage {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101623);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
  camera.position.set(0, 14, 26);
  camera.lookAt(0, 1.5, 0);

  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(46, 0.2, 46),
    new THREE.MeshStandardMaterial({ color: 0x2a3550 }),
  );
  ground.position.y = -0.1;
  scene.add(ground);

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.2);
  key.position.set(8, 14, 6);
  scene.add(key);

  const treeGeometry = new THREE.ConeGeometry(0.6, 2.4, 8);
  treeGeometry.translate(0, 1.2, 0);
  const treeMaterial = new THREE.MeshStandardMaterial({ color: 0x3f7d4a });

  return { scene, camera, treeGeometry, treeMaterial, transforms: createTreeTransforms() };
}

/** 基线形态：每棵树一份独立 Mesh（同网格同材质复用，不复制几何数据） */
export function buildBaselineTrees(stage: ForestStage): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  for (const matrix of stage.transforms) {
    const mesh = new THREE.Mesh(stage.treeGeometry, stage.treeMaterial);
    mesh.applyMatrix4(matrix);
    stage.scene.add(mesh);
    meshes.push(mesh);
  }
  return meshes;
}
