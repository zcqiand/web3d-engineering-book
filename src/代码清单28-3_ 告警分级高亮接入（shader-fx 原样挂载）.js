/**
 * 告警高亮接线（grading 模块）——特效组件的原样挂载面。
 *
 * 复用凭据：特效本体 = 第 21 章 shader-fx 组件（attachScanFx，路径
 * ../../../../ch21/shader-fx/web/src/scan-fx.ts）原样挂载，组件文件零改动；
 * 本文件零着色器源码，GLSL 源码零新增（R2 硬门，selftest 有机检断言）。
 *
 * 分级纪律：告警分级差异只落在 uniform 配置面——uBaseColor / uEdgeColor /
 * uScanColor 三色按档位取值（取值表见 tier-uniforms.ts，三组色值为本工程
 * 自定配置，档位值为本工程产物，非 ch21 权威），挂载时写入一次，
 * 档位变化时对同一句柄就地改写（不重挂、不重建材质）。
 *
 * 卸载纪律：一律走组件自带 dispose（幂等；原材质逐个还原、
 * 显存随卸载归还），释放登记面见 dispose.js。
 */
import { attachScanFx } from '../../../../ch21/shader-fx/web/src/scan-fx.ts';
// …（余略：特效本体着色器源码见第 21 章清单，本章 GLSL 源码零新增
import { TIER_UNIFORMS } from './tier-uniforms.ts';

/**
 * 挂载告警高亮：对目标工位分组原样调用第 21 章组件，
 * 按 tier 档位写入三色 uniform；返回组件句柄（含 update / setProgress /
 * dispose 面，组件机制零改写）。同一目标重复挂载由组件登记表去重，
 * 返回既有句柄。
 */
export function mountHighlight(target, tier) {
  const cfg = TIER_UNIFORMS[tier];
  if (!cfg) throw new Error(`unknown visual tier: ${tier}`);
  const handle = attachScanFx(target, {
    baseColor: cfg.uBaseColor,
    edgeColor: cfg.uEdgeColor,
    scanColor: cfg.uScanColor,
    autoAdvance: true, // 扫描带按组件缺省速率循环推进（告警 pulse 驱动面，组件机制不重讲）
  });
  return handle;
}

/**
 * 分级生效面：对已挂载句柄就地改写三色 uniform（档位 → 配置面取值）。
 * 返回句柄本身，便于装配侧链式登记。档位未变化时写入结果相同（幂等）。
 */
export function applyTier(handle, tier) {
  const cfg = TIER_UNIFORMS[tier];
  if (!cfg) throw new Error(`unknown visual tier: ${tier}`);
  handle.uniforms.uBaseColor.value.setHex(cfg.uBaseColor);
  handle.uniforms.uEdgeColor.value.setHex(cfg.uEdgeColor);
  handle.uniforms.uScanColor.value.setHex(cfg.uScanColor);
  return handle;
}

/**
 * 卸载告警高亮：调用组件自带 dispose——原材质逐个还原、
 * 显存随卸载归还；幂等，重复调用为空操作（组件卸载还原面，机制零重讲）。
 */
export function unmountHighlight(handle) {
  handle.dispose();
  return handle.target;
}