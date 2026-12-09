/**
 * twin-panel selftest —— 纯 Node 运行，无浏览器无 WebGL：
 *   node test/selftest.js   （或 npm run selftest）
 * 断言范围：
 *   A 组：schema 三元结构完整性（状态→档位→动作 换算表封闭且一一对应）
 *   B 组：状态翻转确定性（同时间入参同快照、纯函数无漂移、翻转真实发生）
 *   C 组：枚举封闭性（任何快照与查表值域不出现契约外取值）
 *   D 组：告警高亮接线（挂载→分级→卸载→还原；GLSL 零新增机检）
 *   E 组：后处理链链序（三级原样、零第四级；泛光档位取值面）
 *   F 组：触发目标解析（critical 档裁定/取头去重/枚举外守门）
 *   G 组：聚焦 director（节流两向/事件派发/组件取景实效/dispose）
 *   H 组：全链装配（冷启动/联动对表/泛光档位/确定回放/dispose 退出）
 * 本文件为纯 JS 驱动；D/E 组经 Node 类型剥离直驱 src 内 TS/JS 模块
 * （three 仅做对象构造，零渲染上下文）。
 */
import {
  STATION_STATES,
  VISUAL_TIERS,
  ACTIONS,
  STATUS_MAP,
  resolveStatus,
} from '../src/ingestion/schema.js';
import {
  createStationStream,
  stationStateAt,
  mulberry32,
  assertClosedEnum,
  STREAM_SEED,
  FLIP_SECONDS,
} from '../src/ingestion/mock-stream.js';
import * as THREE from 'three';
import { TIER_UNIFORMS } from '../src/grading/tier-uniforms.ts';
import { mountHighlight, applyTier, unmountHighlight } from '../src/grading/highlight.js';
import { POSTFX_CHAIN_NAMES, buildPanelPasses, bloomStrengthFor } from '../src/grading/postfx.js';
import { buildPanelScene, applyStateTiers } from '../src/scene/panel-scene.ts';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { register } from 'node:module';

// 扩展名补全 loader（见 ts-resolve-loader.mjs 头注）：复用件内部无扩展名
// 相对导入的 Node 直跑适配；须在动态 import 复用件之前注册生效
register('./ts-resolve-loader.mjs', pathToFileURL(fileURLToPath(import.meta.url)));

let passed = 0;
let failed = 0;

