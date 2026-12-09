/**
 * ch24 lod-budget selftest —— 纯 Node 运行，无浏览器无 WebGL：
 *   npm run selftest   （输出原样落 selftest-result.txt）
 * 断言组（派单卡产出第 3 项）：
 *   A 组：LOD 控制器滞回防抖（边界往返不抖、进退档阈值错开）
 *   B 组：异步加载器按需拉取（去重/等待期过渡/时序可复现/释放对接）
 *   C 组：dispose 释放管理器三样逐一释放 + 显存计数回落 + 泄漏对照路径
 *   D 组：预算公式代入算例（手算值 = 脚本输出，脚本=唯一权威）
 */
import * as THREE from 'three';
import { LOD_TIERS, LodController, DEFAULT_THRESHOLDS, evaluateTier, validateThresholds } from './lod-controller.ts';
import { TierLoader } from './async-loader.ts';
import { DisposeManager, releaseWithoutManager, type DisposalKind } from './dispose-manager.ts';
import { createTierAsset } from './asset-family.ts';

// 自测专用 Node 进程面声明（tsconfig lib 无 node 类型，沿 ch23 声明判例）
declare const process: { execPath: string; exitCode: number };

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

/** 显存计数桩件：镜像真实渲染器 info.memory 的计数语义（three 的 dispose 事件驱动）；
 *  浏览器实态 renderer.info.memory 读数归实测臂，此处验证计数回落逻辑本身 */
class MemoryMeterStub {
  memory = { geometries: 0, textures: 0 };

  trackGeometry(geometry: THREE.BufferGeometry): void {
    this.memory.geometries += 1;
    geometry.addEventListener('dispose', () => {
      this.memory.geometries -= 1;
    });
  }

  trackTexture(texture: THREE.Texture): void {
    this.memory.textures += 1;
    texture.addEventListener('dispose', () => {
      this.memory.textures -= 1;
    });
  }
}

/** 可控步进延迟桩件：请求挂起直到 flush，保证加载时序确定性 */
function createManualDelay() {
  const pending: Array<() => void> = [];
  const delay = (_ms: number): Promise<void> => new Promise((resolve) => {
    pending.push(resolve);
  });
  return {
    delay,
    flushAll(): void {
      while (pending.length > 0) {
        const resolve = pending.shift();
        if (resolve) resolve();
      }
    },
    get size(): number {
      return pending.length;
    },
  };
}

/** 微任务排空：等待在途异步链收口（build 为同步，数个微刻即净） */
async function drain(): Promise<void> {
  for (let i = 0; i < 6; i += 1) {
    await Promise.resolve();
  }
}

