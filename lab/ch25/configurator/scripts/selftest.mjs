/**
 * ch25 configurator selftest —— 纯 Node 运行，无浏览器无 WebGL：
 *   node scripts/selftest.mjs
 * 断言组（甲臂派单卡产出第 2 项；装配集成断言归乙臂，沿 ch24 判例①契约）：
 *   A 组：config-state 纯逻辑（set/subscribe/校验/解耦无报价泄漏）        [甲臂]
 *   B 组：variant-manager 切换断言（切换后场景生效变体=判定变体 + 联动钩子 + dispose 释放） [甲臂]
 *   C 组：ambient-linkage 联动断言（灯光路 + 材质路 + 复位）              [甲臂]
 *   D 组：asset-families.json 元数据对账（元数据真实可算：与程序化生成实测统计逐项一致；
 *         道具类面数红线判定只做引用判定，口径唯一权威=第 11 章表 11-1，零复算零复述） [甲臂]
 *   E 组：quote-mapper 报价映射断言（每配置态→报价行逐行+合计，报价正确性自动化判据） [乙臂]
 *   F 组：装配集成断言（ch24 判例①铁律：变体切换→材质联动→报价刷新全链走通、
 *         HUD 生效档=判定档、dispose 后 GPU 资源归零口径）                [乙臂]
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as THREE from 'three';
import { createConfigState, DEFAULT_CONFIG } from '../src/config/config-state.ts';
import { createVariantManager } from '../src/config/variant-manager.ts';
import { createAmbientLinkage, AMBIENT_LIGHT_NAME, LIGHT_INTENSITY_GAIN, EMISSIVE_GAIN } from '../src/light/ambient-linkage.ts';
import { buildAllFamilies } from '../src/assets/procedural-family.ts';
import { createQuoteMapper } from '../src/quote/quote-mapper.ts';
import { evaluateTier, validateThresholds } from '../src/scene/lod-controller.ts';

const here = dirname(fileURLToPath(import.meta.url));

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

function assertThrows(fn) {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
}

/** dispose 事件计数桩件（沿 ch24 判例）：镜像真实渲染器 info.memory 的 dispose 事件语义 */
function makeDisposalCounter(families) {
  const counter = { geometry: 0, material: 0, texture: 0 };
  for (const family of families) {
    for (const variant of family.variants) {
      variant.geometry.addEventListener('dispose', () => { counter.geometry += 1; });
      variant.material.addEventListener('dispose', () => { counter.material += 1; });
      variant.texture.addEventListener('dispose', () => { counter.texture += 1; });
    }
  }
  return counter;
}

// ============ A 组：config-state 纯逻辑 ============
{
  const store = createConfigState();
  const initial = store.get();
  check('A1 default state', initial.seatVariant === DEFAULT_CONFIG.seatVariant
    && initial.trimVariant === DEFAULT_CONFIG.trimVariant
    && initial.ambient.on === false && initial.ambient.intensity === 0,
  `seat=${initial.seatVariant} trim=${initial.trimVariant}`);

  store.set({ seatVariant: 'seat-b' });
  const afterSeat = store.get();
  check('A2 set merges patch', afterSeat.seatVariant === 'seat-b'
    && afterSeat.trimVariant === 'trim-a' && afterSeat.ambient.on === false,
  'only seatVariant changed');

  store.set({ ambient: { intensity: 0.5 } });
  const afterAmbient = store.get();
  check('A3 ambient partial merge', afterAmbient.ambient.on === false
    && afterAmbient.ambient.intensity === 0.5 && afterSeat.seatVariant === 'seat-b',
  'on kept, intensity updated');

  const store2 = createConfigState();
  const seen = [];
  const unsub = store2.subscribe((state) => seen.push({ ...state }));
  store2.set({ seatVariant: 'seat-a' });
  store2.set({ seatVariant: 'seat-c' });
  unsub();
  store2.set({ seatVariant: 'seat-b' });
  check('A4 subscribe broadcast', seen.length === 2
    && seen[0].seatVariant === 'seat-a' && seen[1].seatVariant === 'seat-c',
  `calls=${seen.length}`);
  check('A5 unsubscribe works', store2.get().seatVariant === 'seat-b' && seen.length === 2,
  'no callback after unsub');

  const store3 = createConfigState();
  const threwQuote = assertThrows(() => store3.set({ quote: 9900 }));
  const keys = Object.keys(store3.get());
  check('A6 non-whitelist field rejected', threwQuote && keys.length === 3,
  `quote write threw=${threwQuote}`);

  const threwSeat = assertThrows(() => store3.set({ seatVariant: 'seat-x' }));
  const threwTrim = assertThrows(() => store3.set({ trimVariant: 'trim-c' }));
  check('A7 invalid variants rejected', threwSeat && threwTrim, 'seat-x/trim-c threw');

  const threwHigh = assertThrows(() => store3.set({ ambient: { on: true, intensity: 1.5 } }));
  const threwNaN = assertThrows(() => store3.set({ ambient: { on: true, intensity: Number.NaN } }));
  const threwNegative = assertThrows(() => store3.set({ ambient: { on: true, intensity: -0.1 } }));
  check('A8 intensity range enforced', threwHigh && threwNaN && threwNegative,
  '1.5/NaN/-0.1 all threw');

  const deep = JSON.parse(JSON.stringify(store3.get()));
  const flat = JSON.stringify(deep);
  const noQuoteLeak = keys.every((key) => ['seatVariant', 'trimVariant', 'ambient'].includes(key))
    && !/price|quote|报价|金额/.test(flat);
  check('A9 decoupled zero quote leak', noQuoteLeak,
  'fields=seat/trim/ambient only');
  check('A10 state frozen readonly', Object.isFrozen(store3.get())
    && Object.isFrozen(store3.get().ambient), 'get() returns frozen object');
}