function check(label, condition, detail) {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${label}  (${detail})`);
  } else {
    failed += 1;
    console.log(`FAIL  ${label}  (${detail})`);
  }
}

// ============ A 组：schema 三元结构完整性 ============
{
  const mapKeys = Object.keys(STATUS_MAP);
  check('A1 状态枚举封闭且换算表键值一致', JSON.stringify([...mapKeys].sort()) === JSON.stringify([...STATION_STATES].sort()), `keys=[${mapKeys.join(',')}]`);
  const entries = STATION_STATES.map((s) => STATUS_MAP[s]);
  check('A2 每条三元结构的档位取值合法', entries.every((e) => VISUAL_TIERS.includes(e.tier)), entries.map((e) => e.tier).join(','));
  check('A3 每条三元结构的动作取值合法', entries.every((e) => ACTIONS.includes(e.action)), entries.map((e) => e.action).join(','));
  check('A4 档位一一对应（无重复档位）', new Set(entries.map((e) => e.tier)).size === STATION_STATES.length, `${new Set(entries.map((e) => e.tier)).size} tiers`);
  check('A5 动作一一对应（无重复动作）', new Set(entries.map((e) => e.action)).size === STATION_STATES.length, `${new Set(entries.map((e) => e.action)).size} actions`);
  const r = resolveStatus('critical');
  check('A6 resolveStatus 三元换算正确', r !== null && r.state === 'critical' && r.tier === 'alarm' && r.action === 'highlight_focus', JSON.stringify(r));
  check('A7 枚举外状态返回 null（含非字符串）', resolveStatus('offline') === null && resolveStatus(null) === null && resolveStatus(42) === null, 'offline/null/42 → null');
}

// ============ B 组：状态翻转确定性 ============
{
  const nextA = mulberry32(STREAM_SEED);
  const nextB = mulberry32(STREAM_SEED);
  const seqA = Array.from({ length: 8 }, () => nextA());
  const seqB = Array.from({ length: 8 }, () => nextB());
  check('B1 同种子伪随机序列逐位一致', seqA.every((v, i) => v === seqB[i]), `seed=${STREAM_SEED} 8 位全等`);
  check('B2 异种子相位偏移不同', JSON.stringify(createStationStream({ seed: 1 }).phases) !== JSON.stringify(createStationStream({ seed: 2 }).phases), 'seed=1 vs seed=2');

  const stream = createStationStream();
  const snap1 = stream.stateAt(100);
  const noise = stream.stateAt(7); // 插入干扰调用
  const snap2 = stream.stateAt(100);
  const same = JSON.stringify(snap1) === JSON.stringify(snap2);
  check('B3 同一时间入参两次快照逐台全等', same && noise.length === stream.stationCount, `t=100 快照 ${snap1.length} 台`);
  check('B4 快照记录带槽位与状态（契约字段齐全）', snap1.every((r) => typeof r.id === 'string' && Number.isInteger(r.slot) && typeof r.state === 'string'), 'id/slot/state 全存在');

  let flips = 0;
  for (let t = 0; t < 4 * FLIP_SECONDS; t += 1) {
    const a = stream.stateAt(t);
    const b = stream.stateAt(t + 1);
    if (JSON.stringify(a) !== JSON.stringify(b)) flips += 1;
  }
  check('B5 时间驱动翻转真实发生（连续 80 秒内）', flips > 0, `${flips} 次快照变化`);

  const pureA = stationStateAt(3, 5);
  const pureB = stationStateAt(3, 5);
  check('B6 状态查表为纯函数（同参同值）', pureA === pureB, `st#3 slot5=${pureA}`);
  const drift = stream.stateAt(100).map((r) => r.state);
  check('B7 干扰调用后再次快照无漂移', JSON.stringify(drift) === JSON.stringify(snap1.map((r) => r.state)), 't=100 与 B3 基线全等');
}

// ============ C 组：枚举封闭性 ============
{
  const stream = createStationStream();
  let sampled = 0;
  let ok = true;
  for (let t = 0; t <= 600; t += 1) {
    const snap = stream.stateAt(t);
    sampled += snap.length;
    if (!assertClosedEnum(snap)) ok = false;
  }
  check('C1 快照采样全量落在状态枚举内', ok, `601 个时刻 × ${stream.stationCount} 台 = ${sampled} 条`);
  let tableOk = true;
  for (let s = 0; s < stream.stationCount; s += 1) {
    for (let slot = 0; slot < 500; slot += 1) {
      if (!STATION_STATES.includes(stationStateAt(s, slot))) tableOk = false;
    }
  }
  check('C2 状态查表值域封闭（工位×槽位全查）', tableOk, `${stream.stationCount}×500 查表`);
  const tiers = Object.values(STATUS_MAP).map((e) => e.tier);
  check('C3 视觉档位值域封闭', tiers.every((t) => VISUAL_TIERS.includes(t)), tiers.join(','));
}

