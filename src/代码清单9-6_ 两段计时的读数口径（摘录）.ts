// ---------------------------------------------------------------------------
// 加载与打点：先自己 fetch 拿到字节（网络段计时），再交给 GLTFLoader 解析
// （解码段计时）。把两段拆开是刻意的——「解码成本」指加载端把压缩数据还原
// 为可用数据所付的运行时开销，混在下载耗时的笼统数字里就看不清它了。
// ---------------------------------------------------------------------------
interface LoadStats {
  bytes: number;
  networkMs: number;
  decodeMs: number;
  extensionsUsed: string[];
  triangles: number;
  textureLines: string[];
}