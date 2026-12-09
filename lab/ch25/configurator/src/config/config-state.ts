/**
 * 配置状态单一数据源 —— 配置器三模块范式之「配置」模块。
 *
 * 接口契约（与装配层共同冻结，禁改动）：
 *   createConfigState() → { get(), set(patch), subscribe(fn) }
 * 职责边界：只持有配置状态（座椅三变体 / 内饰两变体 / 氛围灯开关+强度），
 * 零报价数据——报价映射解耦归装配层 quote-mapper，本模块字段白名单即解耦的执行面：
 * 任何白名单外的字段（含报价类字段）在 set 入口直接拒绝。
 */

/** 座椅三变体 */
export type SeatVariant = 'seat-a' | 'seat-b' | 'seat-c';

/** 内饰两变体 */
export type TrimVariant = 'trim-a' | 'trim-b';

/** 氛围灯配置：开关 + 归一化强度（0..1） */
export interface AmbientConfig {
  on: boolean;
  intensity: number;
}

/** 配置状态形状（冻结契约，字段面即上面三类） */
export interface ConfigStateShape {
  seatVariant: SeatVariant;
  trimVariant: TrimVariant;
  ambient: AmbientConfig;
}

export type ConfigListener = (state: Readonly<ConfigStateShape>) => void;

export interface ConfigStore {
  /** 当前配置（冻结对象，只读） */
  get(): Readonly<ConfigStateShape>;
  /** 合并式写入：patch 缺省字段保持现值；非法字段/非法值直接抛错 */
  set(patch: Partial<ConfigStateShape>): void;
  /** 订阅变更，返回退订函数 */
  subscribe(listener: ConfigListener): () => void;
}

/** 缺省配置：座椅 seat-a、内饰 trim-a、氛围灯关且强度 0 */
export const DEFAULT_CONFIG: Readonly<ConfigStateShape> = Object.freeze({
  seatVariant: 'seat-a',
  trimVariant: 'trim-a',
  ambient: Object.freeze({ on: false, intensity: 0 }),
});

const SEAT_VARIANTS: readonly SeatVariant[] = ['seat-a', 'seat-b', 'seat-c'];
const TRIM_VARIANTS: readonly TrimVariant[] = ['trim-a', 'trim-b'];

/** 字段白名单：白名单外字段一律拒绝（报价解耦的机器执行面） */
const FIELD_WHITELIST: ReadonlySet<string> = new Set(['seatVariant', 'trimVariant', 'ambient']);

function assertSeatVariant(value: unknown): asserts value is SeatVariant {
  if (typeof value !== 'string' || !SEAT_VARIANTS.includes(value as SeatVariant)) {
    throw new Error(`config-state: 非法座椅变体: ${String(value)}`);
  }
}

function assertTrimVariant(value: unknown): asserts value is TrimVariant {
  if (typeof value !== 'string' || !TRIM_VARIANTS.includes(value as TrimVariant)) {
    throw new Error(`config-state: 非法内饰变体: ${String(value)}`);
  }
}

function assertAmbient(value: unknown): asserts value is Partial<AmbientConfig> {
  if (typeof value !== 'object' || value === null) {
    throw new Error('config-state: ambient 必须是对象');
  }
  const ambient = value as Partial<AmbientConfig>;
  // 部分面校验：set 的 ambient 补丁允许只带子字段（缺省子字段合并时保持现值）
  if ('on' in ambient && typeof ambient.on !== 'boolean') {
    throw new Error('config-state: ambient.on 必须是布尔值');
  }
  if ('intensity' in ambient && (typeof ambient.intensity !== 'number' || !Number.isFinite(ambient.intensity)
    || ambient.intensity < 0 || ambient.intensity > 1)) {
    throw new Error('config-state: ambient.intensity 必须是 0..1 区间内的有限数值');
  }
}

/** 入口校验：白名单外字段抛错（不静默吞掉，防报价类字段混入配置源） */
function assertPatch(patch: Record<string, unknown>): void {
  for (const key of Object.keys(patch)) {
    if (!FIELD_WHITELIST.has(key)) {
      throw new Error(`config-state: 白名单外字段拒绝写入: ${key}`);
    }
  }
  if ('seatVariant' in patch) assertSeatVariant(patch.seatVariant);
  if ('trimVariant' in patch) assertTrimVariant(patch.trimVariant);
  if ('ambient' in patch) assertAmbient(patch.ambient);
}

/**
 * 创建配置状态单一数据源：状态对象冻结只读，set 走「校验→新对象→广播」，
 * 订阅者在广播时机拿到的是已生效的新状态。
 */
export function createConfigState(initial: Partial<ConfigStateShape> = {}): ConfigStore {
  assertPatch(initial as Record<string, unknown>);
  let state: Readonly<ConfigStateShape> = Object.freeze({
    seatVariant: initial.seatVariant ?? DEFAULT_CONFIG.seatVariant,
    trimVariant: initial.trimVariant ?? DEFAULT_CONFIG.trimVariant,
    ambient: Object.freeze({ ...DEFAULT_CONFIG.ambient, ...(initial.ambient ?? {}) }),
  });

  const listeners = new Set<ConfigListener>();

  return {
    get(): Readonly<ConfigStateShape> {
      return state;
    },
    set(patch: Partial<ConfigStateShape>): void {
      assertPatch(patch as Record<string, unknown>);
      const next: ConfigStateShape = {
        seatVariant: patch.seatVariant ?? state.seatVariant,
        trimVariant: patch.trimVariant ?? state.trimVariant,
        // ambient 为部分合并：patch 里没带的子字段保持现值
        ambient: Object.freeze({
          on: patch.ambient?.on ?? state.ambient.on,
          intensity: patch.ambient?.intensity ?? state.ambient.intensity,
        }),
      };
      state = Object.freeze(next);
      for (const listener of listeners) {
        listener(state);
      }
    },
    subscribe(listener: ConfigListener): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
