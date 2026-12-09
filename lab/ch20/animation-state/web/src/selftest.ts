/**
 * 合成剪辑自测——不依赖浏览器与 WebGL，直接在 Node 下运行：
 *   npm run selftest   （即 node src/selftest.ts，输出原样落 selftest-result.txt）
 * 断言口径（派单卡第 3 条）：注册两态 → 初始态播放 → switchTo 切换 →
 * 过渡混合期间两 clip 权重交叉 → 切换后单态播放。
 */
import * as THREE from 'three';
import { AnimationStateMachine } from './state-machine.ts';
import { makeIdleClip, makeWalkClip, makeActorRoot } from './clips.ts';

// 自测只跑在 Node 下（tsconfig 的 lib 不含 node 类型），此声明仅补 process.exitCode 一处
declare const process: { exitCode: number };

let passed = 0;
let failed = 0;

function check(label: string, condition: boolean, detail: string): void {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${label}  (${detail})`);
  } else {
    failed += 1;
    console.log(`FAIL  ${label}  (${detail})`);
  }
}

function near(a: number, b: number, eps: number): boolean {
  return Math.abs(a - b) <= eps;
}

function main(): void {
  const root = makeActorRoot();
  const machine = new AnimationStateMachine(root, { defaultTransition: 0.5 });

  // ---- 断言 1：状态注册 ----
  machine.register('idle', makeIdleClip()).register('walk', makeWalkClip());
  check('A1 状态注册', machine.stateNames.length === 2 && machine.has('idle') && machine.has('walk'),
    `states=${machine.stateNames.join(',')}`);
  check('A1b 初始无当前态', machine.current === null, `current=${machine.current}`);

  // ---- 断言 2：初始态播放（idle 硬切进入，权重 1） ----
  machine.switchTo('idle', 0);
  machine.update(1 / 60);
  check('A2 初始态播放', machine.current === 'idle' && near(machine.getWeight('idle'), 1, 1e-6),
    `current=${machine.current} w_idle=${machine.getWeight('idle').toFixed(3)}`);

  // ---- 断言 3：switchTo 触发过渡混合（0.5s） ----
  machine.switchTo('walk', 0.5);
  check('A3 switchTo 进入过渡态', machine.current === 'walk' && machine.isTransitioning,
    `current=${machine.current} transitioning=${machine.isTransitioning}`);

  // ---- 断言 4：过渡中段两 clip 权重交叉 ----
  // 前进 0.25s（半个过渡），期望 idle≈0.5、walk≈0.5 且反向交叉成立
  machine.update(0.25);
  const midIdle = machine.getWeight('idle');
  const midWalk = machine.getWeight('walk');
  check('A4 过渡中权重交叉',
    near(midIdle, 0.5, 0.05) && near(midWalk, 0.5, 0.05) && midWalk > midIdle - 1e-9,
    `w_idle=${midIdle.toFixed(3)} w_walk=${midWalk.toFixed(3)}`);

  // ---- 断言 5：过渡结束后单态播放（walk 独占） ----
  machine.update(0.35); // 累计 0.60s > 0.5s 过渡到期
  const endIdle = machine.getWeight('idle');
  const endWalk = machine.getWeight('walk');
  check('A5 切换后单态播放',
    !machine.isTransitioning && machine.current === 'walk'
    && near(endIdle, 0, 1e-6) && near(endWalk, 1, 1e-6),
    `transitioning=${machine.isTransitioning} w_idle=${endIdle} w_walk=${endWalk}`);
  const t = machine.transition;
  check('A5b 过渡记录清空', t === null, `transition=${JSON.stringify(t)}`);

  // ---- 断言 6：切回也走混合（walk→idle），且节点位姿随当前态变化 ----
  // 位姿驱动验证用独立机器在无循环接缝的窗口内做：合成 walk 轨道首尾关键帧值
  // 不同（0→0.4），LoopRepeat 跨接缝会从末帧回插到首帧，位置回卷属剪辑口径而非组件缺陷
  const poseRoot = makeActorRoot();
  const poseMachine = new AnimationStateMachine(poseRoot, { defaultTransition: 0.5 });
  poseMachine.register('walk', makeWalkClip());
  poseMachine.switchTo('walk', 0);
  const posBefore = (poseRoot.getObjectByName('actor') as THREE.Object3D).position.z;
  poseMachine.update(0.25); // 0.25s < 循环周期 1s，不跨接缝
  const posAfter = (poseRoot.getObjectByName('actor') as THREE.Object3D).position.z;
  check('A6 当前态驱动位姿', posAfter > posBefore, `z: ${posBefore.toFixed(3)} -> ${posAfter.toFixed(3)}`);
  machine.switchTo('idle'); // 用默认过渡时长 0.5s
  check('A6b 默认过渡时长生效', machine.isTransitioning
    && near(machine.transition!.progress, 0, 1e-6),
    `progress=${machine.transition!.progress.toFixed(3)}`);
  machine.update(0.6);
  check('A6c 切回 idle 单态', machine.current === 'idle' && near(machine.getWeight('idle'), 1, 1e-6),
    `w_idle=${machine.getWeight('idle')}`);

  // ---- 断言 7：幂等与防御 ----
  machine.switchTo('idle'); // 重复切当前态
  check('A7 幂等切换', machine.current === 'idle' && !machine.isTransitioning, 'no-op');
  let threw = false;
  try { machine.switchTo('jump'); } catch { threw = true; }
  check('A7b 未注册态抛错', threw, 'throwOnUnknownState=true');

  // ---- 汇总 ----
  console.log('----------------------------------------');
  console.log(`TOTAL ${passed + failed}  PASS ${passed}  FAIL ${failed}`);
  if (failed > 0) process.exitCode = 1;
}

main();
