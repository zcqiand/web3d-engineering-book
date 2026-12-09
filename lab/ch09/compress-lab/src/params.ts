// 变体由 URL 决定而非运行时改参（沿 ch08 判例）：?variant= 取值与压缩流水线
// 的方案命名逐字一致——baseline|draco|ktx2|meshopt|combo，缺省加载基准件。
// 每个变体对应 public/assets/ 下的一份同源产物，切换变体即切换地址栏，
// 同机位同光照下的画面差异与耗时差异都只来自压缩方案本身。
export type Variant = 'baseline' | 'draco' | 'ktx2' | 'meshopt' | 'combo';

const VALID: readonly Variant[] = ['baseline', 'draco', 'ktx2', 'meshopt', 'combo'];

export const variant: Variant = (() => {
  const raw = new URLSearchParams(location.search).get('variant');
  return VALID.includes(raw as Variant) ? (raw as Variant) : 'baseline';
})();
