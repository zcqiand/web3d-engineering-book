/**
 * ch24 lod-budget smoke —— 纯 Node 脚本（npm run smoke，输出落 records/smoke.txt）。
 * 源级纪律检查（词面禁项/emoji/版本字面量/结构面/预算口径标注）+ three 实态导出验证。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const srcDir = join(here, '..', 'src');
const scriptPath = join(here, '..', '..', 'scripts', 'budget-script.mjs');
const require = createRequire(import.meta.url);

let passed = 0;
let failed = 0;
const check = (label, ok, detail) => {
  if (ok) { passed += 1; console.log(`PASS  ${label}  (${detail})`); }
  else { failed += 1; console.log(`FAIL  ${label}  (${detail})`); }
};

const files = [
  'lod-controller.ts',
  'async-loader.ts',
  'dispose-manager.ts',
  'asset-family.ts',
  'demo-scene.ts',
  'main.ts',
  'perf-meter.ts',
  'selftest.ts',
];
const sources = Object.fromEntries(files.map((f) => [f, readFileSync(join(srcDir, f), 'utf8')]));
sources['budget-script.mjs'] = readFileSync(scriptPath, 'utf8');
const all = Object.values(sources).join('\n');

// ---- S1 词面禁项机检（含注释）：禁词零出现 ----
const forbidden = [
  ['手动释放', /手动释放/],
  ['批处理', /批处理/],
  ['合并渲染', /合并渲染/],
  ['多细节层次', /多细节层次/],
  ['DrawCall（无空格）', /\bDrawCall\b/],
  ['性能分析', /性能分析/],
  ['层级（单用，细节层级除外）', /(?<!细节)层级/],
];
const offendersOf = (pattern) => Object.keys(sources).filter((f) => pattern.test(sources[f]));
for (const [label, pattern] of forbidden) {
  const offenders = offendersOf(pattern);
  check(`S1 zero "${label}"`, offenders.length === 0, offenders.join(',') || 'clean');
}

// ---- S1b 零 emoji ----
const emoji = /[\u{1F000}-\u{1FAFF}]|[\u{2600}-\u{27BF}]|[\u{FE00}-\u{FE0F}]/u;
const emojiOffenders = offendersOf(emoji);
check('S1b zero emoji', emojiOffenders.length === 0, emojiOffenders.join(',') || 'clean');

// ---- S2 版本纪律：源码零版本号字面量（package.json 配置语境除外） ----
const versionLiteral = /\b\d+\.\d+\.\d+\b/;
const versionOffenders = offendersOf(versionLiteral);
check('S2 zero version literals in source', versionOffenders.length === 0,
  versionOffenders.join(',') || 'clean');

// ---- S3 口径在场：档位枚举/滞回/低模先行/预算口径标注 ----
check('S3 tier enum high/mid/low', /'high' \| 'mid' \| 'low'/.test(sources['lod-controller.ts']),
  'lod-controller enum');
check('S3b hysteresis term present', sources['lod-controller.ts'].includes('滞回'),
  'threshold pair split');
check('S3c low-first strategy present', sources['demo-scene.ts'].includes('低模先行'),
  'no blank during wait');
check('S3d in-place swap same mesh', /applyAsset/.test(sources['demo-scene.ts']),
  'geometry swap on one mesh');
check('S3e budget authority declared', sources['budget-script.mjs'].includes('唯一权威'),
  'single formula authority');
check('S3f estimate-not-measured declared', sources['budget-script.mjs'].includes('估算值非实测'),
  'estimate boundary noted');
check('S3g frozen columns in script', sources['budget-script.mjs'].includes('贴图项')
  && sources['budget-script.mjs'].includes('几何项') && sources['budget-script.mjs'].includes('合计'),
  'column names frozen');

// ---- S4 结构面：控制器纯逻辑 / 加载器对接释放管理器 / 计数回落断言在场 ----
check('S4 controller pure no three import', !/from 'three'/.test(sources['lod-controller.ts']),
  'pure logic testable');
check('S4b loader integrates manager', /DisposeManager/.test(sources['async-loader.ts']),
  'release timing wired');
check('S4c memory count assertion present', /MemoryMeterStub/.test(sources['selftest.ts'])
  && sources['selftest.ts'].includes('renderer.info.memory'),
  'dispose count drop covered');
check('S4d leak path present', /releaseWithoutManager/.test(sources['dispose-manager.ts'])
  && /releaseWithoutManager/.test(sources['selftest.ts']), 'leak comparison reproducible');
check('S4e on-demand trigger by tier change', /onTierChange/.test(sources['lod-controller.ts'])
  && /request\(/.test(sources['demo-scene.ts']), 'loader fires on threshold');

// ---- S5 three 实态导出验证（three 锁定版 build 实读） ----
const threeMain = require.resolve('three');
const threeRoot = join(dirname(threeMain), '..');
const threePkg = JSON.parse(readFileSync(join(threeRoot, 'package.json'), 'utf8'));
check('S5 three version matches lock', threePkg.version === '0.187.0', `installed=${threePkg.version}`);

const buildAll = ['three.core.js', 'three.module.js']
  .map((f) => join(threeRoot, 'build', f))
  .map((p) => readFileSync(p, 'utf8'))
  .join('\n');
check('S5b LOD class exported in build', /class LOD /.test(buildAll), 'real-state confirmed');
check('S5c DataTexture exported in build', /class DataTexture /.test(buildAll), 'tier textures real');
check('S5d dispose event path in build', /'dispose'/.test(buildAll), 'counting hook basis');

// ---- S6 运行环境事实（如实留档） ----
console.log('----------------------------------------');
console.log(`ENV  node=${process.version} platform=${process.platform} ${process.arch}`);
console.log(`ENV  three installed=${threePkg.version}`);
console.log(`TOTAL ${passed + failed}  PASS ${passed}  FAIL ${failed}`);
if (failed > 0) process.exitCode = 1;
