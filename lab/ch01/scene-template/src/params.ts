// 场景参数集中在这里定义，是有意为之：
// ch01 的 HMR 演示就改这个文件——Vite 只热更被改动的模块，
// 参数与场景逻辑分离后，改参数不会触发整页刷新，画面平滑过渡。
export interface SceneParams {
  /** 立方体自转速度（弧度/秒），0 表示静止 */
  rotateSpeed: number;
  /** 立方体材质颜色，接受任意 CSS 颜色字符串 */
  cubeColor: string;
}

export const params: SceneParams = {
  rotateSpeed: 0.6,
  cubeColor: '#4a9eda',
};
