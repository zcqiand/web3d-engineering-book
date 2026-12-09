// 把 three 仓自带的解码器文件复制到 public/decoders/。
// 解码器是运行时按路径 fetch 的静态文件，Vite 不会打包 import 之外的资源，
// 所以要落一份到 public/。已提交到 public/decoders/ 的那份是可再生产物，
// 删掉后重跑本脚本即可还原，来源永远是 node_modules 里的 three 同仓文件。
//
// 运行：npm run setup-decoders（需先 npm install）
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const libs = join(here, 'node_modules', 'three', 'examples', 'jsm', 'libs');
const out = join(here, 'public', 'decoders');

// 两个目录的文件清单写死：解码器目录里多余的文件（编码器、示例）一概不复制，
// 加载端只装它需要的解码面
const FILES = [
  { src: join(libs, 'draco', 'gltf', 'draco_decoder.js'), out: join(out, 'draco', 'gltf', 'draco_decoder.js') },
  { src: join(libs, 'draco', 'gltf', 'draco_decoder.wasm'), out: join(out, 'draco', 'gltf', 'draco_decoder.wasm') },
  { src: join(libs, 'draco', 'gltf', 'draco_wasm_wrapper.js'), out: join(out, 'draco', 'gltf', 'draco_wasm_wrapper.js') },
  { src: join(libs, 'basis', 'basis_transcoder.js'), out: join(out, 'basis', 'basis_transcoder.js') },
  { src: join(libs, 'basis', 'basis_transcoder.wasm'), out: join(out, 'basis', 'basis_transcoder.wasm') },
];

for (const f of FILES) {
  if (!existsSync(f.src)) {
    console.error(`源文件缺失：${f.src}（先执行 npm install）`);
    process.exit(1);
  }
  mkdirSync(dirname(f.out), { recursive: true });
  copyFileSync(f.src, f.out);
  console.log(`已复制 ${f.out}`);
}
console.log('解码器就位。');
