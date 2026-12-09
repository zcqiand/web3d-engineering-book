/**
 * 交互联动模块的触发层（interaction）——告警事件到取景调用的接线。
 *
 * 复用纪律：取景算法唯一实现位 = 第 7 章 camera-rig 组件（frameObject），
 * 算法本体零改动零复制；本文件只写触发层三件事：
 *   1. 事件监听——挂载页的状态泵每拍发布一份全场快照，director 监听消化；
 *   2. 目标解析——目标裁定消费 focus-trigger.ts 的 pickFocusTargets
 *      （其状态换算面 = src/ingestion/schema.js 契约，此处不得另立口径）；
 *   3. 组件调用与节流——对目标工位分组调用 rig.frameObject，一次调用完成
 *      取景；节流保证镜头一次只认一个目标，连续告警按拍依次消化不抢镜。
 *
 * 「自动聚焦」词面只出现在告警触发语境（本文件全部调用面均为告警触发，
 * 通用称谓一律「视角聚焦/取景」）。
 */
import { FOCUS_EVENT, pickFocusTargets, requestFocus } from './focus-trigger.ts';
// …（余略：取景算法本体在第 7 章 camera-rig 组件内，见第 7 章组件

/** 缺省节流窗（毫秒）：两次取景调用的间隔下限，窗内触发合并到下一拍 */
export const FOCUS_THROTTLE_MS = 1200;

/**
 * 创建视角聚焦 director（触发层唯一实例面）。
 * @param {object} deps
 * @param {{frameObject(target: object): void}} deps.rig
 *     第 7 章 camera-rig 实例（算法本体在组件内，此处只持调用面）
 * @param {Map<string, object>} deps.stations 工位分组表（key 与快照 id 同名对位）
 * @param {number} [deps.throttleMs=FOCUS_THROTTLE_MS] 两次取景调用的间隔下限
 * @returns director：onFocus 事件监听 / tick 手动驱动（自测与无头运行用）/ dispose 退出
 */
export function createFocusDirector({ rig, stations, throttleMs = FOCUS_THROTTLE_MS }) {
  let lastFocusAt = -Infinity;
  const listeners = new Set();
  let disposed = false;

  function emit(payload) {
    for (const fn of listeners) fn({ type: FOCUS_EVENT, ...payload });
  }

  return {
    /** 事件监听面：注册聚焦事件回调，返回退订函数（挂载页 HUD/留痕用） */
    onFocus(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /**
     * 消化一份全场状态快照（mock-stream.stateAt 的返回形态）：
     * 目标解析 → 节流裁定 → 对目标工位分组调用组件取景 → 派发聚焦事件。
     * nowMs 由调用方给（挂载页传 performance.now()，自测传显式刻度，保确定性）。
     * @returns {{focused: object|null, throttled: boolean, reason: string}}
     */
    tick(snapshot, nowMs) {
      if (disposed) return { focused: null, throttled: false, reason: 'disposed' };
      const targets = pickFocusTargets(snapshot);
      if (targets.length === 0) return { focused: null, throttled: false, reason: 'no-critical' };
      if (nowMs - lastFocusAt < throttleMs) {
        return { focused: null, throttled: true, reason: 'throttled' };
      }
      const payload = targets[0];
      const station = stations.get(payload.stationId);
      if (!station) return { focused: null, throttled: false, reason: 'station-missing' };
      // 组件调用：相机位置与目标点由第 7 章组件算出，一次调用完成取景（触发层零算法）
      requestFocus(rig, payload, station);
      lastFocusAt = nowMs;
      emit(payload);
      return { focused: payload, throttled: false, reason: 'focused' };
    },
    /** dispose 退出：停监听、封触发；再 tick 为空操作（装配页卸载时调用） */
    dispose() {
      disposed = true;
      listeners.clear();
    },
    get disposed() {
      return disposed;
    },
  };
}