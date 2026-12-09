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