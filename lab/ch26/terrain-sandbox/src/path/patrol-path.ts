/**
 * 巡检路径模块 —— waypoints 逐点贴地采样高程 + 固定抬高，折线可视化（Line 对象）。
 * 接缝只传数据：吃 heightfield 契约面（sample 高程跟随）与 waypoints {x,z} 数组，
 * 吐路径点数组与可视化线对象；不持有地形，不自带世界范围。
 * 接口契约冻结面（与地形/散布模块共同冻结，禁改动）：
 *   createPatrolPath(heightfield, waypoints) → { points, line, dispose }
 */
import * as THREE from 'three';
import type { Heightfield } from '../terrain/heightfield.ts';

/** 抬高常量：贴地采样后统一抬升这一高度，折线不被地形网格面吃掉（防深度冲突） */
export const PATH_LIFT = 0.8;

/** 巡检路点缺省值：环山一圈的 8 个数据点（装配层直接消费，可按需换置，接缝只传数据） */
export const DEFAULT_PATROL_WAYPOINTS: { x: number; z: number }[] = [
  { x: 40, z: 0 },
  { x: 28, z: 28 },
  { x: 0, z: 40 },
  { x: -28, z: 28 },
  { x: -40, z: 0 },
  { x: -28, z: -28 },
  { x: 0, z: -40 },
  { x: 28, z: -28 },
];

/** 巡检路径（契约冻结面）：贴地路径点 + 折线可视化对象 + 显式 dispose */
export interface PatrolPath {
  /** 贴地巡检路径点：逐点 sample 高程跟随 + 抬高常量，顺序与 waypoints 一致 */
  points: THREE.Vector3[];
  /** 可视化线对象：折线 Line，顶点数 = waypoints 数 */
  line: THREE.Line;
  dispose(): void;
}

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
