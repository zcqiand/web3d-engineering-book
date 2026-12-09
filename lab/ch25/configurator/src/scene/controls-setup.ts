// 复用自 lab/ch07/camera-rig/src/controls-setup.ts（第 7 章轨道交互手感参数面，逐字节摘录；仅 import 补 .ts 扩展名）
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * 三交互（环绕/平移/缩放）的手感参数面，集中成一处便于整体调校：
 * 换场景复用时只需覆写个别字段，不必翻 OrbitControls 全量文档。
 */
export interface ControlsTuning {
  /** 环绕灵敏度（左键拖动） */
  rotateSpeed: number;
  /** 平移灵敏度（右键拖动） */
  panSpeed: number;
  /** 缩放灵敏度（滚轮） */
  zoomSpeed: number;
  /** 阻尼系数：每帧速度保留比例的倒数侧——越小惯性越长越「漂」 */
  dampingFactor: number;
}

// 手感参数取舍（轨道交互参数面）：默认值（damping 0.05 / 各速度 1.0）整体偏「滑」，
// 查看单个模型的场景容易拖过头；环绕略降防转晕，平移略降配合屏幕面平移更稳，
// 阻尼抬到 0.08 让松手后的惯性滑行短而干脆——跟手但不生硬
export const DEFAULT_TUNING: ControlsTuning = {
  rotateSpeed: 0.9,
  panSpeed: 0.8,
  zoomSpeed: 0.9,
  dampingFactor: 0.08,
};

export function setupControls(
  camera: THREE.Camera,
  domElement: HTMLElement,
  tuning: ControlsTuning = DEFAULT_TUNING,
): OrbitControls {
  // OrbitControls 由 three@0.187.0 自带 examples/jsm 提供，零新增依赖
  const controls = new OrbitControls(camera, domElement);

  // 阻尼（惯性滑行）：开启后松手画面继续滑一小段再停；
  // 代价比是必须逐帧调 update() 推进收敛——漏调则手感失灵、滑行永不停
  controls.enableDamping = true;
  controls.dampingFactor = tuning.dampingFactor;

  controls.rotateSpeed = tuning.rotateSpeed;
  controls.panSpeed = tuning.panSpeed;
  controls.zoomSpeed = tuning.zoomSpeed;

  // 平移沿屏幕平面而非世界地面：查看单个模型时「往哪拖就往哪移」更直觉，
  // 不用先在脑内换算地面方位
  controls.screenSpacePanning = true;

  // 缩放限位：太近会穿进模型内部（近裁剪面把外壳切穿），
  // 太远会拉出远裁剪面（整景消失）——把两种失当都挡在参数层
  controls.minDistance = 0.5;
  controls.maxDistance = 30;

  return controls;
}
