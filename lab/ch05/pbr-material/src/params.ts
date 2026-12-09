// 参数与场景逻辑分离：沿用 ch01 模板立下的 HMR 通路形态（回指第 1 章）。
// 粗糙度与 IBL 开关都走热更：main.ts 的 sync() 在 accept 回调里重设
// material.roughness 与 scene.environment，改完即时生效、不重置场景。

export type IblState = 'on' | 'off';

export interface LabParams {
  /** 金属球粗糙度：0.1（锐利反射）与 0.6（模糊反射）双态对照的交互参数，滑条可连续调 */
  roughness: number;
  /** IBL 开关：'on' = 环境配光齐全；'off' = 保留一盏直射灯，呈现缺环境照明的显影对照 */
  ibl: IblState;
}

export const params: LabParams = {
  roughness: 0.1,
  ibl: 'on',
};