// ============ B 组：variant-manager 切换断言 ============
{
  const families = buildAllFamilies();
  const scene = new THREE.Scene();
  const configState = createConfigState();
  const hookLog = [];
  const manager = createVariantManager(scene, families, configState, {
    onVariantChange: (familyId, previous, next) => hookLog.push({ familyId, previous, next }),
  });
  manager.apply();
  const names = () => scene.children.map((child) => child.name);
  check('B1 initial apply mounts defaults', names().includes('seat-seat-a')
    && names().includes('trim-trim-a') && names().includes('ambient-strip-a'),
  `mounted=${names().length}`);

  configState.set({ seatVariant: 'seat-c' });
  check('B2 seat switch effective', names().includes('seat-seat-c')
    && !names().includes('seat-seat-a') && names().includes('trim-trim-a'),
  'scene holds seat-c, seat-a removed');

  configState.set({ trimVariant: 'trim-b' });
  check('B3 trim switch effective', names().includes('trim-trim-b')
    && !names().includes('trim-trim-a') && names().includes('seat-seat-c'),
  'scene holds trim-b, trim-a removed');

  const seatHook = hookLog.filter((entry) => entry.familyId === 'seat');
  // 钩子触发两次：B1 初次 apply 挂载 seat-a（prev=null）+ 切换到 seat-c（prev=seat-a）
  check('B4 change hook fired', seatHook.length === 2
    && seatHook[0].previous === null && seatHook[0].next.variant === 'seat-a'
    && seatHook[1].previous.variant === 'seat-a' && seatHook[1].next.variant === 'seat-c',
  'init mount + prev=seat-a→next=seat-c');

  const counter = makeDisposalCounter(families);
  manager.dispose();
  const totalVariants = families.reduce((sum, family) => sum + family.variants.length, 0);
  check('B5 dispose clears scene', scene.children.length === 0,
  `scene children=${scene.children.length}`);
  check('B6 dispose releases all variants', counter.geometry === totalVariants
    && counter.material === totalVariants && counter.texture === totalVariants,
  `variants=${totalVariants} geo=${counter.geometry} mat=${counter.material} tex=${counter.texture}`);
}

