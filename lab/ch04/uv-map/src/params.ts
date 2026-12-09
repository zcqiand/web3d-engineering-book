// 参数与场景逻辑分离：沿用 ch01 模板立下的 HMR 通路形态（回指第 1 章）。
// 色彩空间档与平铺重复数都走热更：main.ts 的 sync() 在 accept 回调里重设
// texture.colorSpace（含 needsUpdate）与 repeat，改完即时生效、不重置场景。

/** 色彩空间档：'srgb' = 正确档（颜色贴图声明感知空间）；'linear' = 错位档（同一份数据被当作线性数值跳过解码） */
export type ColorSpaceTier = 'srgb' | 'linear';

export interface LabParams {
  /** 右侧对照块的色彩空间档位（左侧参照块恒为 sRGB 正确档，保证对照有基准） */
  colorSpaceTier: ColorSpaceTier;
  /** 棋盘格在 UV 空间 0-1 内的平铺重复数，两块方块共用同一数值 */
  repeat: number;
}

export const params: LabParams = {
  colorSpaceTier: 'srgb',
  repeat: 2,
};
