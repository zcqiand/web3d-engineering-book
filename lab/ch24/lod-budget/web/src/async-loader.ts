/**
 * 异步加载器 —— 按需拉取 + 等待期过渡呈现。
 * 触发时机 = 距离进入阈值（消费侧 LodController 的档位变化回调）；
 * 等待期旧档持续在屏（禁白屏），新档就绪后同网格原地换几何/贴图，切换零跳变；
 * 与释放管理器对接，加载/释放时序全部留痕（请求序、就绪序、释放序可复现）。
 * 延迟经注入实现（演示=定时器，自测=可控步进桩件），保证时序确定性。
 */
import type { LodTier } from './lod-controller.ts';
import type { TierAsset } from './asset-family.ts';
import type { DisposeManager } from './dispose-manager.ts';

export interface TierLoaderOptions {
  /** 档位资产构建器（真实=程序化生成或远端拉取；自测=桩件） */
  build: (tier: LodTier) => TierAsset | Promise<TierAsset>;
  /** 单次加载延迟毫秒（模拟拉取耗时）；缺省 0 */
  latencyMs?: number;
  /** 延迟实现（演示=setTimeout；自测注入可控步进） */
  delay?: (ms: number) => Promise<void>;
  /** 释放管理器（档位卸载经它走钩子逐一 dispose） */
  disposeManager: DisposeManager;
}

export type LoadPhase = 'idle' | 'loading' | 'ready';

/** 单档加载状态：阶段 + 当前资产（loading 期间 current 保持旧档=过渡呈现） */
interface TierSlot {
  phase: LoadPhase;
  asset: TierAsset | null;
  promise: Promise<TierAsset> | null;
}

export class TierLoader {
  private readonly slots = new Map<LodTier, TierSlot>();

  private readonly build: TierLoaderOptions['build'];

  private readonly latencyMs: number;

  private readonly delay: (ms: number) => Promise<void>;

  private readonly manager: DisposeManager;

  /** 请求序留痕（按需拉取时序可复现） */
  readonly requests: LodTier[] = [];

  /** 就绪序留痕 */
  readonly completions: LodTier[] = [];

  constructor(options: TierLoaderOptions) {
    this.build = options.build;
    this.latencyMs = options.latencyMs ?? 0;
    this.delay = options.delay ?? ((ms) => new Promise((resolve) => { setTimeout(resolve, ms); }));
    this.manager = options.disposeManager;
  }

  private slot(tier: LodTier): TierSlot {
    let slot = this.slots.get(tier);
    if (!slot) {
      slot = { phase: 'idle', asset: null, promise: null };
      this.slots.set(tier, slot);
    }
    return slot;
  }

  /** 档位是否已就绪可用 */
  isReady(tier: LodTier): boolean {
    return this.slot(tier).phase === 'ready';
  }

  /** 是否处于等待期（有请求在途=过渡呈现窗口） */
  get transitioning(): boolean {
    for (const slot of this.slots.values()) {
      if (slot.phase === 'loading') return true;
    }
    return false;
  }

  /**
   * 按需拉取：未就绪才发起；在途请求合并（去重，零重复加载）；
   * 等待期 slot.phase=loading，current 资产不动（旧档在屏）。
   */
  request(tier: LodTier): Promise<TierAsset> {
    const slot = this.slot(tier);
    if (slot.promise) return slot.promise;
    this.requests.push(tier);
    slot.phase = 'loading';
    slot.promise = (async () => {
      if (this.latencyMs > 0) await this.delay(this.latencyMs);
      const asset = await this.build(tier);
      slot.asset = asset;
      slot.phase = 'ready';
      this.completions.push(tier);
      return asset;
    })();
    return slot.promise;
  }

  /** 取就绪资产（未就绪返回 null，消费侧继续用旧档） */
  get(tier: LodTier): TierAsset | null {
    return this.slot(tier).asset;
  }

  /** 卸载某档资产：经释放管理器逐一 dispose，时序留痕 */
  release(tier: LodTier): void {
    const slot = this.slot(tier);
    if (!slot.asset) return;
    const key = `tier-${tier}`;
    this.manager.register(key, slot.asset);
    this.manager.release(key);
    slot.asset = null;
    slot.phase = 'idle';
    slot.promise = null;
  }
}
