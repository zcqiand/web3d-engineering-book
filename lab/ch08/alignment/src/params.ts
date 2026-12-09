// 两态由 URL 决定而非运行时改参：?variant=wrong 加载错误导出资产做偏差对照，
// 其余取值（含缺省）一律加载正确导出资产。切态即改地址栏，无须另做开关控件。
export type Variant = 'wrong' | 'fixed';

export const variant: Variant =
  new URLSearchParams(location.search).get('variant') === 'wrong'
    ? 'wrong'
    : 'fixed';
