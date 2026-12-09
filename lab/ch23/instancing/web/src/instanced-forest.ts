/**
 * ch23 InstancedMesh 改造组件 —— 可复用形态。
 * 第 26 章生态沙盘的植被岩石自动分布将直接回用本入口：API 面从简稳定，
 * 签名为「吃网格/材质/变换数组，吐 InstancedMesh」，回用时零改动。
 */
import * as THREE from 'three';

export interface InstancedMeshOptions {
  /** 所有实例共享的同一份网格 */
  geometry: THREE.BufferGeometry;
  /** 所有实例共享的同一份材质 */
  material: THREE.Material;
  /** 每份实例的世界变换矩阵，份数即实例数 */
  transforms: THREE.Matrix4[];
}

/** 把 N 份同网格同物件的独立绘制，收进一次绘制调用的实例化载体 */
export function createInstancedMesh(options: InstancedMeshOptions): THREE.InstancedMesh {
  const { geometry, material, transforms } = options;
  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
  transforms.forEach((matrix, index) => {
    mesh.setMatrixAt(index, matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

/** 改造形态组装：共享舞台 + 一次实例化绘制 */
export function buildInstancedTrees(stage: {
  scene: THREE.Scene;
  treeGeometry: THREE.BufferGeometry;
  treeMaterial: THREE.Material;
  transforms: THREE.Matrix4[];
}): THREE.InstancedMesh {
  const mesh = createInstancedMesh({
    geometry: stage.treeGeometry,
    material: stage.treeMaterial,
    transforms: stage.transforms,
  });
  stage.scene.add(mesh);
  return mesh;
}
