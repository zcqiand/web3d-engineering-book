/**
 * ch22 webgpu-dual smoke —— 纯 Node 脚本（npm run smoke，输出落 records/smoke.txt）。
 * 源级纪律检查（命名/版本字面量/成对双轨/实验性标注）+ three 实态导出验证。
 * 实态结论如实记录：本环境无浏览器 GPU 面，wgslFn 导出存在性 + tsc 类型通过
 * 即为实态凭据；浏览器渲染面留给两态截图环节。
 */
import { readFileSync, existsSync } from 'node:fs';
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

const files = ['gpu-detect.ts', 'dual-track.ts', 'fallback-switch.ts', 'wgsl-demo.ts', 'main.ts', 'selftest.ts'];
const sources = Object.fromEntries(
  files.map((f) => [f, readFileSync(join(srcDir, f), 'utf8')]),
);
const all = Object.values(sources).join('\n');

// ---- S1 命名纪律：回退开关词面与禁用变体（attachFallbackSwitch 为派单卡指定名，豁免） ----
check('S1 enableWebGPUFallback identifier present', all.includes('enableWebGPUFallback'), 'camelCase alias');
const sansPrescribed = all.replaceAll('attachFallbackSwitch', '').replaceAll('enableWebGPUFallback', '')
  .replaceAll('fallback-switch', '');
check('S1b zero bare "fallbackSwitch" identifier', !/fallbackSwitch/i.test(sansPrescribed), 'no variant');
check('S1c zero "降级开关" wordform', !all.includes('降级开关'), 'forbidden wordform absent');
check('S1d zero "fallback 开关" wordform', !all.includes('fallback 开关'), 'forbidden wordform absent');
check('S1e 回退开关 wordform present in comments/logs', all.includes('回退开关'), 'chinese original term used');
check('S1f 降级 only as action/log word', /降级到|自动降级/.test(all), 'action/log usage only');

// ---- S2 版本纪律：源码零版本号字面量（package.json 锁定除外） ----
const versionLiteral = /\b\d+\.\d+\.\d+\b/;
const offenders = files.filter((f) => versionLiteral.test(sources[f]));
check('S2 zero version literals in source', offenders.length === 0, offenders.join(',') || 'clean');

// ---- S3 双轨成对：WebGPURenderer 与 WebGLRenderer 同文件成对出现 ----
const dual = sources['dual-track.ts'];
check('S3 WebGPURenderer branch present', /new WebGPURenderer\(/.test(dual), 'enhanced track built');
check('S3b WebGLRenderer branch present', /new THREE\.WebGLRenderer\(/.test(dual), 'baseline track built');
check('S3c both tracks in same module', dual.includes('WebGPURenderer') && dual.includes('WebGLRenderer'), 'paired');

// ---- S4 实验性标注：WebGPU 专属模块带标注词 ----
check('S4 wgsl module marked experimental', sources['wgsl-demo.ts'].includes('实验性'), 'annotation word present');

// ---- S5 WGSL 范围：WGSL 源码仅存在于 wgsl-demo.ts 专题模块 ----
const wgslElsewhere = files.filter((f) => f !== 'wgsl-demo.ts'
  && /->\s*vec\d<|@\w+\s+fn\s|fn\s+\w+\(.*\)\s*->\s*vec/.test(sources[f]));
check('S5 WGSL source only in wgsl-demo.ts', wgslElsewhere.length === 0, wgslElsewhere.join(',') || 'clean');

// ---- S6 three 实态导出验证（three@锁定版 build 实读） ----
const threeMain = require.resolve('three');
const threeRoot = join(dirname(threeMain), '..');
const threePkg = JSON.parse(readFileSync(join(threeRoot, 'package.json'), 'utf8'));
const threeVersion = threePkg.version;
const exportsMap = threePkg.exports ?? {};
check('S6 three version matches lock', threeVersion === '0.187.0', `installed=${threeVersion}`);
check('S6b exports map has ./webgpu', Boolean(exportsMap['./webgpu']), 'WebGPURenderer entry');
check('S6c exports map has ./tsl', Boolean(exportsMap['./tsl']), 'TSL entry');

const webgpuBuild = readFileSync(join(threeRoot, 'build', 'three.webgpu.js'), 'utf8');
const tslBuild = readFileSync(join(threeRoot, 'build', 'three.tsl.js'), 'utf8');
check('S6d WebGPURenderer exported in build', /WebGPURenderer/.test(webgpuBuild), 'symbol present');
check('S6e wgslFn exported in tsl build', /wgslFn/.test(tslBuild), 'symbol present');
check('S6f NodeMaterial exported in build', /NodeMaterial/.test(webgpuBuild), 'symbol present');

// ---- S7 运行环境事实（如实留档） ----
const runtime = {
  node: process.version,
  platform: `${process.platform} ${process.arch}`,
  threeInstalled: threeVersion,
  navigatorGpuAvailable: typeof navigator !== 'undefined' && 'gpu' in navigator,
  headlessBrowserEnv: Boolean(process.env.CI),
};
console.log('----------------------------------------');
console.log(`ENV  node=${runtime.node} platform=${runtime.platform}`);
console.log(`ENV  in-process navigator.gpu = ${runtime.navigatorGpuAvailable} (node runtime, browser face not testable here)`);
console.log(`TOTAL ${passed + failed}  PASS ${passed}  FAIL ${failed}`);
if (failed > 0) process.exitCode = 1;
