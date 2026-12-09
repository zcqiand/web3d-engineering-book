/**
 * 状态映射契约 —— twin-panel 全工程唯一的数据结构口径。
 *
 * 三元结构：状态枚举（工位状态）→ 视觉档位（面板呈现档）→ 动作（联动行为）。
 * 后续模块（视觉分级 / 交互联动 / 场景装配）一律消费此契约，
 * 不得另立数据结构：任何模块需要「工位状态」时，取值必须出自
 * STATION_STATES，档位取值必须出自 VISUAL_TIERS，动作取值必须出自
 * ACTIONS，状态到档位与动作的换算只走 STATUS_MAP / resolveStatus。
 *
 * 本文件为纯数据契约：零依赖、零渲染、可在 Node 里直接被自测驱动。
 */

/** 工位状态枚举（封闭集合，自测守门：出现枚举外状态即违契约） */
export const STATION_STATES = ['normal', 'warning', 'critical'];

/** 视觉档位枚举（面板呈现档：日常 / 告警 / 严重告警） */
export const VISUAL_TIERS = ['calm', 'alert', 'alarm'];

/** 动作枚举（联动行为：无 / 告警高亮挂载 / 高亮加视角聚焦） */
export const ACTIONS = ['none', 'highlight', 'highlight_focus'];

/**
 * 状态 → 视觉档位 → 动作 的唯一换算表。
 * 三行三元结构一一对应，档位与动作在全表内不重复，
 * 保证「一个状态只有一种呈现、一种联动」。
 */
export const STATUS_MAP = {
  normal: { tier: 'calm', action: 'none' },
  warning: { tier: 'alert', action: 'highlight' },
  critical: { tier: 'alarm', action: 'highlight_focus' },
};

/**
 * 契约消费入口：传入任意状态字符串，返回三元换算结果；
 * 枚举外取值返回 null（消费方必须把 null 视为契约违例，不得静默降级）。
 */
export function resolveStatus(state) {
  if (typeof state !== 'string' || !STATUS_MAP[state]) return null;
  return { state, ...STATUS_MAP[state] };
}
