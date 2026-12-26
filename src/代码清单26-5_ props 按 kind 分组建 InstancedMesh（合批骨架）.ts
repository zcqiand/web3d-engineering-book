/** props 按 kind 计数——InstancedMesh 实例容量的纯逻辑来源（空 props ⇒ 双 0，不崩）。 */
export function countPropsByKind(props: TerrainProp[]): { tree: number; rock: number } {
  const counts = { tree: 0, rock: 0 };
  for (const prop of props) {
    if (prop.kind === 'tree' || prop.kind === 'rock') {
      counts[prop.kind] += 1;
    }
  }
  return counts;
}

/**
 * props 按 kind 各建一个 InstancedMesh 合批；零实例 ⇒ count=0 的空 InstancedMesh
 * （three 对 count=0 合法：零绘制、零崩溃——Review Focus 2 前端面钉在此处）。
 * 实例色沿 palette 按序循环（确定性，无随机）。
 */
function buildPropsGroup(doc: TerrainDocument, palette: string[]): THREE.Group {
  const group = new THREE.Group();
  const counts = countPropsByKind(doc.props);
  const geometries: Record<TerrainProp['kind'], THREE.BufferGeometry> = {
    tree: TREE_GEOMETRY,
    rock: ROCK_GEOMETRY,
  };

  for (const kind of ['tree', 'rock'] as const) {
    const mesh = new THREE.InstancedMesh(
      geometries[kind],
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }), // 白底承实例色
      counts[kind],
    );

    // …（余略：逐实例矩阵与实例色写入，见清单 26-6；两族网格由 group 携出）