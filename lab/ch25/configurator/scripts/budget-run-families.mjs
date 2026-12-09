// ch25 三资产族显存预算行生成——参数化调用副本（arm3，落本 lab scripts/，头注声明来源）。
//
// 来源与分工（禁改正式件）：
//   估算公式唯一权威 = lab/ch24/lod-budget/scripts/budget-script.mjs（ch24 正式件，
//   未改动一字，本副本以子进程 node 原样调用）；该脚本接受外部输入 JSON 路径
//   （用法第一参数），故无需改体——本副本只做登记格式 → ch24 输入格式的转换层：
//   ch25 登记面 src/assets/asset-families.json（变体粒度）→ ch24 族粒度
//   { textures:[{width,height,bytesPerPixel,count}], geometry:{vertices,triangles} }。
//   贴图每像素字节=4（RGBA8 口径，程序化 canvas 贴图）；每族取该族最大变体面
//   （同族变体互斥挂载，显存峰值按最大变体计；口径注记进回执）。
//   预算公式唯一权威与整数 MB 取整口径全部沿 ch24 脚本本体，零复述零重算。
//
// 用法：node scripts/budget-run-families.mjs
// 产出：_work/budget-input-ch25.json（转换后输入，可再生）+ stdout 表格
//       （写入方落 records/budget-fill.txt）。
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const lab = join(here, '..');
const registryPath = join(lab, 'src', 'assets', 'asset-families.json');
const ch24Script = join(lab, '..', '..', '..', 'lab', 'ch24', 'lod-budget', 'scripts', 'budget-script.mjs');
const outInput = join(lab, '_work', 'budget-input-ch25.json');

const registry = JSON.parse(readFileSync(registryPath, 'utf8'));

const families = registry.families.map((family) => {
  // 同族变体互斥挂载：取最大变体（顶点/三角形/贴图边长均取族内最大）
  const top = family.variants.reduce((a, b) => (b.vertices > a.vertices ? b : a));
  return {
    name: family.name,
    textures: [{ width: top.textureSize, height: top.textureSize, bytesPerPixel: 4, count: 1 }],
    geometry: { vertices: top.vertices, triangles: top.triangles },
    largestVariant: top.variant,
  };
});

const input = { families };
writeFileSync(outInput, JSON.stringify(input, null, 2), 'utf8');

const scriptSha = createHash('sha256').update(readFileSync(ch24Script)).digest('hex');
console.log(`[来源] 估算公式唯一权威: ${ch24Script}`);
console.log(`[SHA-256] budget-script.mjs = ${scriptSha}`);
console.log(`[转换] 登记面 ${registryPath}（变体粒度，selftest D 组对账）`);
console.log('[口径] 每像素字节=4（RGBA8，程序化 canvas 贴图）；同族变体互斥挂载，取族内最大变体');
for (const f of families) console.log(`  ${f.name} -> 最大变体 ${f.largestVariant}`);
console.log(`[输入落盘] ${outInput}`);
console.log('');

const run = () => spawnSync(process.execPath, [ch24Script, outInput], { encoding: 'utf8' });
const first = run();
process.stdout.write(first.stdout);
if (first.stderr.trim()) process.stderr.write(first.stderr);

// 复跑对账（沿 ch24 制式）：两次输出逐字节比对
const second = run();
const identical = first.stdout === second.stdout;
console.log('');
console.log(`[复跑对账] 两轮输出逐字节${identical ? '一致' : '不一致'}（复跑 SHA-256 ${
  createHash('sha256').update(second.stdout).digest('hex').slice(0, 16)}…）`);
if (!identical) process.exitCode = 1;
