// 变体由 URL 决定而非运行时改参（沿 ch08/ch09 判例）：?variant= 取值与
// public/assets/ 下的文件名一一对应，缺省加载倒扣故障件。
// 十一个变体 = 四类故障各两态（故障/修复）+ 叠加现场三帧（故障/材质已剥/全修复）。
export type Variant =
  | 'flip' | 'fixed-flip'
  | 'dark' | 'fixed-dark'
  | 'material' | 'fixed-material'
  | 'scale' | 'fixed-scale'
  | 'multi' | 'multi-step1' | 'fixed-multi';

// 文件名与资产生成器逐字对齐：fault-<类>.glb / fixed-<类>.glb / 叠加链两件
export const ASSET_FILES: Record<Variant, string> = {
  flip: 'fault-flip.glb',
  'fixed-flip': 'fixed-flip.glb',
  dark: 'fault-dark.glb',
  'fixed-dark': 'fixed-dark.glb',
  material: 'fault-material.glb',
  'fixed-material': 'fixed-material.glb',
  scale: 'fault-scale.glb',
  'fixed-scale': 'fixed-scale.glb',
  multi: 'fault-multi.glb',
  'multi-step1': 'multi-step1.glb',
  'fixed-multi': 'fixed-multi.glb',
};

// 面板标签用类目名义：倒扣/发黑/材质丢失/缩放异常四类目名 + 叠加现场三帧
export const LABELS: Record<Variant, string> = {
  flip: '倒扣 · 故障',
  'fixed-flip': '倒扣 · 修复',
  dark: '发黑 · 故障',
  'fixed-dark': '发黑 · 修复',
  material: '材质丢失 · 故障',
  'fixed-material': '材质丢失 · 修复',
  scale: '缩放异常 · 故障',
  'fixed-scale': '缩放异常 · 修复',
  multi: '叠加 · 现场',
  'multi-step1': '叠加 · 材质已剥',
  'fixed-multi': '叠加 · 全修复',
};

export const VARIANTS = Object.keys(ASSET_FILES) as Variant[];

export const variant: Variant = (() => {
  const raw = new URLSearchParams(location.search).get('variant');
  return VARIANTS.includes(raw as Variant) ? (raw as Variant) : 'flip';
})();
