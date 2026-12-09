import * as THREE from 'three';

/**
 * 程序化合成剪辑工厂——自测专用。
 * 真实 glTF 角色资产由实测臂一交付后在整合臂合流；本工厂只造「合成轨道」：
 * 一段正弦浮沉的待机轨道 + 一段直线行进的行走轨道，绑定到同一个演示节点上。
 * 轨道类型与绑定名规则与真实 glTF 剪辑一致（VectorKeyframeTrack + 节点名.属性），
 * 因此组件对合成剪辑与真实剪辑的执行路径完全相同。
 */

const CYCLE_SECONDS = 1.0; // 两条剪辑各一个循环的时长
const STEPS = 11; // 采样点数（含首尾闭合点）

function sampleTimes(): number[] {
  return Array.from({ length: STEPS }, (_, i) => (i / (STEPS - 1)) * CYCLE_SECONDS);
}

/** 待机：原地正弦浮沉，位置只动 y 轴 */
export function makeIdleClip(): THREE.AnimationClip {
  const times = sampleTimes();
  const values: number[] = [];
  for (const t of times) {
    values.push(0, Math.sin((t / CYCLE_SECONDS) * Math.PI * 2) * 0.05, 0);
  }
  const track = new THREE.VectorKeyframeTrack('actor.position', times, values);
  return new THREE.AnimationClip('idle', CYCLE_SECONDS, [track]);
}

/** 行走：沿 z 轴匀速直线前进，每循环位移 0.4 */
export function makeWalkClip(): THREE.AnimationClip {
  const times = sampleTimes();
  const values: number[] = [];
  for (const t of times) {
    values.push(0, 0, (t / CYCLE_SECONDS) * 0.4);
  }
  const track = new THREE.VectorKeyframeTrack('actor.position', times, values);
  return new THREE.AnimationClip('walk', CYCLE_SECONDS, [track]);
}

/** 演示用根对象：一个名为 actor 的节点，供轨道按名字绑定 */
export function makeActorRoot(): THREE.Object3D {
  const root = new THREE.Object3D();
  const actor = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.6, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x66aa88 })
  );
  actor.name = 'actor';
  root.add(actor);
  return root;
}
