/**
 * 交互联动模块（interaction）——告警触发视角聚焦的接线层。
 *
 * 复用纪律：取景算法唯一实现位 = 第 7 章 camera-rig 组件（frameObject），
 * 算法本体零改动零重写；本模块只写触发逻辑——
 * 告警事件 → 定位目标工位 → 以目标工位的包围盒调用组件，一次调用完成取景。
 * 视角聚焦的时机裁定：action = highlight_focus（契约 critical 档）触发；
 * highlight 档只挂高亮不动镜头，避免多工位同时告警时镜头来回抢。
 *
 * 状态取值消费 src/ingestion/schema.js 的 STATUS_MAP 换算面，
 * 不得在此另立状态判断口径（状态映射契约硬约束）。
 */
import { resolveStatus, STATUS_MAP } from '../ingestion/schema.js';

/** 聚焦事件名（装配侧监听此事件驱动相机，镜头本体由 camera-rig 组件算出） */
export const FOCUS_EVENT = 'twin-panel:focus';

export interface StationFocusPayload {
  /** 目标工位标识（场景侧按 id 找到工位分组对象） */
  stationId: string;
  /** 触发来源状态（契约 critical 档） */
  state: string;
}

/**
 * 触发裁定：输入一份全场状态快照（mock-stream.stateAt 的返回形态），
 * 返回需要视角聚焦的工位列表。纯函数，可在 Node 自测里直接驱动。
 * 聚焦去重：同一快照内多个工位同落 critical 时，按快照序取头一台，
 * 镜头一次只认一个目标（连续触发由装配侧按事件队列依次消化）。
 */
export function pickFocusTargets(
  snapshot: Array<{ id: string; state: string }>,
): StationFocusPayload[] {
  const targets: StationFocusPayload[] = [];
  for (const row of snapshot) {
    const resolved = resolveStatus(row.state);
    if (resolved === null) continue; // 枚举外状态：契约违例，交由上游守门，不在此静默处置
    if (resolved.action === STATUS_MAP.critical.action) {
      targets.push({ stationId: row.id, state: row.state });
    }
  }
  return targets.slice(0, 1);
}

/**
 * 取景调用（触发层唯一组件调用面）：
 * 对目标工位分组调用第 7 章 camera-rig 组件（CameraRig.frameObject），
 * 相机位置与目标点由组件算出，一次调用完成取景。
 * 本函数只承载「何时调用、对谁调用」，算法零触（组件文件零改动）。
 */
export function requestFocus(
  rig: { frameObject(target: object): void },
  payload: StationFocusPayload,
  stationGroup: object,
): StationFocusPayload {
  rig.frameObject(stationGroup);
  return payload;
}
