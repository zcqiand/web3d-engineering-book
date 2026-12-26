/** 每个待放点的候选尝试预算（dart throwing 失败重抽上限） */
const ATTEMPTS_PER_POINT = 40;
/** 树类陡坡禁生阈值：落点格与四邻的最大高差（归一单位）超过视为峭壁 */
const TREE_SLOPE_REJECT = 0.06;

const NEIGHBOR_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

/** 落点格与其四邻格的最大高差（归一单位），作坡度代理 */
function cellSlope(heights: TerrainHeights, x: number, y: number): number {
  const g = heights.gridSize;
  const cx = Math.min(g - 1, Math.max(0, Math.floor(x * g)));
  const cy = Math.min(g - 1, Math.max(0, Math.floor(y * g)));
  const center = sampleHeight(heights, x, y);
  let maxDelta = 0;
  for (const [dx, dy] of NEIGHBOR_OFFSETS) {
    const nx = cx + dx;
    const ny = cy + dy;
    if (nx < 0 || nx >= g || ny < 0 || ny >= g) continue;
    const neighbor = heights.heightmap[ny * g + nx];
    if (neighbor === undefined) continue;
    const delta = Math.abs(neighbor - center);
    if (delta > maxDelta) maxDelta = delta;
  }
  return maxDelta;
}