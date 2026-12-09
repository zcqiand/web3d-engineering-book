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