/** 点位 → 实例变换矩阵：基点贴地表（prototype 以 y=0 为根基），绕 Y 随机朝向 + 尺度扰动 */
function matrixAt(point: ScatterPoint): THREE.Matrix4 {
  const quaternion = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 1, 0),
    point.rotationY,
  );
  const s = point.scale;
  return new THREE.Matrix4().compose(
    new THREE.Vector3(point.x, point.y, point.z),
    quaternion,
    new THREE.Vector3(s, s, s),
  );
}

/** 一族点位 → 一个 InstancedMesh：与 prototype 共享网格与材质，不克隆不复制 */
function buildInstanced(proto: ProtoAsset, points: ScatterPoint[]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(proto.geometry, proto.material, points.length);
  points.forEach((point, index) => {
    mesh.setMatrixAt(index, matrixAt(point));
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}