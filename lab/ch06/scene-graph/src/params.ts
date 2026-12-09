// 参数与场景逻辑分离：沿用 ch01 模板立下的 HMR 通路形态（回指第 1 章）。
import type { PivotMode } from './pivot-demo';

export interface LabParams {
  /** 门两态：true = 开（目标开合约 100°），false = 关；切换走缓动动画 */
  doorOpen: boolean;
  /** Pivot 两态：'wrong' = 基准点留在几何中心（绕错轴打转）；'zeroed' = Pivot 归零到铰链边线 */
  pivotMode: PivotMode;
}

export const params: LabParams = {
  doorOpen: false,
  // 首屏先呈现错轴档：先看见场面，再切归零档对照
  pivotMode: 'wrong',
};
