/**
 * Node 直跑 TS 的扩展名补全 loader（自测专用，src 侧零改动）：
 * 复用件（第 7 章 camera-rig）内部使用无扩展名相对导入（bundler 口径），
 * Node ESM 要求显式扩展名——本 loader 对相对导入先按原样解析，
 * 失败则依次补 .ts / /index.ts 再试。挂载页走 vite（bundler 解析），不经过此件。
 */
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (e) {
    const retryable = e.code === 'ERR_MODULE_NOT_FOUND'
      && (specifier.startsWith('./') || specifier.startsWith('../'));
    if (!retryable) throw e;
    for (const suffix of ['.ts', '/index.ts']) {
      try {
        return await next(specifier + suffix, context);
      } catch {
        // 试下一个后缀
      }
    }
    throw e;
  }
}