// ============ C 组：ambient-linkage 联动断言 ============
{
  const scene = new THREE.Scene();
  const configState = createConfigState();
  const linkage = createAmbientLinkage(scene, configState);
  const light = scene.getObjectByName(AMBIENT_LIGHT_NAME);
  const strip = buildAllFamilies().find((family) => family.id === 'ambient').variants[0];
  scene.add(strip.object);

  const offLight = light.visible === false && light.intensity === 0
    && strip.material.emissiveIntensity === 0;
  check('C1 off state aligned at create', offLight, 'light hidden, emissive 0');

  configState.set({ ambient: { on: true, intensity: 0.5 } });
  check('C2 light path linkage', light.visible === true
    && Math.abs(light.intensity - 0.5 * LIGHT_INTENSITY_GAIN) < 1e-9,
  `intensity=${light.intensity}`);
  check('C3 material path linkage', Math.abs(strip.material.emissiveIntensity - 0.5 * EMISSIVE_GAIN) < 1e-9,
  `emissive=${strip.material.emissiveIntensity}`);

  configState.set({ ambient: { on: false, intensity: 0.5 } });
  check('C4 off falls back', light.visible === false && strip.material.emissiveIntensity === 0,
  'visible false, emissive 0');

  configState.set({ ambient: { on: true, intensity: 1 } });
  const fullOn = light.visible === true && light.intensity === LIGHT_INTENSITY_GAIN
    && Math.abs(strip.material.emissiveIntensity - EMISSIVE_GAIN) < 1e-9;
  check('C5 full intensity mapping', fullOn, 'intensity 1 → gains exact');

  linkage.dispose();
  // getObjectByName 摘除后返回 undefined（非 null），用取反判定
  check('C6 dispose resets and removes', !scene.getObjectByName(AMBIENT_LIGHT_NAME)
    && strip.material.emissiveIntensity === 0,
  'light removed, emissive reset');
}

// ============ D 组：asset-families.json 元数据对账 ============
{
  const registry = JSON.parse(readFileSync(join(here, '../src/assets/asset-families.json'), 'utf8'));
  const families = buildAllFamilies();
  let metadataRows = 0;
  let mismatched = 0;
  const details = [];
  for (const family of families) {
    const entry = registry.families.find((item) => item.id === family.id);
    if (!entry || entry.variantCount !== family.variants.length) {
      mismatched += 1;
      details.push(`${family.id}:registry-missing`);
      continue;
    }
    for (const variant of family.variants) {
      metadataRows += 1;
      const row = entry.variants.find((item) => item.variant === variant.variant);
      const ok = row
        && row.vertices === variant.stats.vertices
        && row.triangles === variant.stats.triangles
        && row.textureSize === variant.stats.textureSize;
      if (!ok) {
        mismatched += 1;
        details.push(`${family.id}/${variant.variant}`);
      }
    }
  }
  check('D1 metadata matches generated', mismatched === 0,
    mismatched === 0 ? `all ${metadataRows} variant rows identical` : details.join(','));
  check('D2 family variant counts', registry.families.length === 3
    && families.every((family) => {
      const entry = registry.families.find((item) => item.id === family.id);
      return entry && entry.variantCount === family.variants.length;
    }),
  'seat=3 trim=2 ambient=1');

  // 道具类面数引用判定（判定口径唯一权威=第 11 章表 11-1，此处零复算零复述数值口径，
  // 只断言生成物落在红线内的引用判定结果）
  const propFamilies = families.filter((family) => family.id === 'seat' || family.id === 'trim');
  const overLimit = propFamilies.flatMap((family) => family.variants
    .filter((variant) => variant.stats.triangles >= 30000)
    .map((variant) => `${family.id}/${variant.variant}=${variant.stats.triangles}`));
  check('D3 prop triangles within ch11 limit', overLimit.length === 0,
    overLimit.length === 0 ? `seat+trim ${propFamilies.flatMap((family) => family.variants).length} variants all pass` : overLimit.join(','));
}

