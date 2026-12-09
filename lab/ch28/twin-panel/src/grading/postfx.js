/**
 * 后处理链接入（grading 模块）——第 21 章同款三级链序的原样接入面。
 *
 * 链序纪律（第 21 章口径，本文件只沿用不重组）：
 *   RenderPass 起链（首级，位置不可动——底图在前，特效才有加工对象）
 *   → UnrealBloomPass 加工（泛光级，亮边晕开所在）
 *   → OutputPass 收尾（末级，输出转换居末，其后再无加工）。
 * 三级各占一位、次序不可调换、零第四级；组装本体 = 第 21 章组件
 * （../../../../ch21/shader-fx/web/src/composer.ts）原样调用，零改写。
 *
 * 本工程消费面：只在泛光强度参数面按告警档位取值（档位表见
 * tier-uniforms.ts），链序与 pass 组成零改动。
 */
import { buildPasses, createComposerChain } from '../../../../ch21/shader-fx/web/src/composer.ts';
import { TIER_UNIFORMS } from './tier-uniforms.ts';

/** 链序契约（与第 21 章组件 selftest 口径一致，供断言机检） */
export const POSTFX_CHAIN_NAMES = ['RenderPass', 'UnrealBloomPass', 'OutputPass'];

/** 档位 → 泛光强度取值（纯函数，可在 Node 自测直接驱动） */
export function bloomStrengthFor(tier) {
  const cfg = TIER_UNIFORMS[tier];
  if (!cfg) throw new Error(`unknown visual tier: ${tier}`);
  return cfg.bloomStrength;
}

/**
 * 纯 pass 组装（透传第 21 章组件，泛光强度按档位注入）：
 * 返回 { passes, names }，链序断言与泛光档位断言都可在无渲染环境驱动。
 */
export function buildPanelPasses(scene, camera, tier) {
  return buildPasses(scene, camera, { bloomStrength: bloomStrengthFor(tier) });
}

/**
 * 挂载页接入入口（渲染时由装配侧调用，headless 自测不触）：
 * scene / camera / renderer 原样交给第 21 章组件组装，零第四级、零改序。
 */
export function createPanelPostfx(scene, camera, renderer, tier) {
  return createComposerChain(scene, camera, renderer, {
    bloomStrength: bloomStrengthFor(tier),
  });
}

/**
 * 档位切换面：就地改写泛光级强度（同一链、同一 pass，只动参数面）。
 * 返回写入后的强度值，供装配侧核对。
 */
export function setBloomTier(chain, tier) {
  const strength = bloomStrengthFor(tier);
  chain.bloomPass.strength = strength;
  return strength;
}
