/**
 * deploy-lab 静态托管面 —— 把部署对象的构建产物接入本地静态托管。
 *
 * 部署对象来源：lab/ch28/twin-panel（ch28 L530 锚句兑现面，锚句原文见
 * deploy.config.json source_anchor_text）。本脚本只消费该工程在盘的
 * dist/ 构建产物（vite build 链原样产出），面板源码零触碰，dist/ 再生成
 * 零触碰——托管面换的只是入口处的服务方式，不动部署对象一件文件。
 *
 * 资源释放沿部署对象自带纪律（IOU-6 一句沿用式，裁2）。
 *
 * 运行：node serve.mjs   （或 npm run serve；端口可用 DEPLOY_LAB_PORT 覆盖）
 * 停止：Ctrl+C
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize, resolve, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(readFileSync(join(here, 'deploy.config.json'), 'utf8'));
const SERVE_ROOT = resolve(here, config.serve_root);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.map': 'application/json; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

/** 解析请求路径到 SERVE_ROOT 内的物理文件；越界路径一律拒绝返回 null。 */
export function resolveRequestPath(urlPath) {
  let raw;
  try {
    raw = decodeURIComponent(String(urlPath).split('?')[0]);
  } catch {
    return null;
  }
  // 目录穿越守门（先于 URL 归一化裁决）：解码后任何 .. 段与空字节直接拒绝——
  // WHATWG URL 解析器会把 %2e%2e 归一化吃掉，穿越判定必须在解码后的原始串上做
  if (raw.includes('\0') || raw.split(/[\\/]+/).includes('..')) return null;
  if (!raw.startsWith('/')) return null;
  let pathname = raw;
  if (pathname.endsWith('/')) pathname += 'index.html';
  const physical = normalize(join(SERVE_ROOT, pathname));
  // 二道守门：解析后的物理路径必须仍落在 SERVE_ROOT 之内
  if (physical !== SERVE_ROOT && !physical.startsWith(SERVE_ROOT + sep)) return null;
  return physical;
}

/** 单请求处理器（导出供 selftest 复用断言）。 */
export async function handleRequest(req, res) {
  const physical = resolveRequestPath(req.url || '/');
  if (!physical) {
    res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('403 path outside serve root');
    return;
  }
  let info;
  try {
    info = await stat(physical);
    if (info.isDirectory()) {
      const indexFile = join(physical, 'index.html');
      info = await stat(indexFile);
      return await sendFile(res, indexFile, info);
    }
    return await sendFile(res, physical, info);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('404 not found: ' + (req.url || '/'));
  }
}

async function sendFile(res, physical, info) {
  const type = MIME[extname(physical).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, {
    'content-type': type,
    'content-length': info.size,
    'cache-control': 'no-store', // 演练托管面零缓存：每次取盘上现件
  });
  res.end(await readFile(physical));
}

/** 启动托管面；port=0 时由系统派发空闲端口（selftest 用），返回实际端口。 */
export function startDeployServer(port = Number(process.env.DEPLOY_LAB_PORT || config.port)) {
  const server = createServer((req, res) => {
    handleRequest(req, res).catch(() => {
      res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('500 internal');
    });
  });
  return new Promise((resolveStart, rejectStart) => {
    server.once('error', rejectStart);
    server.listen(port, '127.0.0.1', () => {
      resolveStart({ server, port: server.address().port });
    });
  });
}

function isMain() {
  try {
    return resolve(process.argv[1] || '') === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
}

if (isMain()) {
  const { server, port } = await startDeployServer();
  console.log('[deploy-lab] 部署对象来源: ' + config.deploy_object + ' dist/（' + config.source_anchor + ' 锚句兑现，面板源码零触碰）');
  console.log('[deploy-lab] 资源释放沿部署对象自带纪律（IOU-6 一句沿用式）');
  console.log('[deploy-lab] 静态托管就绪: http://127.0.0.1:' + port + '/  （serve_root=' + SERVE_ROOT + '）');
  console.log('[deploy-lab] 停止: Ctrl+C');
  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
