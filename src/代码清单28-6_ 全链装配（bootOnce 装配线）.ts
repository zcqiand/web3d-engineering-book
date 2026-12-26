// 总装线——twinClient 数据面 → sceneBuilder+colorMap 视觉地基
// → CameraRig 推镜 → fx+composer 后处理 → twinGuard 轮询双守卫 → twinPanel 2D 面。
// 装配顺序（ch21 正典）：全仓唯一 new THREE.WebGLRenderer（内联本线）→ composer →
// 装配后立刻 assertChainOrder() → 渲染循环 composer.render()。
// boot 失败全页错误态可重试（bootOnce 全 catch；重试先 dispose 上一会话不留孤儿轮询/循环）。
// 本文件是浏览器装配面（真 WebGL），不进 jsdom——可测纯逻辑全在 ui/ twinGuard/twinPanel。

import type { ShaderMaterial } from 'three';
import type { StationRig } from './scene/sceneBuilder.js';
import { fetchScenario, fetchState } from './api/twinClient.js';
import { applyTickState } from './scene/colorMap.js';
import { buildStations } from './scene/sceneBuilder.js';
import { CameraRig } from './render/cameraRig.js';
import { createComposer } from './render/composer.js';
import { applyGrade, clearGrade, makeEdgeHighlightMaterial, tickTime } from './render/fx.js';
import { startPolling } from './ui/twinGuard.js';
import { createFpsMeter, createTwinPanel } from './ui/twinPanel.js';

// …（余略：#app 与 data-fn 锚解析、TwinSession 会话面声明

async function startSession(): Promise<TwinSession> {
  // 数据面先行：scenario 拿不到（断链/坏配置）直接抛——bootOnce 全页错误态可重试
  const scenario = await fetchScenario();
  // …（余略：场景宿主尺寸解析、灯光、相机与场景初值、buildStations 建组

  // 全仓唯一 new THREE.WebGLRenderer（rendererFactory 归本装配线内联）
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(width, height);
  sceneHost.appendChild(renderer.domElement);

  const rig = new CameraRig(camera, scenario.camera.padding); // padding 真值从 scenario 读入

  // ch21 同构特效接线：每工位独立边缘高亮材质，sceneBuilder 的 MeshStandardMaterial
  // 整体替换为 shader 材质——uBaseColor 跟随状态基色（ShaderMaterial 无 .color，
  // 原 paint 路径不可再走，setBaseColor 改道 uniform）；warn/alarm 由 applyGrade 点亮
  const materials = new Map<string, ShaderMaterial>();
  const shaderRigs = new Map<string, StationRig>();
  for (const station of rigs.values()) {
    const mat = makeEdgeHighlightMaterial({ baseColor: scenario.stateColors.idle });
    mat.uniforms.uScanSpeed!.value = scenario.fx.scanSpeed;
    station.device.material = mat;
    materials.set(station.id, mat);
    shaderRigs.set(station.id, {
      ...station,
      setBaseColor: (hex: string) => {
        (mat.uniforms.uBaseColor!.value as { set(hex: string): void }).set(hex);
      },
    });
  }

  const composer = createComposer(renderer, scene, camera, scenario.fx);
  composer.composer.setPixelRatio(renderer.getPixelRatio());
  composer.assertChainOrder(); // 装配后立刻链序断言（ch21 正典：错序即崩，不留假绿链）

  // …（余略：focusStation/focusOverview（union 归装配侧）、raycast 点选、resize 同步

  // 轮询双守卫接线 + 告警面：基色刷全线 → 告警工位点亮边缘特效（清警回落 boost=0）
  // → 面板清单/状态行 → 首帧总览一次 → alarm 工位首次出现自动推镜
  // （已聚焦集合防重复——幂等纪律；会话期不除名：清警复警不二次打扰取景）
  const autoFocused = new Set<string>();
  const litStations = new Set<string>();
  let overviewOnce = false;
  panel.setStatus('连接中…');
  const polling = startPolling(
    () => fetchState(),
    (tick) => {
      const alerted = applyTickState(shaderRigs, tick, scenario);
      const alertedIds = new Set(alerted.map((a) => a.id));
      for (const alert of alerted) {
        const mat = materials.get(alert.id);
        if (mat !== undefined) {
          applyGrade(mat, alert.state, scenario.fx, scenario.stateColors);
          litStations.add(alert.id);
        }
      }
      for (const id of [...litStations]) {
        if (!alertedIds.has(id)) {
          const mat = materials.get(id);
          if (mat !== undefined) {
            // 清警须全回落（clearGrade）：scan 项 `uEdgeColor*scan*SCAN_TINT` 不受 boost
            // 门控，只清 boost 会残留警色扫描带——面板已清、3D 还在闪=两面说谎
            clearGrade(mat, scenario.fx, scenario.stateColors);
          }
          litStations.delete(id);
        }
      }
      panel.setAlerts(alerted, (id) => nameById.get(id) ?? id);
      panel.setStatus(`tick ${tick.tick} · 轮询中`);
      if (!overviewOnce) {
        overviewOnce = true;
        focusOverview(); // 首帧总览定场，此后告警/点击各自推镜
      }
      for (const alert of alerted) {
        if (alert.state === 'alarm' && !autoFocused.has(alert.id)) {
          autoFocused.add(alert.id);
          focusStation(alert.id);
        }
      }
    },
    scenario.sim.tickMs,
    (err) => panel.setStatus(`轮询异常：${err instanceof Error ? err.message : String(err)}`, true),
  );

  // 渲染循环：CameraRig 阻尼推镜 + 扫描时钟 + FPS 计 + composer.render()
  const fpsMeter = createFpsMeter();
  let rafId = 0;
  let lastMs = performance.now();
  const loop = (nowMs: number): void => {
    const dt = Math.min((nowMs - lastMs) / 1000, 0.1); // dt 钳制：后台切回大 dt 不跳位
    lastMs = nowMs;
    rig.update(dt);
    for (const mat of materials.values()) {
      tickTime(mat, dt);
    }
    panel.setFps(fpsMeter.frame(nowMs));
    composer.composer.render();
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  return {
    focusStation,
    focusOverview,
    dispose(): void {
      polling.stop();
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onScenePointer);
      composer.dispose();
      scene.traverse((obj) => {
        const mesh = obj as { geometry?: { dispose(): void } };
        mesh.geometry?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

// …（余略：showBootError 与 bootOnce——全 catch 落全页错误态，重试按钮重跑整条装配线