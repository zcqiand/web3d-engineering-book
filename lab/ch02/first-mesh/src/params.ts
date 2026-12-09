// 参数与场景逻辑分离：沿用 ch01 模板立下的 HMR 通路形态（初始化细节回指第 1 章）。
// Vite 只热更被改动的模块——改这个文件不触发整页刷新，画面平滑过渡。
export interface MeshParams {
  /** 三角面颜色，接受任意 CSS 颜色字符串 */
  triangleColor: string;
}

export const params: MeshParams = {
  triangleColor: '#4a9eda',
};
