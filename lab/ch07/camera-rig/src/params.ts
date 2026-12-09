import type { ClippingMode } from './demo-scene';

// 参数与场景逻辑分离：沿用 ch01 模板立下的 HMR 通路形态（回指第 1 章）。
export interface LabParams {
  /** 裁剪演示两态：'ok' = 模板遗产参数；'broken' = near 过大切模型 + far 过小裁尾 */
  clippingMode: ClippingMode;
}

export const params: LabParams = {
  // 首屏正常档：先看见成立面，再切失当档对照
  clippingMode: 'ok',
};
