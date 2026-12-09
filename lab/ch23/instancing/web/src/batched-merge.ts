/**
 * ch23 合批对照模块 —— BatchedMesh 路线。
 * three 实态导出已核：three.core.js 内 class BatchedMesh 实查在案（records/smoke.txt S 组留档）；
 * 若运行环境实态不可用，降级路线为手动合并（把多份网格拼进一个绘制对象），
 * 适用形态注记：BatchedMesh 适合同材质异网格；手动合并适合静态异质小件一次性拼装。
 */
import * as THREE from 'three';

export interface BatchedMeshOptions {
  /** 收进批次的网格（同材质可异网格） */
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  /** 每份实例的世界变换矩阵，份数即批内物件数 */
  transforms: THREE.Matrix4[];
}

/** 把 N 份同材质物件收进一个绘制对象的合批载体 */
export function createBatchedMesh(options: BatchedMeshOptions): THREE.BatchedMesh {
  const { geometry, material, transforms } = options;
  const position = geometry.getAttribute('position');
  const verticesPerObject = position ? position.count : 0;
  const index = geometry.getIndex();
  const indicesPerObject = index ? index.count : 0;
  // 网格只收进批次一次、全部实例共享同一份几何数据：顶点与索引预算按单件计
  const batched = new THREE.BatchedMesh(transforms.length, verticesPerObject, indicesPerObject, material);
  const geometryId = batched.addGeometry(geometry);
  transforms.forEach((matrix) => {
    const instanceId = batched.addInstance(geometryId);
    batched.setMatrixAt(instanceId, matrix);
  });
  return batched;
}

/** 对照形态组装：共享舞台 + 一个合批绘制对象 */
export function buildBatchedTrees(stage: {
  scene: THREE.Scene;
  treeGeometry: THREE.BufferGeometry;
  treeMaterial: THREE.Material;
  transforms: THREE.Matrix4[];
}): THREE.BatchedMesh {
  const batched = createBatchedMesh({
    geometry: stage.treeGeometry,
    material: stage.treeMaterial,
    transforms: stage.transforms,
  });
  stage.scene.add(batched);
  return batched;
}
