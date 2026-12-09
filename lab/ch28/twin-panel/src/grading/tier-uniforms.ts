/**
 * 视觉分级配置面（grading 模块）——档位 → 着色器 uniform 取值的唯一换算表。
 *
 * 复用纪律：特效本体 = 第 21 章 shader-fx 组件（attachScanFx）原样挂载，
 * GLSL 源码零新增（围栏内亦零新写），分级差异只落在 uniform 配置面：
 * uBaseColor / uEdgeColor / uScanColor 三色加泛光强度按档位取值。
 * 下表三组色值为本工程自定配置（组件机制是复用面，色值不是）。
 *
 * 档位取值消费 src/ingestion/schema.js 的 VISUAL_TIERS，
 * 不得在此另立档位体系（状态映射契约硬约束）。
 */

/** 档位 → uniform 配置：颜色为 0xRRGGBB 十六进制面，泛光强度为浮点系数 */
export const TIER_UNIFORMS = {
  // calm（日常态）：低亮度冷色底，泛光收到底档，面板整体安静
  calm: { uBaseColor: 0x1a2130, uEdgeColor: 0x2c6e8f, uScanColor: 0x274b63, bloomStrength: 0.35 },
  // alert（告警档）：琥珀色边线 + 橙色扫描带，泛光抬一档，边缘开始晕开
  alert: { uBaseColor: 0x1a2130, uEdgeColor: 0xffb020, uScanColor: 0xff8c1a, bloomStrength: 0.7 },
  // alarm（严重告警档）：红边线 + 深红扫描带，泛光顶档，亮边醒目
  alarm: { uBaseColor: 0x241018, uEdgeColor: 0xff3030, uScanColor: 0xd40000, bloomStrength: 1.2 },
} as const;

export type TierUniformConfig = (typeof TIER_UNIFORMS)[keyof typeof TIER_UNIFORMS];

/**
 * 告警高亮挂载（接线占位——真实挂载在装配批次落地）：
 *   import { attachScanFx } from '../../../ch21/shader-fx/web/src/scan-fx.ts';
 *   const handle = attachScanFx(stationGroup, { ...TIER_UNIFORMS[tier] });
 * 返回 ScanFxHandle；泛光强度另入后处理链的泛光 pass 参数面
 * （第 21 章同款三级链序原样接入：RenderPass 起链、泛光 pass 加工、OutputPass 收尾）。
 */
export function mountHighlight(_stationGroup: unknown, tier: keyof typeof TIER_UNIFORMS): TierUniformConfig {
  // 占位返回配置面，供装配侧核对取值；真实接线零改写组件本体
  return TIER_UNIFORMS[tier];
}

/**
 * 告警高亮卸载（接线占位）：特效句柄卸载即还原原材质、显存随卸载归还，
 * handle.dispose() 幂等可重复调用（第 21 章组件自带卸载还原面，
 * 释放纪律沿第 24 章释放管理器口径直接沿用）。
 */
export function unmountHighlight(_handle: unknown): void {
  // 占位：真实接线调用 handle.dispose()
}