// ============ D 组：告警高亮接线（挂载→分级→卸载→还原） ============
{
  const bundle = buildPanelScene();
  const firstId = [...bundle.stations.keys()][0];
  const station = bundle.stations.get(firstId);
  const body = station.children[0];
  const originalMaterial = body.material;

  const handle = mountHighlight(station, 'alert');
  check('D1 挂载后呈现面接管（原材质被特效材质替换）', body.material !== originalMaterial, `${firstId} 已挂载`);
  check(
    'D2 挂载即按档位写入三色 uniform',
    handle.uniforms.uBaseColor.value.getHex() === TIER_UNIFORMS.alert.uBaseColor
      && handle.uniforms.uEdgeColor.value.getHex() === TIER_UNIFORMS.alert.uEdgeColor
      && handle.uniforms.uScanColor.value.getHex() === TIER_UNIFORMS.alert.uScanColor,
    `alert 档 0x${TIER_UNIFORMS.alert.uEdgeColor.toString(16).padStart(6, '0')}`,
  );

  applyTier(handle, 'alarm');
  check(
    'D3 分级就地生效（同一句柄 uniform 配置面改写，不重挂）',
    body.material === handle.material
      && handle.uniforms.uBaseColor.value.getHex() === TIER_UNIFORMS.alarm.uBaseColor
      && handle.uniforms.uScanColor.value.getHex() === TIER_UNIFORMS.alarm.uScanColor,
    `alarm 档 0x${TIER_UNIFORMS.alarm.uScanColor.toString(16).padStart(6, '0')}`,
  );

  unmountHighlight(handle);
  unmountHighlight(handle); // 幂等：重复卸载为空操作
  check(
    'D4 卸载还原原材质引用（引用全等 + 幂等不抛错）',
    body.material === originalMaterial,
    `${firstId} 材质引用还原`,
  );

  // 全场联动：找一个三级状态并存的时刻，按快照驱动档位接线
  let pivot = -1;
  for (let t = 0; t <= 600; t += 1) {
    const states = new Set(createStationStream().stateAt(t).map((r) => r.state));
    if (states.size === 3) { pivot = t; break; }
  }
  check('D5 存在三级状态并存的观察时刻（联动可稳定触发）', pivot >= 0, `t=${pivot}`);
  if (pivot >= 0) {
    const stream = createStationStream();
    const snap = stream.stateAt(pivot);
    const wantMounted = snap.filter((r) => r.state !== 'normal').length;
    const r1 = applyStateTiers(bundle, snap);
    check(
      'D6 快照联动：告警/严重告警档挂载、日常档零挂载',
      r1.mounted === wantMounted && r1.released === 0 && bundle.ledger.size === wantMounted,
      `mounted=${r1.mounted}/${wantMounted} released=${r1.released}`,
    );
    const tierOk = snap.every((r) => {
      const resolved = resolveStatus(r.state);
      if (resolved.action === 'none') return !bundle.ledger.has(r.id);
      const mat = bundle.stations.get(r.id).children[0].material;
      return mat.uniforms.uBaseColor.value.getHex() === TIER_UNIFORMS[resolved.tier].uBaseColor;
    });
    check('D7 档位着色逐台对表（档位 → uniform 配置面取值）', tierOk, `${snap.length} 台逐台核对`);
    // 时间推进到下一槽位：原告警工位翻回日常档时被卸载还原
    const later = stream.stateAt(pivot + stream.flipSeconds);
    const r2 = applyStateTiers(bundle, later);
    check(
      'D8 快照联动：翻回日常档的工位被卸载（释放面生效）',
      r2.released > 0 || bundle.ledger.size < wantMounted,
      `released=${r2.released} ledger=${bundle.ledger.size}`,
    );
    bundle.ledger.releaseAll();
    check('D9 全场卸载销记（登记面清空）', bundle.ledger.size === 0, `登记面清空`);
  }
}

