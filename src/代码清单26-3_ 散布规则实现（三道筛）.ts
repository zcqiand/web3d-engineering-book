/** 逐族散布：seed 驱动候选点位，过坡度/高程/间距三道筛，达标即收，收满即停 */
export function scatterPoints(
  heightfield: Heightfield,
  rules: ScatterRules,
  seed: number,
): ScatterResult {
  const rng = mulberry32(seed);
  const half = worldHalfExtent(heightfield) - rules.margin;
  const cell = rules.minSpacing;
  const grid = new Map<string, ScatterPoint[]>();
  const points: ScatterPoint[] = [];
  let rejected = 0;
  const maxAttempts = rules.targetCount * 200;

  for (let attempt = 0; attempt < maxAttempts && points.length < rules.targetCount; attempt += 1) {
    const x = (rng() * 2 - 1) * half;
    const z = (rng() * 2 - 1) * half;
    const y = heightfield.sample(x, z);
    // 高度带筛
    if (y < rules.heightMin - 1e-9 || y > rules.heightMax + 1e-9) {
      rejected += 1;
      continue;
    }
    // 坡度筛
    const slopeDeg = pointSlopeDeg(heightfield, x, z);
    if (slopeDeg > rules.slopeMaxDeg + 1e-9) {
      rejected += 1;
      continue;
    }
    // 密度筛（最小间距，网格桶只查邻域 3×3 格）
    const cx = Math.floor(x / cell);
    const cz = Math.floor(z / cell);
    let tooClose = false;
    for (let gx = cx - 1; gx <= cx + 1 && !tooClose; gx += 1) {
      for (let gz = cz - 1; gz <= cz + 1 && !tooClose; gz += 1) {
        const bucket = grid.get(`${gx},${gz}`);
        if (!bucket) continue;
        for (const other of bucket) {
          const dx = other.x - x;
          const dz = other.z - z;
          if (dx * dx + dz * dz < rules.minSpacing * rules.minSpacing) {
            tooClose = true;
            break;
          }
        }
      }
    }
    if (tooClose) {
      rejected += 1;
      continue;
    }

    // …（余略：达标点位落位（朝向/尺度扰动）、入网格桶、返回 { points, rejected }）