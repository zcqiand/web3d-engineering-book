export function scatterProps(seed: number, preset: Preset, heights: TerrainHeights): TerrainProp[] {
  const { waterLevel, minSpacing, propTypes } = preset.params;
  const rng = makeRng(seed);

  const props: TerrainProp[] = [];
  // 空间哈希：桶边长 = minSpacing，成对距离检查只走 3×3 邻桶（泊松间距 O(1) 判定）
  const buckets = new Map<string, TerrainProp[]>();
  const bucketKey = (x: number, y: number): string =>
    `${Math.floor(x / minSpacing)},${Math.floor(y / minSpacing)}`;

  const tooClose = (x: number, y: number): boolean => {
    const bx = Math.floor(x / minSpacing);
    const by = Math.floor(y / minSpacing);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cell = buckets.get(`${bx + dx},${by + dy}`);
        if (!cell) continue;
        for (const p of cell) {
          if (Math.hypot(p.x - x, p.y - y) < minSpacing) return true;
        }
      }
    }
    return false;
  };

  for (const propType of propTypes) {
    const target = Math.round(propType.density * DENSITY_SCALE);
    let placed = 0;
    let attempts = target * ATTEMPTS_PER_POINT;
    while (placed < target && attempts > 0) {
      attempts--;
      const x = rng();
      const y = rng();
      const height = sampleHeight(heights, x, y);
      if (height <= waterLevel) continue; // 高程规则：水下无 prop
      if (propType.kind === 'tree' && cellSlope(heights, x, y) > TREE_SLOPE_REJECT) continue;
      if (tooClose(x, y)) continue;

      // …（余略：达标点位入数组并入桶登记，收满 target 即停）