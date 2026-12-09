/** 巡检路径工厂：waypoints 逐点贴地 → 路径点数组 → 折线 Line 一次建齐 */
export function createPatrolPath(
  heightfield: Heightfield,
  waypoints: { x: number; z: number }[],
): PatrolPath {
  const points = waypoints.map(
    (waypoint) =>
      new THREE.Vector3(waypoint.x, heightfield.sample(waypoint.x, waypoint.z) + PATH_LIFT, waypoint.z),
  );
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({ color: 0xffc94d });
  const line = new THREE.Line(geometry, material);
  line.name = 'patrol-path';
  return {
    points,
    line,
    dispose(): void {
      // 两样逐一释放（几何+材质），沿全书 dispose 纪律
      geometry.dispose();
      material.dispose();
    },
  };
}