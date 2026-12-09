// ---------------------------------------------------------------------------
// 脚本 API 路：通用预优 + 方案级压缩。
// 预优三步对所有方案一致，是量化对比公平性的前提：dedup 合并重复的访问器与贴图、
// prune 清掉场景里未被引用的残留资源、weld 合并重复顶点——输入若带着重复数据
// 进压缩，各方案省下的体积里会混入「本来就该删掉」的份额，矩阵数值就失真了。
// ---------------------------------------------------------------------------
async function compressByScript(inputPath, outPath, applyScheme) {
  const doc = await io.read(inputPath);
  await doc.transform(dedup(), prune(), weld(), ...(applyScheme ? [applyScheme] : []));
  // Windows 盘符会被 NodeIO 误读成 URI 协议，写出一律传相对路径（见 make-baseline.mjs 同注）
  await io.write(outPath, doc);
}