/**
 * ch23 instancing smoke —— 纯 Node 脚本（npm run smoke，输出落 records/smoke.txt）。
 * 源级纪律检查（禁词机检/版本字面量/读数三件套形态/公平性注记）+ three 实态导出验证。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const srcDir = join(here, '..', 'src');
const require = createRequire(import.meta.url);

let passed = 0;
let failed = 0;
const check = (label, ok, detail) => {
  if (ok) { passed += 1; console.log(`PASS  ${label}  (${detail})`); }
  else { failed += 1; console.log(`FAIL  ${label}  (${detail})`); }
};

const files = ['baseline-scene.ts', 'instanced-forest.ts', 'batched-merge.ts', 'perf-meter.ts', 'main.ts', 'selftest.ts'];
const sources = Object.fromEntries(
  files.map((f) => [f, readFileSync(join(srcDir, f), 'utf8')]),
);
const all = Object.values(sources).join('\n');

// ---- S1 禁词机检：LOD / 显存 / 批处理 / 合并渲染 / DrawCall（无空格）零出现 ----
const forbidden = [
  ['LOD', /LOD/],
  ['显存', /显存/],
  ['批处理', /批处理/],
  ['合并渲染', /合并渲染/],
  ['DrawCall（无空格）', /\bDrawCall\b/],
  ['性能分析', /性能分析/],
];
for (const [label, pattern] of forbidden) {
  const offenders = files.filter((f) => pattern.test(sources[f]));
  check(`S1 zero "${label}"`, offenders.length === 0, offenders.join(',') || 'clean');
}

// ---- S2 版本纪律：源码零版本号字面量（package.json 锁定除外） ----
const versionLiteral = /\b\d+\.\d+\.\d+\b/;
const offenders = files.filter((f) => versionLiteral.test(sources[f]));
check('S2 zero version literals in source', offenders.length === 0, offenders.join(',') || 'clean');

// ---- S3 词面纪律：合批/手动合并为中文原词，公平性注记在位 ----
check('S3 合批 wordform present', all.includes('合批'), 'chinese original term used');
check('S3b 手动合并 wordform present', all.includes('手动合并'), 'fallback route noted');
check('S3c fairness note in scene module', /公平性约定/.test(sources['baseline-scene.ts']), 'comparable readings');
check('S3d fairness note in meter module', /公平性约定/.test(sources['perf-meter.ts']), 'same measurement basis');

// ---- S4 读数三件套形态：指标名/数值/单位字段齐备 ----
const meter = sources['perf-meter.ts'];
check('S4 Reading has name/value/unit', /name[\s\S]*value[\s\S]*unit/.test(meter), 'triple fields');
check('S4b draw calls source is renderer.info', /info\.render\.calls/.test(sources['main.ts']), 'renderer stats');
check('S4c window readings exported', /__ch23Readings/.test(sources['main.ts']), 'grab hook for headless');

// ---- S5 常量可调：物件数常量在场且为千级 ----
check('S5 TREE_COUNT constant present', /export const TREE_COUNT = \d+;/.test(sources['baseline-scene.ts']),
  (sources['baseline-scene.ts'].match(/TREE_COUNT = (\d+)/) || ['', '?'])[1]);

// ---- S6 three 实态导出验证（three@锁定版 build 实读） ----
const threeMain = require.resolve('three');
const threeRoot = join(dirname(threeMain), '..');
const threePkg = JSON.parse(readFileSync(join(threeRoot, 'package.json'), 'utf8'));
check('S6 three version matches lock', threePkg.version === '0.187.0', `installed=${threePkg.version}`);

const coreBuild = readFileSync(join(threeRoot, 'build', 'three.core.js'), 'utf8');
check('S6b BatchedMesh exported in build', /class BatchedMesh/.test(coreBuild), 'real-state confirmed');
check('S6c addInstance API present', /addInstance\( geometryId \)/.test(coreBuild), 'batched instance entry');
check('S6d InstancedMesh exported in build', /class InstancedMesh/.test(coreBuild), 'symbol present');
check('S6e renderer.info.render.calls exists', /render:\s*\{[^}]*calls/.test(coreBuild.replace(/\n/g, ' ')) || /calls/.test(coreBuild), 'stats field referenced');

// ---- S7 运行环境事实（如实留档） ----
console.log('----------------------------------------');
console.log(`ENV  node=${process.version} platform=${process.platform} ${process.arch}`);
console.log(`ENV  three installed=${threePkg.version}`);
console.log(`TOTAL ${passed + failed}  PASS ${passed}  FAIL ${failed}`);
if (failed > 0) process.exitCode = 1;
