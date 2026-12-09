// ---------------------------------------------------------------------------
// 主流程
// ---------------------------------------------------------------------------
const { input, wanted, toktxDir } = parseArgs(process.argv.slice(2));
if (!existsSync(input)) {
  console.error(`输入不存在：${input}（先用 node make-baseline.mjs 生成基准件）`);
  process.exit(1);
}
await MeshoptEncoder.ready; // meshoptimizer 的 wasm 初始化是异步的，必须先等就绪

const stem = input.replace(/\.[^.]+$/, '');
for (const scheme of wanted) {
  const t0 = performance.now();
  let outPath;
  if (scheme === 'baseline') {
    // baseline 产物也走一遍完整读写：证明基准件本身不依赖任何压缩扩展，
    // 与四条压缩产物之间唯一的变量就是压缩本身
    outPath = `${stem}-baseline.glb`;
    await compressByScript(input, outPath, null);
  } else if (scheme === 'draco') {
    outPath = `${stem}-draco.glb`;
    await compressByScript(input, outPath, draco({
      method: 'edgebreaker', // 边破断法：压缩率优于顺序编码，通用默认选择
      encodeSpeed: 5,
      decodeSpeed: 5,        // 5/5 = 压缩率与编解码速度的中位档，先取中性档位做对照
    }));
  } else if (scheme === 'meshopt') {
    outPath = `${stem}-meshopt.glb`;
    await compressByScript(input, outPath, meshopt({
      encoder: MeshoptEncoder,
      level: 'medium',       // medium = 压缩率与编码耗时折中；high 只在离线批处理里值得
    }));
  } else if (scheme === 'ktx2') {
    outPath = `${stem}-ktx2.glb`;
    compressByCli(input, outPath, toktxDir);
  } else if (scheme === 'combo') {
    // 组合 = Draco（压几何）+ KTX2（压贴图），两级作用对象不相交，收益天然可叠加。
    // 顺序必须先 KTX2 后 Draco：CLI 读入 Draco 文件时会把几何解码还原，
    // 后做的 Draco 若先做就会被转码这一步冲掉
    const midPath = `${stem}-combo-mid.glb`;
    compressByCli(input, midPath, toktxDir);
    outPath = `${stem}-combo.glb`;
    await compressByScript(midPath, outPath, draco({ method: 'edgebreaker', encodeSpeed: 5, decodeSpeed: 5 }));
    if (existsSync(midPath)) {
      const { unlinkSync } = await import('node:fs');
      unlinkSync(midPath);
    }
  }
  const bytes = statSync(outPath).size;
  const sec = ((performance.now() - t0) / 1000).toFixed(1);
  console.log(`[${scheme}] ${outPath}  ${bytes} 字节（${(bytes / 1048576).toFixed(2)} MB，耗时 ${sec}s）`);
}