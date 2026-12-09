/** 高程场工厂：噪声场 → 网格位移 → 法线 → 分带着色，一次建齐 */
export function createHeightfield(config: TerrainConfig): Heightfield {
  const sample = (x: number, z: number): number => fbm(x, z, config) * config.heightScale;

  const geometry = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, SEGMENTS, SEGMENTS);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    position.setY(i, sample(x, z));
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  // 高程分带顶点色随网格交付：装配层只需开 vertexColors 材质即有着色面
  applyElevationBands(geometry, config.heightScale);

  return {
    sample,
    geometry,
    dispose(): void {
      geometry.dispose();
    },
  };
}