// ============ E 组：quote-mapper 报价映射（乙臂：报价正确性自动化判据） ============
const priceTable = JSON.parse(readFileSync(join(here, '../src/quote/price-table.json'), 'utf8'));
{
  const store = createConfigState();
  const mapper = createQuoteMapper(store, priceTable);

  // E1 缺省配置：两行（座椅 seat-a + 内饰 trim-a），合计=逐行和
  const seatA = priceTable.items['seat-a'].unitPrice;
  const trimA = priceTable.items['trim-a'].unitPrice;
  const defaultLines = mapper.lines();
  check('E1 default quote lines', defaultLines.length === 2
    && defaultLines[0].key === 'seat-a' && defaultLines[0].amount === seatA
    && defaultLines[1].key === 'trim-a' && defaultLines[1].amount === trimA
    && mapper.total() === seatA + trimA,
  `lines=${defaultLines.length} total=${mapper.total()}`);

  // E2-E7 全组合逐行断言：3 座椅 × 2 内饰，每组合 3 项（座椅行/内饰行/合计）
  const seats = ['seat-a', 'seat-b', 'seat-c'];
  const trims = ['trim-a', 'trim-b'];
  let comboIndex = 2;
  for (const seat of seats) {
    for (const trim of trims) {
      store.set({ seatVariant: seat, trimVariant: trim });
      const lines = mapper.lines();
      const seatPrice = priceTable.items[seat].unitPrice;
      const trimPrice = priceTable.items[trim].unitPrice;
      check(`E${comboIndex} combo ${seat}/${trim}`, lines.length === 2
        && lines[0].amount === seatPrice && lines[1].amount === trimPrice
        && mapper.total() === seatPrice + trimPrice,
      `total=${mapper.total()}`);
      comboIndex += 1;
    }
  }

  // E8 氛围灯行只在开启时出现；金额=底价+档距×档数（强度 0.6=3 档）。
  // 先复位基座组合，使合计期望与行集合同源
  store.set({ seatVariant: 'seat-a', trimVariant: 'trim-a' });
  store.set({ ambient: { on: true, intensity: 0.6 } });
  const withAmbient = mapper.lines();
  const ambientRow = withAmbient.find((line) => line.key === 'ambient');
  const ambientExpected = priceTable.ambient.basePrice + priceTable.ambient.perStep * 3;
  check('E8 ambient row on-demand', withAmbient.length === 3
    && ambientRow !== undefined && ambientRow.amount === ambientExpected
    && mapper.total() === priceTable.items['seat-a'].unitPrice + priceTable.items['trim-a'].unitPrice + ambientExpected,
  `ambient=${ambientRow ? ambientRow.amount : 'missing'} total=${mapper.total()}`);

  // E9 强度档距映射：0..1 六档金额逐档正确（档距 0.2，四舍五入取整档；期望值从价目表推导）
  const expectedSteps = [0, 1, 2, 3, 4, 5]
    .map((step) => priceTable.ambient.basePrice + priceTable.ambient.perStep * step);
  const stepAmounts = expectedSteps.map((expected, step) => {
    store.set({ ambient: { on: true, intensity: step * 0.2 } });
    const row = mapper.lines().find((line) => line.key === 'ambient');
    return row !== undefined && row.amount === expected;
  });
  check('E9 intensity step mapping', stepAmounts.every((ok) => ok),
  `steps=${expectedSteps.join('/')} ok=${stepAmounts.filter((ok) => ok).length}/6`);

  // E10 联动刷新：配置变更即触发 onChange，且行缓存已更新
  let fired = 0;
  const unsubscribe = mapper.onChange(() => { fired += 1; });
  store.set({ seatVariant: 'seat-c' });
  const refreshed = mapper.lines()[0];
  check('E10 onChange fires and cache refreshes', fired === 1
    && refreshed.key === 'seat-c' && refreshed.amount === priceTable.items['seat-c'].unitPrice,
  `fired=${fired} first=${refreshed.key}`);
  unsubscribe();

  // E11 dispose 后配置变更不再联动（映射器退订，行冻结在拆解时点）
  mapper.dispose();
  const frozenLines = mapper.lines();
  store.set({ seatVariant: 'seat-a' });
  const afterDispose = mapper.lines();
  check('E11 dispose decouples from config', fired === 1
    && JSON.stringify(frozenLines) === JSON.stringify(afterDispose)
    && afterDispose[0].key === 'seat-c',
  'no refresh after dispose');
}

