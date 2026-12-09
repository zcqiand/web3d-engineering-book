// 复用自 lab/ch24/lod-budget/web/src/lod-controller.ts（第 24 章 LOD 三级切换控制器，逐字节摘录）
/**
 * LOD 三级切换控制器 —— 同资产高/中/低三档，按相机距离判档。
 * 滞回防抖：进档（换更精细档）与退档（换更粗档）阈值错开成滞回带，
 * 边界附近往返推拉相机不会来回抖档。纯逻辑模块，不依赖渲染器，可被自测直接驱动。
 *
 * 档位枚举（全书锁定口径）：high（近，最精细）/ mid（中）/ low（远，最粗），不设其他记号体系。
 */

export type LodTier = 'high' | 'mid' | 'low';

export const LOD_TIERS: readonly LodTier[] = ['high', 'mid', 'low'];

export interface LodThresholds {
  /** high 退档阈值：距离达到该值即从 high 降 mid */
  nearDown: number;
  /** high 进档阈值：当前 mid 且距离小于该值才升 high（与 nearDown 错开） */
  nearUp: number;
  /** mid 退档阈值：距离达到该值即从 mid 降 low */
  farDown: number;
  /** mid 进档阈值：当前 low 且距离小于该值才升 mid（与 farDown 错开） */
  farUp: number;
}

/** 缺省阈值：滞回带宽 4 个世界单位（30 比 26、80 比 74） */
export const DEFAULT_THRESHOLDS: LodThresholds = {
  nearDown: 30,
  nearUp: 26,
  farDown: 80,
  farUp: 74,
};

/** 阈值合法性：退档阈值必须大于对应进档阈值（滞回带为正），且内外边界不交叉 */
export function validateThresholds(t: LodThresholds): boolean {
  return t.nearDown > t.nearUp && t.farDown > t.farUp && t.nearUp < t.farDown;
}

/**
 * 按当前档与距离判下一档（纯函数，滞回防抖核心）：
 *   退档只看退档阈值（nearDown/farDown）；
 *   进档只看进档阈值（nearUp/farUp）；
 *   距离落在滞回带内时保持当前档不动。
 */
export function evaluateTier(
  distance: number,
  current: LodTier,
  thresholds: LodThresholds = DEFAULT_THRESHOLDS,
): LodTier {
  switch (current) {
    case 'high':
      return distance >= thresholds.nearDown ? 'mid' : 'high';
    case 'mid':
      if (distance >= thresholds.farDown) return 'low';
      if (distance < thresholds.nearUp) return 'high';
      return 'mid';
    case 'low':
      return distance < thresholds.farUp ? 'mid' : 'low';
    default:
      return current;
  }
}

export interface LodControllerOptions {
  thresholds?: LodThresholds;
  /** 档位变化回调（加载器据此发起按需拉取） */
  onTierChange?: (from: LodTier, to: LodTier) => void;
}

/**
 * 控制器实体：持当前档，逐帧喂距离即可。切换零跳变由消费侧保证
 * （等待期旧档持续在屏或低模先行，见 async-loader / demo-scene）。
 */
export class LodController {
  readonly thresholds: LodThresholds;

  private current: LodTier = 'low';

  private readonly changeHandler?: (from: LodTier, to: LodTier) => void;

  constructor(options: LodControllerOptions = {}) {
    this.thresholds = options.thresholds ?? DEFAULT_THRESHOLDS;
    this.changeHandler = options.onTierChange;
  }

  get tier(): LodTier {
    return this.current;
  }

  /** 喂入当前相机距离，返回本帧生效档位；档位变化时触发回调 */
  update(distance: number): LodTier {
    const next = evaluateTier(distance, this.current, this.thresholds);
    if (next !== this.current) {
      const from = this.current;
      this.current = next;
      if (this.changeHandler) this.changeHandler(from, next);
    }
    return this.current;
  }

  /** 强制置档（演示/自测用；同样走回调，保证加载器时序一致） */
  force(tier: LodTier): void {
    if (tier === this.current) return;
    const from = this.current;
    this.current = tier;
    if (this.changeHandler) this.changeHandler(from, tier);
  }
}