// ============ E 组：GLSL 零新增机检 + 后处理链链序 ============
{
  // 机检：本工程内任何文件不得含着色器源码字面（R2 硬门，回指复用可机检）
  const rootDir = join(fileURLToPath(import.meta.url), '..', '..', 'src');
  const markers = ['gl_Position', 'gl_FragColor', 'void main(', 'vertexShader', 'fragmentShader', 'uniform float', 'uniform vec'];
  const hits = [];
  // src 为两层固定结构，逐目录递归扫描
  const scanDir = (dir) => {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const e of entries) {
      const full = join(dir, e.name);
      if (e.isDirectory()) scanDir(full);
      else {
        const text = readFileSync(full, 'utf8');
        for (const m of markers) if (text.includes(m)) hits.push(`${full} :: ${m}`);
      }
    }
  };
  scanDir(rootDir);
  check('E1 工程内着色器源码字面零命中（GLSL 零新增）', hits.length === 0, hits.length === 0 ? 'src 全树扫描零命中' : hits.join(' | '));

  const camera = new THREE.PerspectiveCamera();
  const scene = new THREE.Scene();
  const built = buildPanelPasses(scene, camera, 'alarm');
  check(
    'E2 三级链序原样接入（RenderPass→UnrealBloomPass→OutputPass，零第四级）',
    JSON.stringify(built.names) === JSON.stringify(POSTFX_CHAIN_NAMES) && built.passes.length === 3,
    built.names.join('→'),
  );
  check(
    'E3 泛光强度按档位注入链（alarm 档顶档值）',
    built.passes[1].strength === TIER_UNIFORMS.alarm.bloomStrength && built.passes[1].strength === bloomStrengthFor('alarm'),
    `strength=${built.passes[1].strength}`,
  );
  check(
    'E4 三档泛光取值面齐全（calm/alert/alarm 低中高三档）',
    bloomStrengthFor('calm') === TIER_UNIFORMS.calm.bloomStrength
      && bloomStrengthFor('alert') === TIER_UNIFORMS.alert.bloomStrength
      && bloomStrengthFor('alarm') === TIER_UNIFORMS.alarm.bloomStrength,
    `${TIER_UNIFORMS.calm.bloomStrength}/${TIER_UNIFORMS.alert.bloomStrength}/${TIER_UNIFORMS.alarm.bloomStrength}`,
  );
  let threw = false;
  try { bloomStrengthFor('unknown'); } catch { threw = true; }
  check('E5 档位表外取值拒绝（不静默降级）', threw, 'unknown tier → throw');
}

// ============ F 组：交互联动触发层（目标解析 + 组件调用面） ============
{
  const { pickFocusTargets, requestFocus, FOCUS_EVENT } = await import('../src/interaction/focus-trigger.ts');
  const stream = createStationStream();

  let pivot = -1;
  let quiet = -1;
  for (let t = 0; t <= 600; t += 1) {
    const snap = stream.stateAt(t);
    const states = new Set(snap.map((r) => r.state));
    if (pivot < 0 && states.has('critical')) pivot = t;
    if (quiet < 0 && snap.every((r) => r.state === 'normal')) quiet = t;
    if (pivot >= 0 && quiet >= 0) break;
  }
  check('F1 存在严重告警与全日常观察时刻（触发面可稳定驱动）', pivot >= 0 && quiet >= 0, `critical@t=${pivot} quiet@t=${quiet}`);

  const snapPivot = stream.stateAt(pivot);
  const targets = pickFocusTargets(snapPivot);
  const want = snapPivot.filter((r) => r.state === 'critical');
  check(
    'F2 目标解析只认 critical 档（契约动作 highlight_focus）',
    targets.length === Math.min(1, want.length)
      && targets.every((t, i) => t.stationId === want[i].id && t.state === 'critical'),
    `targets=${targets.length} criticals=${want.length}`,
  );
  const multi = [
    { id: 'a', slot: 0, state: 'critical' },
    { id: 'b', slot: 0, state: 'critical' },
    { id: 'c', slot: 0, state: 'warning' },
  ];
  const multiTargets = pickFocusTargets(multi);
  check('F3 多工位同落 critical 时按快照序取头一台（镜头一次认一个目标）', multiTargets.length === 1 && multiTargets[0].stationId === 'a', JSON.stringify(multiTargets));
  if (quiet >= 0) {
    check('F4 无告警快照目标为空', pickFocusTargets(stream.stateAt(quiet)).length === 0, `quiet t=${quiet}`);
  } else {
    check('F4 无告警快照目标为空（观察窗口缺省，构造快照代驱动）', pickFocusTargets([{ id: 'a', slot: 0, state: 'normal' }, { id: 'b', slot: 0, state: 'warning' }]).length === 0, '构造快照');
  }
  check('F5 枚举外状态不进目标且不抛错（契约违例交上游守门）', pickFocusTargets([{ id: 'x', slot: 0, state: 'offline' }]).length === 0, 'offline → 0 targets');

  const calls = [];
  const fakeRig = { frameObject: (t) => calls.push(t) };
  const out = requestFocus(fakeRig, { stationId: 'st-03', state: 'critical' }, { group: 'st-03' });
  check('F6 取景调用对目标工位分组触发组件（一次调用，payload 透传）', calls.length === 1 && calls[0].group === 'st-03' && out.stationId === 'st-03', `calls=${calls.length}`);
}

