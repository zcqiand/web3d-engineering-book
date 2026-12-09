// 参数与场景逻辑分离：沿用 ch01 模板立下的 HMR 通路形态（初始化细节回指第 1 章）。
// 模式档位的类型在此集中定义——三档开关本体在 main.ts 顶部 MODE（改 main.ts 触发 Vite 整页刷新，正好重建故障件）；
// 颜色走本文件的 HMR 热更通路，改完即时生效、不重置场景。
export type LabMode = 'healthy' | 'inward-normal' | 'flipped-winding';

export interface LabParams {
  /** 两态对照圆柱（机械件造型）的颜色，接受任意 CSS 颜色字符串 */
  accentColor: string;
  /** 故障件与健康参照件共用的颜色：颜色也必须一致，「同灯同材质只动数据」的对照才成立 */
  faultColor: string;
}

export const params: LabParams = {
  accentColor: '#4a9eda',
  faultColor: '#9c6ade',
};
