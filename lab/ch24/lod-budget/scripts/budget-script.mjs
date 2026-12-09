/**
 * 显存预算表生成脚本 —— 估算公式唯一权威实现。
 *
 * 唯一权威声明：本章显存预算估算公式的唯一权威 = 本脚本头注释与实现；
 * 正文、表格与一切引用处只回指此处，不重写第二套推导。
 * 输出为估算值非实测：估算读数不得写成实测结论，实测证据由泄漏对照实验（浏览器实测）另行提供。
 *
 * 估算公式（内嵌，唯一权威）：
 *   贴图项字节 = 宽 × 高 × 每像素字节 × mipmap 系数 × 数量
 *     - mipmap 系数 = 1 + 1/3 ≈ 1.3333（完整 mipmap 链比基级多出三分之一份量）
 *     - 每像素字节按压缩前口径计（RGBA8=4、双通道=2），压缩后实占另册不计入本口径
 *   几何项字节 = 顶点数 × 每顶点字节数
 *     - 每顶点字节数 = position 3×4B + normal 3×4B + uv 2×4B = 32B（三个 float32 分量口径）
 *     - 索引缓冲、切线、顶点色不计入本口径（口径注明，缺省顶点布局即上述三件）
 *   取整口径：字节换算 MB 用 1 MB = 1024×1024 = 1048576 字节；
 *     各项独立 Math.round 整数取整（零小数），合计 = 取整后的贴图项 + 几何项（保证列内一致）。
 *
 * 用法：
 *   node scripts/budget-script.mjs [输入JSON路径] [--out 输出md路径]
 *   缺省输入 = 同目录 asset-families.json；--out 同时落盘 markdown。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));

const BYTES_PER_MB = 1048576;
const MIPMAP_FACTOR = 1 + 1 / 3;
const BYTES_PER_VERTEX = 32;

/** 贴图项字节：宽×高×每像素字节×mipmap 系数×数量 */
function textureBytes(texture) {
  const count = texture.count ?? 1;
  return texture.width * texture.height * texture.bytesPerPixel * MIPMAP_FACTOR * count;
}

/** 几何项字节：顶点数×每顶点字节数 */
function geometryBytes(geometry) {
  return geometry.vertices * BYTES_PER_VERTEX;
}

/** 整数 MB 取整（Math.round，零小数） */
function toMB(bytes) {
  return Math.round(bytes / BYTES_PER_MB);
}

function parseArgs(argv) {
  const args = { input: join(here, 'asset-families.json'), out: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--out') {
      i += 1;
      args.out = argv[i];
    } else {
      args.input = argv[i];
    }
  }
  return args;
}

function renderMarkdown(input) {
  const rows = input.families.map((family) => {
    const texture = family.textures.reduce((sum, t) => sum + textureBytes(t), 0);
    const geometry = geometryBytes(family.geometry);
    const textureMB = toMB(texture);
    const geometryMB = toMB(geometry);
    return { name: family.name, textureMB, geometryMB, totalMB: textureMB + geometryMB, family };
  });

  const lines = [];
  lines.push('# 显存预算表（估算）');
  lines.push('');
  lines.push('> 口径声明：本表由 budget-script.mjs 生成，估算公式唯一权威见脚本头注释；');
  lines.push('> 数值=估算值非实测；单位 MB，整数取整零小数；合计=取整后两项相加。');
  lines.push('');
  lines.push('| 资产族 | 贴图项 | 几何项 | 合计 |');
  lines.push('| --- | --- | --- | --- |');
  for (const row of rows) {
    lines.push(`| ${row.name} | ${row.textureMB} | ${row.geometryMB} | ${row.totalMB} |`);
  }
  lines.push('');
  lines.push(`全族合计：${rows.reduce((sum, r) => sum + r.totalMB, 0)} MB`);
  lines.push('');
  lines.push('## 输入明细（估算公式代入面）');
  lines.push('');
  for (const row of rows) {
    const textureParts = row.family.textures
      .map((t) => `${t.width}×${t.height}（每像素 ${t.bytesPerPixel} 字节）×${t.count ?? 1} 张`)
      .join('，');
    lines.push(`- ${row.name}：贴图 ${textureParts}；几何 ${row.family.geometry.vertices} 顶点`
      + `（每顶点 ${BYTES_PER_VERTEX} 字节）、${row.family.geometry.triangles} 三角形（只计顶点口径）`);
  }
  lines.push('');
  return lines.join('\n');
}

const args = parseArgs(process.argv.slice(2));
const input = JSON.parse(readFileSync(args.input, 'utf8'));
const markdown = renderMarkdown(input);
process.stdout.write(markdown);
if (args.out) {
  writeFileSync(args.out, markdown, 'utf8');
}