async function main(): Promise<void> {
  // ---- A 组：滞回防抖 ----
  check('A1 tier enum is high/mid/low', LOD_TIERS.join(',') === 'high,mid,low', LOD_TIERS.join(','));
  check('A2 thresholds valid hysteresis', validateThresholds(DEFAULT_THRESHOLDS),
    `near ${DEFAULT_THRESHOLDS.nearUp}<${DEFAULT_THRESHOLDS.nearDown} far ${DEFAULT_THRESHOLDS.farUp}<${DEFAULT_THRESHOLDS.farDown}`);

  // 单调退远：high→mid→low 只在退档阈值触发
  const retreat: string[] = [];
  let tier = evaluateTier(10, 'high');
  retreat.push(tier);
  tier = evaluateTier(30, tier);
  retreat.push(tier);
  tier = evaluateTier(80, tier);
  retreat.push(tier);
  check('A3 monotonic retreat high,mid,low', retreat.join(',') === 'high,mid,low', retreat.join(','));

  // 边界往返不抖：从 high 在 30 附近来回，只切一次到 mid，滞回带内（26~30）不回 high
  let roundTrip = 0;
  let t: 'high' | 'mid' | 'low' = 'high';
  const sweep = [29.5, 30.5, 29.5, 30.2, 28];
  for (const d of sweep) {
    const next = evaluateTier(d, t);
    if (next !== t) roundTrip += 1;
    t = next;
  }
  check('A4 boundary round-trip no flicker', roundTrip === 1 && t === 'mid',
    `switches=${roundTrip} final=${t}`);

  // 进档须越过进档阈值：mid 档 27（带内）不升 high，25.9 才升
  check('A5 upgrade blocked inside band', evaluateTier(27, 'mid') === 'mid', '27 stays mid');
  check('A6 upgrade fires past band', evaluateTier(25.9, 'mid') === 'high', '25.9 upgrades high');

  // low↔mid 同构：low 73.9 升 mid，mid 79.9 不降 low，80 降
  check('A7 low-mid band same shape', evaluateTier(73.9, 'low') === 'mid'
    && evaluateTier(79.9, 'mid') === 'mid' && evaluateTier(80, 'mid') === 'low', '73.9/79.9/80 ok');

  // 控制器实体：回调序 = 判档序（控制器初始档 low，首跳 low>mid）
  const changes: string[] = [];
  const controller = new LodController({ onTierChange: (from, to) => changes.push(`${from}>${to}`) });
  controller.update(10);
  controller.update(35);
  controller.update(90);
  check('A8 controller callback order', changes.join(',') === 'low>mid,mid>low', changes.join(','));

  // ---- B 组：异步加载器 ----
  const timer = createManualDelay();
  const managerB = new DisposeManager();
  const loader = new TierLoader({
    build: (loadTier) => createTierAsset(loadTier),
    latencyMs: 300,
    delay: timer.delay,
    disposeManager: managerB,
  });

  const p1 = loader.request('high');
  const p2 = loader.request('high');
  check('B1 concurrent requests dedup', p1 === p2 && loader.requests.length === 1
    && timer.size === 1, `requests=${loader.requests.length} pending=${timer.size}`);
  check('B2 waiting period keeps old state', !loader.isReady('high') && loader.get('high') === null
    && loader.transitioning, 'phase=loading old asset intact');

  timer.flushAll();
  await drain();
  const loadedHigh = loader.get('high');
  check('B3 load completes to ready', loader.isReady('high') && loadedHigh !== null
    && loadedHigh.stats.textureSize === 256, `texture=${loadedHigh ? loadedHigh.stats.textureSize : 'na'}`);
  check('B4 completions recorded once', loader.completions.join(',') === 'high', loader.completions.join(','));

  // 时序可复现：按请求序留痕
  void loader.request('low');
  void loader.request('mid');
  timer.flushAll();
  await drain();
  check('B5 request order reproducible', loader.requests.join(',') === 'high,low,mid',
    loader.requests.join(','));

  // 释放对接：经管理器逐一 dispose
  loader.release('high');
  const kindsB = managerB.releaseLog.map((r) => r.kind).join(',');
  check('B6 release via manager three-step', managerB.releaseLog.length === 3
    && kindsB === 'texture,material,geometry', kindsB);
  check('B7 released slot back to idle', !loader.isReady('high') && loader.get('high') === null, 'idle');

  // ---- C 组：释放管理器 + 显存计数回落 ----
  const hookCalls: DisposalKind[] = [];
  const managerC = new DisposeManager({ onBeforeDispose: (_key, kind) => hookCalls.push(kind) });
  const meter = new MemoryMeterStub();
  const assets = [
    createTierAsset('high'),
    createTierAsset('mid'),
    createTierAsset('low'),
  ];
  for (const asset of assets) {
    managerC.register(asset.tier, asset);
    meter.trackGeometry(asset.geometry);
    meter.trackTexture(asset.texture);
  }
  check('C1 three assets tracked', meter.memory.geometries === 3 && meter.memory.textures === 3,
    `geo=${meter.memory.geometries} tex=${meter.memory.textures}`);

  managerC.release('high');
  check('C2 hook fires per kind in order', hookCalls.join(',') === 'texture,material,geometry',
    hookCalls.join(','));
  check('C3 memory drops after release', meter.memory.geometries === 2 && meter.memory.textures === 2,
    `geo=${meter.memory.geometries} tex=${meter.memory.textures}`);

  managerC.releaseAll();
  check('C4 all released, counts to zero', meter.memory.geometries === 0 && meter.memory.textures === 0
    && managerC.size === 0, `geo=${meter.memory.geometries} tex=${meter.memory.textures}`);

  // 泄漏对照路径：不走管理器只解引用，计数不回落
  const scene = new THREE.Scene();
  const leakAsset = createTierAsset('high');
  meter.trackGeometry(leakAsset.geometry);
  meter.trackTexture(leakAsset.texture);
  const mesh = new THREE.Mesh(leakAsset.geometry, leakAsset.material);
  scene.add(mesh);
  releaseWithoutManager(scene, mesh);
  check('C5 leak path counts unchanged', scene.children.length === 0
    && meter.memory.geometries === 1 && meter.memory.textures === 1,
    `removed=${scene.children.length === 0} geo=${meter.memory.geometries} tex=${meter.memory.textures}`);

  // ---- D 组：预算公式代入算例（唯一权威=scripts/budget-script.mjs） ----
  const nodeChildProcess = 'node:' + 'child_process';
  const cp = (await import(nodeChildProcess)) as {
    spawnSync: (cmd: string, args: string[], options?: { encoding?: string })
      => { stdout: string; status: number };
  };
  const scriptUrl = new URL('../../scripts/budget-script.mjs', import.meta.url);
  const scriptPath = decodeURIComponent(scriptUrl.pathname.replace(/^\//, ''));
  const run = cp.spawnSync(process.execPath, [scriptPath], { encoding: 'utf8' });
  const output = run.stdout;

  // 手算核对值（与脚本头公式同口径代入）：
  //   主广场雕像 贴图 2048×2048×4B×(1+1/3)×1 = 22369621B ÷1048576 = 21.33 → 21；几何 48000×32B = 1.46 → 1；合计 22
  //   石柱群     贴图 512×512×4B×(1+1/3)×2 = 2.67 → 3；几何 24000×32B = 0.73 → 1；合计 4
  //   地面贴图族 贴图 1024×1024×2B×(1+1/3)×3 = 8.00 → 8；几何 36000×32B = 1.10 → 1；合计 9
  //   远山背景   贴图 1024×1024×4B×(1+1/3)×1 = 5.33 → 5；几何 20000×32B = 0.61 → 1；合计 6
  const expected: Record<string, [string, string, string]> = {
    主广场雕像: ['21', '1', '22'],
    石柱群: ['3', '1', '4'],
    地面贴图族: ['8', '1', '9'],
    远山背景: ['5', '1', '6'],
  };
  const rows = output.split('\n').filter((line) => line.startsWith('| ') && !line.includes('资产族') && !line.includes(' --- '));
  check('D1 script runs and table has four families', rows.length === 4, `rows=${rows.length} status=${run.status}`);

  let allMatch = true;
  let detail = '';
  for (const row of rows) {
    const cells = row.split('|').map((c) => c.trim()).filter((c) => c.length > 0);
    const [name, texture, geometry, total] = cells;
    const want = expected[name];
    if (!want || want[0] !== texture || want[1] !== geometry || want[2] !== total) {
      allMatch = false;
      detail = `${name}: got ${texture}/${geometry}/${total}`;
      break;
    }
  }
  check('D2 hand-computed equals script output', allMatch, detail || '21/1/22 3/1/4 8/1/9 5/1/6');

  const grandTotal = output.match(/全族合计：(\d+) MB/);
  check('D3 grand total 41 MB', grandTotal !== null && grandTotal[1] === '41',
    grandTotal ? grandTotal[1] : 'missing');

  const tableNumbers = rows.join(' ').match(/\d+\.\d+/);
  check('D4 integer MB no decimals', tableNumbers === null, tableNumbers ? tableNumbers[0] : 'clean');

  check('D5 estimate-not-measured declared', output.includes('估算值非实测')
    && output.includes('唯一权威'), 'authority + estimate notes present');

  // ---- Summary ----
  console.log('----------------------------------------');
  console.log(`TOTAL ${passed + failed}  PASS ${passed}  FAIL ${failed}`);
  if (failed > 0) process.exitCode = 1;
}

void main();
