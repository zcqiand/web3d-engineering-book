/**
 * 散布规则模块 —— 坡度/高度/密度三约束的候选点位筛选，seed 驱动的确定性随机数生成器
 * 保证同 seed 同点位序（可复现）；违规自检计数供断言（期望恒 0）。
 * 世界范围不自带：从 heightfield 契约面（geometry 包围盒）推导，模块接缝只传数据。
 */
import type { Heightfield, TerrainConfig } from '../terrain/heightfield.ts';

/** 种子固定的确定性伪随机（mulberry32，沿 ch23/ch24/ch25 判例） */
export function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 单个散布点位：世界坐标 + 落位姿态 + 落位时实测坡度 */
export interface ScatterPoint {
  x: number;
  z: number;
  y: number;
  rotationY: number;
  scale: number;
  slopeDeg: number;
}

/** 一族散布规则：坡度上限 / 高程带 / 最小间距（密度约束）/ 目标数 / 边界留白 */
export interface ScatterRules {
  slopeMaxDeg: number;
  heightMin: number;
  heightMax: number;
  minSpacing: number;
  targetCount: number;
  margin: number;
}

/** 植被族规则：坡度上限与高程带取配置值；千棵树档密度=treeDensity×1000 */
export function makeTreeRules(config: TerrainConfig): ScatterRules {
  return {
    slopeMaxDeg: config.slopeMaxDeg,
    heightMin: config.heightMin,
    heightMax: config.heightMax,
    minSpacing: 1.8,
    targetCount: Math.round(config.treeDensity * 1000),
    margin: 3,
  };
}

/** 岩石族规则：坡度上限放宽（石可上陡坡），百块石档密度与更大间距 */
export function makeRockRules(config: TerrainConfig): ScatterRules {
  return {
    slopeMaxDeg: Math.min(config.slopeMaxDeg + 12, 55),
    heightMin: config.heightMin,
    heightMax: config.heightMax,
    minSpacing: 6,
    targetCount: 100,
    margin: 3,
  };
}

/** 有限差分测坡度：sample 的方向导数合成坡面角（度） */
export function pointSlopeDeg(
  heightfield: Pick<Heightfield, 'sample'>,
  x: number,
  z: number,
  eps = 0.25,
): number {
  const dhx = (heightfield.sample(x + eps, z) - heightfield.sample(x - eps, z)) / (2 * eps);
  const dhz = (heightfield.sample(x, z + eps) - heightfield.sample(x, z - eps)) / (2 * eps);
  return (Math.atan(Math.hypot(dhx, dhz)) * 180) / Math.PI;
}

/** 从地形网格包围盒推世界边界（接缝只传数据：只吃契约面，不吃额外参数） */
function worldHalfExtent(heightfield: Heightfield): number {
  heightfield.geometry.computeBoundingBox();
  const box = heightfield.geometry.boundingBox;
  if (!box) throw new Error('scatter-rules: terrain geometry has no bounding box');
  return Math.min(box.max.x, -box.min.x, box.max.z, -box.min.z);
}

export interface ScatterResult {
  points: ScatterPoint[];
  /** 被规则筛掉的候选数（约束在起作用的实证读数） */
  rejected: number;
}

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
    const point: ScatterPoint = {
      x,
      z,
      y,
      rotationY: rng() * Math.PI * 2,
      scale: 0.8 + rng() * 0.5,
      slopeDeg,
    };
    points.push(point);
    const key = `${cx},${cz}`;
    const bucket = grid.get(key);
    if (bucket) bucket.push(point);
    else grid.set(key, [point]);
  }
  return { points, rejected };
}

/** 违规自检：对已收点位逐条复检三约束（含两两间距），返回违规数（供断言，期望恒 0） */
export function countViolations(
  heightfield: Heightfield,
  rules: ScatterRules,
  points: ScatterPoint[],
): number {
  let violations = 0;
  for (const point of points) {
    if (point.y < rules.heightMin - 1e-6 || point.y > rules.heightMax + 1e-6) violations += 1;
    const slope = pointSlopeDeg(heightfield, point.x, point.z);
    if (slope > rules.slopeMaxDeg + 1e-6) violations += 1;
    if (Math.abs(slope - point.slopeDeg) > 1e-6) violations += 1;
  }
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      const dx = points[i].x - points[j].x;
      const dz = points[i].z - points[j].z;
      if (dx * dx + dz * dz < rules.minSpacing * rules.minSpacing - 1e-9) violations += 1;
    }
  }
  return violations;
}