// ============ F 组：装配集成断言（乙臂：ch24 判例①铁律） ============
{
  const scene = new THREE.Scene();
  const store = createConfigState();
  const families = buildAllFamilies();
  const hookLog = [];
  const manager = createVariantManager(scene, families, store, {
    onVariantChange: (familyId, previous, next) => hookLog.push({ familyId, previous, next }),
  });
  const linkage = createAmbientLinkage(scene, store);
  const mapper = createQuoteMapper(store, priceTable);

  // F1 全链初始态：apply 后场景生效变体=判定变体，报价行与场景一致
  manager.apply();
  const names = () => scene.children.map((child) => child.name);
  check('F1 assembled initial state', names().includes('seat-seat-a')
    && names().includes('trim-trim-a') && names().includes('ambient-strip-a')
    && mapper.lines().length === 2 && mapper.total() === 4700,
  `mounted=${names().length} total=${mapper.total()}`);

  // F2 变体切换→材质联动→报价刷新全链走通：切 seat-c 后场景网格材质=seat-c 材质本体，
  // 报价首行同步为 seat-c 价（材质联动与报价联动同源同拍）
  const seatCMaterial = families.find((family) => family.id === 'seat')
    .variants.find((variant) => variant.variant === 'seat-c').material;
  store.set({ seatVariant: 'seat-c' });
  const seatMesh = scene.children.find((child) => child.name === 'seat-seat-c');
  check('F2 variant→material→quote chain', seatMesh !== undefined
    && seatMesh.material === seatCMaterial
    && mapper.lines()[0].key === 'seat-c'
    && mapper.total() === priceTable.items['seat-c'].unitPrice + priceTable.items['trim-a'].unitPrice,
  `material linked, total=${mapper.total()}`);

  // F3 氛围灯全链：开灯后灯光路+材质路+报价行三面同时生效（装配态，非单模块态）
  store.set({ ambient: { on: true, intensity: 0.6 } });
  const light = scene.getObjectByName(AMBIENT_LIGHT_NAME);
  const strip = scene.children.find((child) => child.name === 'ambient-strip-a');
  const ambientQuote = mapper.lines().find((line) => line.key === 'ambient');
  check('F3 ambient full-chain sync', light !== undefined && light.visible === true
    && Math.abs(light.intensity - 0.6 * LIGHT_INTENSITY_GAIN) < 1e-9
    && strip !== undefined && Math.abs(strip.material.emissiveIntensity - 0.6 * EMISSIVE_GAIN) < 1e-9
    && ambientQuote !== undefined && ambientQuote.amount === 2600
    && mapper.total() === priceTable.items['seat-c'].unitPrice + priceTable.items['trim-a'].unitPrice + 2600,
  `light=${light ? light.intensity : 'missing'} total=${mapper.total()}`);

  // F4 HUD 生效档=判定档：舱室尺度阈值（滞回带 1 个世界单位），逐距离判定。
  // 判档为单步推进（防抖语义），HUD 实机逐帧喂距即多步收敛——此处按收敛态断言
  const thresholds = { nearDown: 4, nearUp: 3, farDown: 9, farUp: 8 };
  check('F4a thresholds valid hysteresis', validateThresholds(thresholds), 'bands positive');
  const converge = (distance, from) => {
    let current = from;
    for (let step = 0; step < 5; step += 1) {
      const next = evaluateTier(distance, current, thresholds);
      if (next === current) break;
      current = next;
    }
    return current;
  };
  let tier = 'low';
  const sequence = [[1.5, 'high'], [6, 'mid'], [12, 'low']];
  const tierResults = sequence.map(([distance, expected]) => {
    tier = converge(distance, tier);
    return tier === expected;
  });
  check('F4b HUD tier = judged tier', tierResults.every((ok) => ok),
  sequence.map(([distance, expected]) => `d=${distance}→${expected}`).join(' '));

  // F5 dispose 后 GPU 资源归零口径：释放事件计数=全变体三样逐一覆盖，场景清空，
  // 报价映射退订（配置再变不联动），氛围灯复位摘除
  const counter = { geometry: 0, material: 0, texture: 0 };
  for (const family of families) {
    for (const variant of family.variants) {
      variant.geometry.addEventListener('dispose', () => { counter.geometry += 1; });
      variant.material.addEventListener('dispose', () => { counter.material += 1; });
      variant.texture.addEventListener('dispose', () => { counter.texture += 1; });
    }
  }
  const totalVariants = families.reduce((sum, family) => sum + family.variants.length, 0);
  mapper.dispose();
  linkage.dispose();
  manager.dispose();
  store.set({ seatVariant: 'seat-b', ambient: { on: false, intensity: 0 } });
  const lightGone = !scene.getObjectByName(AMBIENT_LIGHT_NAME);
  check('F5 dispose GPU zero coverage', counter.geometry === totalVariants
    && counter.material === totalVariants && counter.texture === totalVariants
    && scene.children.length === 0,
  `variants=${totalVariants} geo=${counter.geometry} mat=${counter.material} tex=${counter.texture}`);
  check('F6 dispose decouples chain', lightGone
    && mapper.lines().length === 3
    && mapper.lines()[0].key === 'seat-c',
  `quote frozen post-dispose, light removed=${lightGone}`);
}

// ============ 汇总与环境注 ============
console.log('----------------------------------------');
const threePackage = JSON.parse(readFileSync(join(here, '../node_modules/three/package.json'), 'utf8'));
console.log(`ENV  node=${process.version} platform=${process.platform} ${process.arch}`);
console.log(`ENV  three installed=${threePackage.version}`);
console.log(`TOTAL ${passed + failed}  PASS ${passed}  FAIL ${failed}`);
if (failed > 0 || threePackage.version !== '0.187.0') {
  process.exitCode = 2;
}
