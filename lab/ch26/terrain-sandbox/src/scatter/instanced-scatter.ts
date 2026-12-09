/**
 * 实例化渲染接入模块 —— 散布点位进 InstancedMesh（植被/岩石两族，每族恰一个
 * InstancedMesh = 每族一次绘制调用，即第 23 章实证读数在本工程的落地面）。
 * 接入形态沿 lab/ch23/instancing 的组件口径（吃网格/材质/变换数组，吐 InstancedMesh），
 * 本模块按散布点位批量 setMatrixAt，原理不重讲。
 */
import * as THREE from 'three';
import {
  countViolations,
  makeRockRules,
  makeTreeRules,
  scatterPoints,
  type ScatterPoint,
} from './scatter-rules.ts';
import type { Heightfield, TerrainConfig } from '../terrain/heightfield.ts';
import type { ProtoAsset } from '../assets/prototypes.ts';

/** 散布场（契约冻结面）：两族实例化网格 + 计数 + 违规数（恒 0）+ 显式 dispose */
export interface ScatterField {
  /** 植被族实例化网格 */
  trees: THREE.InstancedMesh;
  /** 岩石族实例化网格 */
  rocks: THREE.InstancedMesh;
  counts: { trees: number; rocks: number };
  /** 违反散布规则的实例数（自检计数，供断言，期望恒 0） */
  violations: number;
  dispose(): void;
}

/** 点位 → 实例变换矩阵：基点贴地表（prototype 以 y=0 为根基），绕 Y 随机朝向 + 尺度扰动 */
function matrixAt(point: ScatterPoint): THREE.Matrix4 {
  const quaternion = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 1, 0),
    point.rotationY,
  );
  const s = point.scale;
  return new THREE.Matrix4().compose(
    new THREE.Vector3(point.x, point.y, point.z),
    quaternion,
    new THREE.Vector3(s, s, s),
  );
}

/** 一族点位 → 一个 InstancedMesh：与 prototype 共享网格与材质，不克隆不复制 */
function buildInstanced(proto: ProtoAsset, points: ScatterPoint[]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(proto.geometry, proto.material, points.length);
  points.forEach((point, index) => {
    mesh.setMatrixAt(index, matrixAt(point));
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

/** 散布场工厂：规则筛点位 → 两族各建一个 InstancedMesh → 违规自检 */
export function createScatterField(
  heightfield: Heightfield,
  config: TerrainConfig,
  protoTree: ProtoAsset,
  protoRock: ProtoAsset,
): ScatterField {
  const treePoints = scatterPoints(heightfield, makeTreeRules(config), config.seed);
  const rockPoints = scatterPoints(heightfield, makeRockRules(config), config.seed + 77);
  const trees = buildInstanced(protoTree, treePoints.points);
  const rocks = buildInstanced(protoRock, rockPoints.points);
  const violations =
    countViolations(heightfield, makeTreeRules(config), treePoints.points) +
    countViolations(heightfield, makeRockRules(config), rockPoints.points);
  return {
    trees,
    rocks,
    counts: { trees: treePoints.points.length, rocks: rockPoints.points.length },
    violations,
    dispose(): void {
      // 只释放本字段持有的 GPU 面（两族实例属性缓冲）；prototype 三样归 assets 层 dispose，
      // 所有权边界与 ch24 释放纪律同口径：各自持有者显式 dispose，逐一释放
      trees.dispose();
      rocks.dispose();
    },
  };
}
