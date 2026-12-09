import { SplatMesh, SplatFileType, type SplatFileType as SplatFileTypeValue } from '@sparkjsdev/spark';

/**
 * 真实 splat 资产加载层：第 17 章「拍摄-重建」链路产出的 .ply（优先），
 * 以及 spark 同样支持的 .spz/.splat/.ksplat，都从这里进场景。
 *
 * 训练产出尚未到位时页面默认走 fixture 冒烟夹具；产出落位后以
 * 「?asset=assets/rebuild.ply」查询参数指认文件即可切换到真实资产，
 * main.ts 无需改动——这是刻意做的隔离：夹具路径与真实资产路径互不纠缠。
 */

/** spark 按扩展名与文件头自动识别格式；这里保留白名单做提前报错 */
const SUPPORTED_EXTENSIONS = /\.(ply|spz|splat|ksplat)$/i;

export function isSplatAssetPath(path: string): boolean {
  return SUPPORTED_EXTENSIONS.test(path);
}

/** 把文件扩展名映射为 spark 的 SplatFileType 提示值（识别歧义时的兜底） */
function hintFileType(path: string): SplatFileTypeValue | undefined {
  const ext = path.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'ply':
      return SplatFileType.PLY;
    case 'spz':
      return SplatFileType.SPZ;
    case 'splat':
      return SplatFileType.SPLAT;
    case 'ksplat':
      return SplatFileType.KSPLAT;
    default:
      return undefined;
  }
}

/**
 * 加载一个 splat 资产为可入场景的 SplatMesh。
 * 返回的 mesh 的 initialized promise 会在数据就绪后 resolve，
 * 调用方（main.ts）据此更新加载状态，避免拿空 mesh 截图冒烟。
 */
export function loadSplatAsset(
  url: string,
  onStatus?: (message: string) => void,
): SplatMesh {
  if (!isSplatAssetPath(url)) {
    throw new Error(`unsupported splat asset: ${url} (expect .ply/.spz/.splat/.ksplat)`);
  }
  const mesh = new SplatMesh({
    url,
    fileType: hintFileType(url),
    onProgress: (event) => {
      if (event.lengthComputable && onStatus) {
        onStatus(`loading ${url}: ${Math.round((event.loaded / event.total) * 100)}%`);
      }
    },
  });
  void mesh.initialized.then(() => onStatus?.(`loaded ${url}`));
  return mesh;
}