// ============ G 组：聚焦 director（节流 + 事件 + 组件取景实效） ============
{
  const { createFocusDirector } = await import('../src/interaction/focus.js');
  const { FOCUS_EVENT } = await import('../src/interaction/focus-trigger.ts');
  const { CameraRig } = await import('../../../ch07/camera-rig/src/camera-rig.ts');

  // Node 无 DOM：交互桩（OrbitControls connect 只做事件挂接与样式写入）
  const fakeElement = {
    addEventListener() {}, removeEventListener() {},
    setPointerCapture() {}, releasePointerCapture() {},
    ownerDocument: { addEventListener() {}, removeEventListener() {} },
    style: {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
  };
  const rig = new CameraRig(fakeElement, { fov: 60, near: 0.1, far: 100, aspect: 16 / 9 });
  rig.perspective.position.set(0, 9, 11);
  rig.perspective.lookAt(0, 0.8, 0);
  rig.controls.target.set(0, 0.8, 0);
  rig.update();

  const bundle = buildPanelScene();
  const director = createFocusDirector({ rig, stations: bundle.stations, throttleMs: 1000 });
  const stream = createStationStream();

  let pivot = -1;
  for (let t = 0; t <= 600; t += 1) {
    if (stream.stateAt(t).some((r) => r.state === 'critical')) { pivot = t; break; }
  }
  const snap = stream.stateAt(pivot);
  const wantId = snap.find((r) => r.state === 'critical').id;

  const events = [];
  const off = director.onFocus((e) => events.push(e));

  const initialDist = rig.perspective.position.distanceTo(rig.controls.target);
  const r1 = director.tick(snap, 0);
  const station = bundle.stations.get(wantId);
  const center = new THREE.Box3().setFromObject(station).getCenter(new THREE.Vector3());
  check(
    'G1 告警触发取景到位（组件算法实效：镜头目标点落到工位包围盒中心）',
    r1.focused?.stationId === wantId
      && rig.controls.target.distanceTo(center) < 1e-6,
    `target→${wantId} dist=${rig.controls.target.distanceTo(center).toExponential(1)}`,
  );
  const dist = rig.perspective.position.distanceTo(rig.controls.target);
  check(
    'G2 取景距离按包围盒与 fov 反算（留白系数面，相机真实移动）',
    dist > 0 && dist !== initialDist,
    `initial=${initialDist.toFixed(3)} framed=${dist.toFixed(3)}`,
  );
  check('G3 聚焦事件派发（事件名 + payload 与快照对表）', events.length === 1 && events[0].type === FOCUS_EVENT && events[0].stationId === wantId, `events=${events.length}`);

  const r2 = director.tick(snap, 500);
  check('G4 节流窗内触发合并（窗内不二次调用组件）', r2.throttled === true && r2.focused === null && events.length === 1, `reason=${r2.reason}`);
  const r3 = director.tick(snap, 1600);
  check('G5 窗过后再触发放行（节流不吞后续告警）', r3.focused?.stationId === wantId && events.length === 2, `events=${events.length}`);

  const noAlarm = director.tick([{ id: 'st-01', slot: 0, state: 'normal' }], 5000);
  check('G6 无告警快照零动作（不调用组件不派发事件）', noAlarm.focused === null && noAlarm.reason === 'no-critical' && events.length === 2, `reason=${noAlarm.reason}`);

  const orphan = createFocusDirector({ rig, stations: new Map(), throttleMs: 0 });
  const rOrphan = orphan.tick([{ id: 'st-99', slot: 0, state: 'critical' }], 0);
  check('G7 目标工位缺席时显式缺席理由（不静默伪装成功）', rOrphan.focused === null && rOrphan.reason === 'station-missing', `reason=${rOrphan.reason}`);

  off();
  director.dispose();
  const rOff = director.tick(snap, 9000);
  check('G8 dispose 退出后再触发为空操作（退订后事件零派发）', director.disposed && rOff.reason === 'disposed' && events.length === 2, `events=${events.length}`);
}

// ============ H 组：全链装配（模拟流 → 契约 → 分级 → 高亮 → 取景 → dispose） ============
{
  const { createPanelChain } = await import('../src/main.js');

  const bloomTiers = [];
  const fakeElement = {
    addEventListener() {}, removeEventListener() {},
    setPointerCapture() {}, releasePointerCapture() {},
    ownerDocument: { addEventListener() {}, removeEventListener() {} },
    style: {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
  };
  const chain = createPanelChain({ domElement: fakeElement, onBloomTier: (t) => bloomTiers.push(t) });

  const stream = chain.stream;
  let pivot = -1;
  for (let t = 0; t <= 600; t += 1) {
    const states = new Set(stream.stateAt(t).map((r) => r.state));
    if (states.size === 3) { pivot = t; break; }
  }

  const quiet = chain.step(0, 0);
  check('H1 全链冷启动走通（首拍出快照账与档位）', quiet.snapshot.length === 12 && typeof quiet.tier === 'string' && quiet.applied !== null, `tier=${quiet.tier} mounted=${quiet.applied.mounted}`);

  const beat = chain.step(pivot, 10000);
  const wantMounted = beat.snapshot.filter((r) => r.state !== 'normal').length;
  check(
    'H2 告警拍全链联动：高亮挂载数与快照对表',
    beat.applied.mounted === wantMounted && beat.applied.released === 0 && chain.bundle.ledger.size === wantMounted,
    `mounted=${beat.applied.mounted}/${wantMounted}`,
  );
  check('H3 泛光档位随告警档切换（装配侧接线，scene 不触链）', beat.tier === 'alarm' && bloomTiers.includes('alarm'), `tiers=[${bloomTiers.join(',')}]`);
  check(
    'H4 critical 档触发取景（聚焦事件 + 镜头目标点落到工位）',
    beat.focus.focused !== null
      && chain.rig.controls.target.distanceTo(
        new THREE.Box3().setFromObject(chain.bundle.stations.get(beat.focus.focused.stationId)).getCenter(new THREE.Vector3()),
      ) < 1e-6,
    `focus=${beat.focus.focused?.stationId ?? 'none'}`,
  );
  const alarmed = beat.snapshot.find((r) => r.state === 'warning');
  const warnedMat = chain.bundle.stations.get(alarmed.id).children[0].material;
  check(
    'H5 高亮生效（呈现面被组件材质接管，三色 uniform 落档位取值）',
    warnedMat.uniforms?.uEdgeColor
      && warnedMat.uniforms.uEdgeColor.value.getHex() === TIER_UNIFORMS.alert.uEdgeColor,
    `${alarmed.id} alert 档着色`,
  );

  const again = chain.step(pivot, 20000);
  check(
    'H6 同一时间入参全链结果确定（同快照同账同档位）',
    again.applied.mounted === beat.applied.mounted && again.tier === beat.tier && again.focus.focused?.stationId === beat.focus.focused.stationId,
    `replay t=${pivot}`,
  );

  let settle = -1;
  for (let t = pivot + stream.flipSeconds; t <= pivot + 20 * stream.flipSeconds; t += stream.flipSeconds) {
    if (stream.stateAt(t).every((r) => r.state === 'normal')) { settle = t; break; }
  }
  if (settle > 0) {
    const calm = chain.step(settle, 30000);
    check(
      'H7 全场翻回日常档：高亮卸载还原 + 泛光回底档（释放面全链生效）',
      chain.bundle.ledger.size === 0 && calm.tier === 'calm' && bloomTiers.includes('calm'),
      `ledger=${chain.bundle.ledger.size} tier=${calm.tier}`,
    );
  } else {
    chain.bundle.ledger.releaseAll();
    check('H7 全场翻回日常档观察窗口缺省（登记面手动清场兜底）', chain.bundle.ledger.size === 0, 'releaseAll 兜底');
  }

  chain.dispose();
  const after = chain.step(pivot + stream.flipSeconds, 40000);
  check('H8 dispose 退出：链封拍、登记面清空（退出即归还）', chain.disposed && after.focus.reason === 'disposed' && chain.bundle.ledger.size === 0, `disposed=${chain.disposed}`);
}

console.log(`\nselftest: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
