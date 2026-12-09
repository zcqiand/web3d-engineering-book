/**
 * 报价映射器 —— 配置状态到报价单的映射与联动刷新（报价数据流模块，装配层交付）。
 * 纯逻辑模块：零 three 依赖、零渲染职责，只消费配置状态的只读快照——
 * 配置状态单一数据源归 config-state 模块，本模块不持有任何配置本体，只做映射。
 *
 * 映射表与价目表同源：src/quote/price-table.json（物料价目），本模块只按表算钱，
 * 不内嵌任何价格常量——改价只改价目表，映射逻辑零改动。
 */

/** 配置快照结构（与 config-state 模块接口契约逐字对齐：座椅三变体/内饰两变体/氛围灯开关与强度） */
export interface ConfigSnapshot {
  seatVariant: 'seat-a' | 'seat-b' | 'seat-c';
  trimVariant: 'trim-a' | 'trim-b';
  ambient: { on: boolean; intensity: number };
}

/** 配置状态消费面（结构类型，与 config-state 的 createConfigState 返回面同形，duck typing 对账） */
export interface ConfigStateLike {
  get(): ConfigSnapshot;
  subscribe(fn: () => void): () => void;
}

/** 物料价目结构（与 price-table.json 逐字段对齐） */
export interface PriceTable {
  currency: string;
  items: Record<string, { label: string; unitPrice: number }>;
  ambient: { label: string; basePrice: number; perStep: number; step: number; intensityMax: number };
}

/** 报价行：键/物料名/金额（金额为整数元，零小数） */
export interface QuoteLine {
  key: string;
  label: string;
  amount: number;
}

/**
 * 创建报价映射器。行为面：
 * - lines()：当前配置态逐行报价（座椅行+内饰行恒有；氛围灯行仅在开启时出现）；
 * - total()：各行金额合计；
 * - subscribe(configState)：订阅配置变更，变更即重算缓存并通知 onChange 监听面；
 * - dispose()：退订配置状态并清空监听面（映射器不再接收刷新）。
 */
export function createQuoteMapper(configState: ConfigStateLike, priceTable: PriceTable): {
  lines(): QuoteLine[];
  total(): number;
  onChange(fn: () => void): () => void;
  dispose(): void;
} {
  let cache: QuoteLine[] = [];
  const listeners = new Set<() => void>();

  /** 按当前配置快照逐行映射（纯函数，映射规则唯一在此处） */
  function computeLines(snapshot: ConfigSnapshot): QuoteLine[] {
    const result: QuoteLine[] = [];
    const seat = priceTable.items[snapshot.seatVariant];
    if (!seat) throw new Error(`quote-mapper: 价目表缺少座椅条目 ${snapshot.seatVariant}`);
    result.push({ key: snapshot.seatVariant, label: seat.label, amount: seat.unitPrice });
    const trim = priceTable.items[snapshot.trimVariant];
    if (!trim) throw new Error(`quote-mapper: 价目表缺少内饰条目 ${snapshot.trimVariant}`);
    result.push({ key: snapshot.trimVariant, label: trim.label, amount: trim.unitPrice });
    if (snapshot.ambient.on) {
      // 强度按档折算：step 档距 + 四舍五入取整档数，金额恒为整数元
      const clamped = Math.min(Math.max(snapshot.ambient.intensity, 0), priceTable.ambient.intensityMax);
      const steps = Math.round(clamped / priceTable.ambient.step);
      result.push({
        key: 'ambient',
        label: priceTable.ambient.label,
        amount: priceTable.ambient.basePrice + priceTable.ambient.perStep * steps,
      });
    }
    return result;
  }

  function refresh(): void {
    cache = computeLines(configState.get());
    for (const fn of listeners) fn();
  }

  // 订阅配置状态联动刷新：零参回调 + get() 拉取，对 config-state 的 subscribe 回调签名两侧兼容；
  // 退订函数留存，dispose 时真退订
  const unsubscribe = configState.subscribe(() => refresh());
  refresh();

  return {
    lines(): QuoteLine[] {
      return cache.map((line) => ({ ...line }));
    },
    total(): number {
      return cache.reduce((sum, line) => sum + line.amount, 0);
    },
    /** HUD/演示侧订阅报价刷新（返回退订函数） */
    onChange(fn: () => void): () => void {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /** 退订配置状态、清空监听面；此后配置变更不再触发刷新（口径断言用） */
    dispose(): void {
      unsubscribe();
      listeners.clear();
    },
  };
}
