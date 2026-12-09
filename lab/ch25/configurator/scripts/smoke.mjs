/**
 * 静态烟测 —— 禁词面/版本号字面量/emoji 扫描（制式沿 ch24 records/smoke.txt）。
 * 扫描面：src 下 .ts/.json + web 下 .html（本脚本自身不入扫描面）。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir, exts, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, exts, out);
    else if (exts.some((e) => name.endsWith(e))) out.push(full);
  }
  return out;
}

const files = [
  ...walk(join(root, 'src'), ['.ts', '.json']),
  ...walk(join(root, 'web'), ['.html']),
];

const FORBIDDEN = [
  ['手动释放', 'release word face'],
  ['多细节层次', 'LOD full name face'],
  ['实例化承载', 'instancing word face'],
  ['三对齐', 'alignment word face'],
  ['纹理', 'texture word face (贴图 only)'],
  ['可视化配置系统', 'forbidden synonym'],
  ['前七章', 'hook word face'],
  ['L0', 'tier enum face'],
  ['L1', 'tier enum face'],
  ['L2', 'tier enum face'],
];

let pass = 0;
let fail = 0;
const lines = [];

for (const [word, why] of FORBIDDEN) {
  const hits = [];
  for (const f of files) {
    const text = readFileSync(f, 'utf8');
    if (text.includes(word)) hits.push(f.replace(root, ''));
  }
  if (hits.length === 0) {
    pass += 1;
    lines.push(`PASS  S1 zero "${word}"  (clean)`);
  } else {
    fail += 1;
    lines.push(`FAIL  S1 zero "${word}"  hit: ${hits.join(', ')}`);
  }
}

// emoji 扫描
const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
{
  const hits = files.filter((f) => emojiRe.test(readFileSync(f, 'utf8')));
  if (hits.length === 0) {
    pass += 1;
    lines.push('PASS  S1b zero emoji  (clean)');
  } else {
    fail += 1;
    lines.push(`FAIL  S1b zero emoji  hit: ${hits.join(', ')}`);
  }
}

// 源码内版本号字面量（three 锁定版本只允许出现在 package.json；扫描前剥离注释——
// 复用件头注/原件文档行里的版本字样属文档面，不算代码字面量）
{
  const stripComments = (text) => text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  const srcFiles = files.filter((f) => f.endsWith('.ts') || f.endsWith('.html'));
  const hits = srcFiles.filter((f) => /0\.187\.0/.test(stripComments(readFileSync(f, 'utf8'))));
  if (hits.length === 0) {
    pass += 1;
    lines.push('PASS  S2 zero version literals in source  (clean)');
  } else {
    fail += 1;
    lines.push(`FAIL  S2 zero version literals in source  hit: ${hits.join(', ')}`);
  }
}

// 报价映射纯逻辑面：零 three import
{
  const mapperText = readFileSync(join(root, 'src/quote/quote-mapper.ts'), 'utf8');
  if (!/from ['"]three['"]/.test(mapperText)) {
    pass += 1;
    lines.push('PASS  S4 quote-mapper pure no three import  (pure logic testable)');
  } else {
    fail += 1;
    lines.push('FAIL  S4 quote-mapper pure no three import  found three import');
  }
}

// 集成断言存在性：装配自测含变体→材质→报价全链与 dispose 归零口径
{
  const selftestPath = join(root, 'scripts/selftest.mjs');
  let text = '';
  try { text = readFileSync(selftestPath, 'utf8'); } catch { /* 未落盘时报缺 */ }
  const need = ['集成', 'dispose', 'GPU', '报价'];
  const missing = need.filter((k) => !text.includes(k));
  if (missing.length === 0) {
    pass += 1;
    lines.push('PASS  S4f integration assertions present in selftest  (ch24 判例①口径)');
  } else {
    fail += 1;
    lines.push(`FAIL  S4f integration assertions present in selftest  missing: ${missing.join(', ')}`);
  }
}

// three 版本与锁定一致（node_modules 实装版本）
{
  let installed = 'unknown';
  try {
    const pkg = JSON.parse(readFileSync(join(root, 'node_modules/three/package.json'), 'utf8'));
    installed = pkg.version;
  } catch { /* node_modules 未就绪 */ }
  if (installed === '0.187.0') {
    pass += 1;
    lines.push(`PASS  S5 three version matches lock  (installed=${installed})`);
  } else {
    fail += 1;
    lines.push(`FAIL  S5 three version matches lock  (installed=${installed})`);
  }
}

lines.push('----------------------------------------');
lines.push(`ENV  node=${process.version} platform=${process.platform} ${process.arch}`);
lines.push(`TOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
console.log(lines.join('\n'));
process.exit(fail === 0 ? 0 : 2);
