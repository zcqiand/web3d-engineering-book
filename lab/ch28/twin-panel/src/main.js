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

/**
 * 纯状态面全链装配（零渲染依赖）。
 * @param {object} [options]
 * @param {object} [options.stream] 状态流句柄（缺省自建模拟流；注入面供自测换数据源）
 * @param {number} [options.stationCount] 工位数（缺省与流一致）
 * @param {object} [options.domElement] 相机交互件（挂载页传容器；Node 侧传桩对象）
 * @param {number} [options.aspect=16/9] 视口宽高比（取景按此反算）
 * @param {(tier: string) => void} [options.onBloomTier] 泛光档位出口
 *     （挂载页接 postfx.setBloomTier；自测注入记录面断言档位联动）
 * @param {number} [options.focusThrottleMs] 取景节流窗（透传 director）
 */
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

  let lastTier = null;
  let lastApplied = null;
  let disposed = false;

  return {
    stream,
    bundle,
    rig,
    director,
    /**
     * 推进一拍：按时间取全场快照 → 契约换算分级着色 → 告警触发取景。
     * timeSeconds 显式入参（同入参同结果，确定性口径与 mock-stream 一致）；
     * nowMs 为节流刻度（挂载页传 performance.now()，自测传显式值）。
     */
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
    },
    /** 上一拍的分级着色账（挂载页 HUD 与验收留痕取数面） */
    get lastApplied() {
      return lastApplied;
    },
    get lastTier() {
      return lastTier;
    },
    /** dispose 退出：聚焦停听、全场高亮卸载还原（显存归还）；后处理链由挂载页随渲染面销毁 */
    dispose() {
      disposed = true;
      director.dispose();
      bundle.ledger.releaseAll();
    },
    get disposed() {
      return disposed;
    },
  };
}

/**
 * 挂载页装配（WebGL 面板）：灯光、后处理链（三级原样）、逐帧泵、缩放。
 * 与 createPanelChain 的分界：状态面归链控制器，渲染面归本函数；
 * 泛光档位切换只在此接线（postfx.setBloomTier），scene 不触链。
 */
export function startPanel(mount) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101623);

  const chain = createPanelChain({
    domElement: mount,
    aspect: window.innerWidth / window.innerHeight,
    onBloomTier: (tier) => setBloomTier(postfx, tier),
  });
  scene.add(chain.bundle.root);
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
  keyLight.position.set(3, 5, 2);
  scene.add(keyLight);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  mount.appendChild(renderer.domElement);

  const postfx = createPanelPostfx(scene, chain.rig.activeCamera, renderer, 'calm');

  // HUD 与运行留痕面：聚焦事件上屏；window.__ch28State 供验收核验取数
  // （动作面只读：快照账、档位、聚焦 payload、相机目标点）
  const statusEl = document.getElementById('status');
  const focusEl = document.getElementById('focus-note');
  const state = {
    applied: null,
    tier: null,
    focus: null,
    focusTarget: null,
    bloomStrength: postfx.bloomPass.strength,
    focusCamera: null, // 聚焦瞬间的镜头留痕：{ target:[x,y,z], position:[x,y,z], distance }
  };
  window.__ch28State = state;
  chain.director.onFocus((e) => {
    const target = chain.rig.controls.target;
    state.focusCamera = {
      target: target.toArray().map((v) => Number(v.toFixed(4))),
      position: chain.rig.perspective.position.toArray().map((v) => Number(v.toFixed(4))),
      distance: Number(chain.rig.perspective.position.distanceTo(target).toFixed(4)),
    };
    if (focusEl) focusEl.textContent = `视角聚焦 -> ${e.stationId}（${e.state} 档触发）`;
  });

  const t0 = performance.now();
  renderer.setAnimationLoop(() => {
    const beat = chain.step((performance.now() - t0) / 1000, performance.now());
    state.applied = beat.applied;
    state.tier = beat.tier;
    state.focus = beat.focus;
    state.focusTarget = beat.focus.focused
      ? chain.bundle.stations.get(beat.focus.focused.stationId)
      : null;
    state.bloomStrength = postfx.bloomPass.strength;
    if (statusEl) {
      statusEl.textContent = `mounted=${beat.applied.mounted} released=${beat.applied.released}`
        + `  tier=${beat.tier}`;
    }
    chain.rig.update();
    postfx.render();
  });

  const onResize = () => {
    chain.rig.handleResize(window.innerWidth / window.innerHeight);
    renderer.setSize(window.innerWidth, window.innerHeight);
    postfx.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  return {
    chain,
    postfx,
    /** 挂载页卸载：链 dispose（聚焦停听+全场卸载还原）+ 后处理链销毁 + 停泵 */
    dispose() {
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', onResize);
      chain.dispose();
      postfx.dispose();
      renderer.dispose();
      return { disposed: chain.disposed, ledgerSize: chain.bundle.ledger.size };
    },
  };
}

// 挂载页自启动：web/index.html 提供 #app 容器即起（Node 侧无 document，零副作用）
if (typeof document !== 'undefined' && document.getElementById('app')) {
  window.__ch28Dispose = startPanel(document.getElementById('app')).dispose;
}

export { STATION_COUNT };
