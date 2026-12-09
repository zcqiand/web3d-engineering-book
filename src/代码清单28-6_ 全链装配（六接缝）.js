/**
 * twin-panel 全链装配 —— 一条链从模拟数据流走到资源退出。
 *
 * 链序（每一接缝都消费 src/ingestion/schema.js 的三元契约：
 * 状态枚举 → 视觉档位 → 动作，全链不得另立数据结构）：
 *   模拟流（mock-stream.stateAt 快照）
 *   → 契约换算（resolveStatus：状态 → 档位 → 动作）
 *   → 分级着色（applyStateTiers：none 卸载还原 / highlight|highlight_focus
 *     挂载或就地改写 uniform 配置面）
 *   → 告警高亮（grading 模块：第 21 章 shader-fx 组件原样挂载，GLSL 零新增）
 *   → 触发取景（interaction 模块：critical 档即 highlight_focus 动作触发，
 *     第 7 章 camera-rig 组件一次调用完成取景）
 *   → dispose 退出（释放登记面全场卸载，显存随卸载归还；泛光链同链销毁）
 *
 * 拆两面：createPanelChain 为纯状态面装配（零渲染依赖，Node 自测与无头
 * 运行直接驱动）；startPanel 为挂载页装配（WebGL 面板：灯光、后处理链、
 * 逐帧泵、窗口缩放），只在此接线泛光档位切换（postfx.setBloomTier）。
 */
import * as THREE from 'three';
import { createStationStream } from './ingestion/mock-stream.js';
import { resolveStatus } from './ingestion/schema.js';
import { buildPanelScene, applyStateTiers, STATION_COUNT } from './scene/panel-scene.ts';
import { createPanelPostfx, setBloomTier } from './grading/postfx.js';
import { createFocusDirector, FOCUS_THROTTLE_MS } from './interaction/focus.js';
import { CameraRig } from '../../../ch07/camera-rig/src/camera-rig.ts';
// …（余略
export function createPanelChain(options = {}) {
  const stream = options.stream ?? createStationStream();
  // 接缝一（数据接入 → 状态映射）：快照每条记录 { id, slot, state }，
  // state 取值出自契约状态枚举（STATION_STATES），换算只走 resolveStatus
  const bundle = buildPanelScene(options.stationCount ?? stream.stationCount);
  // 接缝二（交互联动 → 第 7 章组件）：相机组件原样接入，取景算法零改动
  const rig = new CameraRig(options.domElement ?? null, {
    fov: 60,
    near: 0.1,
    far: 100,
    aspect: options.aspect ?? 16 / 9,
  });
  // 初始机位：全场俯瞰斜上方，取景调用沿当前视线方向后退（组件约定）
  rig.perspective.position.set(0, 9, 11);
  rig.perspective.lookAt(0, 0.8, 0);
  rig.controls.target.set(0, 0.8, 0);
  rig.update();

  // 接缝三（交互联动）：目标解析消费契约动作面（highlight_focus 触发），
  // 组件调用与节流在 director 内；聚焦事件供挂载页 HUD 与运行留痕
  const director = createFocusDirector({
    rig,
    stations: bundle.stations,
    throttleMs: options.focusThrottleMs ?? FOCUS_THROTTLE_MS,
  });
// …（余略
    step(timeSeconds, nowMs) {
      if (disposed) return { applied: null, focus: { focused: null, reason: 'disposed' } };
      const snapshot = stream.stateAt(timeSeconds);
      // 接缝四（状态映射 → 视觉分级）：none 卸载还原、告警档挂载/就地改写
      const applied = applyStateTiers(bundle, snapshot);
      lastApplied = applied;
      // 接缝五（视觉分级 → 泛光档位）：全场泛光强度按在场告警档的顶档取值
      // （档位取值消费契约 VISUAL_TIERS，换算只走 resolveStatus）
      let topTier = 'calm';
      for (const row of snapshot) {
        const resolved = resolveStatus(row.state);
        if (resolved === null) continue;
        if (resolved.tier === 'alarm' || (resolved.tier === 'alert' && topTier === 'calm')) {
          topTier = resolved.tier;
        }
      }
      if (topTier !== lastTier) {
        lastTier = topTier;
        if (options.onBloomTier) options.onBloomTier(topTier);
      }
      // 接缝六（视觉分级 → 交互联动）：critical 档动作触发组件取景
      const focus = director.tick(snapshot, nowMs);
      return { snapshot, applied, focus, tier: topTier };
// …（余略
    /** dispose 退出：聚焦停听、全场高亮卸载还原（显存归还）；后处理链由挂载页随渲染面销毁 */
    dispose() {
      disposed = true;
      director.dispose();
      bundle.ledger.releaseAll();
    },
// …（余略