/**
 * 生成确定性高度场。seed 换血全场换血；preset 决定网格尺寸与 octaves 层数。
 */
export function generateTerrainHeights(seed: number, preset: Preset): TerrainHeights {
  const { gridSize, octaves } = preset.params;

  const noise = makeNoise2D(seed);
  const rng = makeRng(seed);
  // 相位偏移从 seed 派生一次（不是逐像素抽），整场保持位置纯
  const offsetX = rng() * 1024;
  const offsetY = rng() * 1024;
  const heightmap: number[] = new Array(gridSize * gridSize);
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const nx = (x / gridSize) * BASE_FREQUENCY;
      const ny = (y / gridSize) * BASE_FREQUENCY;
      heightmap[y * gridSize + x] = fbm2D(noise, offsetX, offsetY, nx, ny, octaves);
    }
  }
  return { gridSize, heightmap };
}

/**
 * 归一坐标 → heightmap 取样（最近格心）。坐标恒 ∈ [0, 1)，clamp 仅为取整边界守卫。
 */
export function sampleHeight(heights: TerrainHeights, x: number, y: number): number {
  const g = heights.gridSize;
  const cx = Math.min(g - 1, Math.max(0, Math.floor(x * g)));
  const cy = Math.min(g - 1, Math.max(0, Math.floor(y * g)));
  const value = heights.heightmap[cy * g + cx];
  if (value === undefined) {
    // 不可达分支：坐标已 clamp 进 [0, g-1]——宁 throw 不静默兜底
    throw new Error(`sampleHeight: index out of range (x=${String(x)}, y=${String(y)})`);
  }
  return value;
}