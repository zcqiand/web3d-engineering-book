/**
 * deploy-lab selftest —— 纯 Node 运行，零依赖零浏览器：
 *   node test/selftest.mjs   （或 npm run selftest）
 * 断言范围：
 *   A 组：集成面（部署对象 dist/ 在盘可消费；托管面真实起服 + 路由/守门断言）
 *   B 组：监控采集（阈值触发/不触发两路径 + 四件套制式 + 确定性复跑）
 *   C 组：词面纪律（本臂交付文件禁词机检）
 * 口径沿 ch27/ch28 selftest 制式（分组断言 + 退出码表达：全过 exit 0）。
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startDeployServer, resolveRequestPath, handleRequest } from '../serve.mjs';
import { loadThresholds, evaluate, runCollection, mulberry32, nextSample, formatReading, formatAlert, ENV_NOTE } from '../monitor/collect.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');

let passed = 0;
let failed = 0;

function check(label, condition, detail) {
  if (condition) {
    passed += 1;
    console.log('  pass  ' + label);
  } else {
    failed += 1;
    console.log('  FAIL  ' + label + (detail ? ' —— ' + detail : ''));
  }
}

async function groupA() {
  console.log('A 组：集成面（部署对象 dist/ 消费 + 托管面起服）');
  const config = JSON.parse(readFileSync(join(root, 'deploy.config.json'), 'utf8'));
  check('A1 部署对象来源锚句已登记（ch28 L530）', config.source_anchor === 'chapter-028.md L530' && config.source_anchor_text.includes('lab/ch28/twin-panel'));
  check('A2 IOU-6 一句沿用式已落集成面', config.dispose_note.includes('资源释放沿部署对象自带纪律'));

  const serveRoot = resolve(root, config.serve_root);
  check('A3 部署对象 dist/ 在盘', existsSync(serveRoot), serveRoot);
  const indexPath = join(serveRoot, 'index.html');
  check('A4 dist/index.html 在盘', existsSync(indexPath));
  const html = readFileSync(indexPath, 'utf8');
  const assetMatch = html.match(/src="(\/assets\/[^"]+\.js)"/);
  check('A5 index.html 引用构建产物 js', Boolean(assetMatch), html.slice(0, 200));
  if (assetMatch) {
    const assetPhysical = resolveRequestPath(assetMatch[1]);
    check('A6 引用的 js 在盘且落在 serve_root 内', Boolean(assetPhysical) && existsSync(assetPhysical));
  }

  // 目录穿越守门（处理器单元面）
  check('A7 越界路径守门 403（../ 逃逸被拒）', resolveRequestPath('/%2e%2e/%2e%2e/package.json') === null);
  check('A8 正常路径解析落在 serve_root 内', Boolean(resolveRequestPath('/index.html')));

  // 真实起服断言（端口 0 = 系统派发空闲端口）
  const { server, port } = await startDeployServer(0);
  try {
    const base = 'http://127.0.0.1:' + port;
    const home = await fetch(base + '/');
    const homeText = await home.text();
    check('A9 GET / 返回 200 且为部署对象挂载页', home.status === 200 && homeText.includes('twin-panel'));
    check('A10 GET / 托管的是 dist 构建产物（引用同盘 js）', assetMatch && homeText.includes(assetMatch[1]));
    const assetRes = await fetch(base + (assetMatch ? assetMatch[1] : '/assets/__missing.js'));
    check('A11 GET 构建产物 js 返回 200 且 js MIME', assetRes.status === 200 && (assetRes.headers.get('content-type') || '').includes('javascript'));
    const miss = await fetch(base + '/no-such-file.png');
    check('A12 不存在路径返回 404', miss.status === 404);
    // 目录穿越走真实 HTTP（请求面拒绝在服务端裁决）
    const evil = await new Promise((done) => {
      import('node:http').then(({ request }) => {
        const req = request({ host: '127.0.0.1', port, path: '/%2e%2e/%2e%2e/package.json', method: 'GET' }, (res) => {
          res.resume();
          res.on('end', () => done(res.statusCode));
        });
        req.end();
      });
    });
    check('A13 真实 HTTP 越界请求被拒', evil === 403, 'status=' + evil);
  } finally {
    // 先断 keep-alive 空闲连接再关服（fetch/undici 会留空闲 socket，先 close 会挂住）
    server.closeAllConnections?.();
    await new Promise((done) => server.close(() => done()));
  }
}

async function groupB() {
  console.log('B 组：监控采集（阈值触发/不触发两路径）');
  const { path: cfgPath, thresholds } = loadThresholds();
  check('B1 阈值配置在盘且注明配置面身份', existsSync(cfgPath) && JSON.parse(readFileSync(cfgPath, 'utf8')).note.includes('非权威口径'));
  check('B2 三项指标规则齐（帧率/帧耗时/首屏耗时）', ['帧率', '帧耗时', '首屏耗时'].every((k) => thresholds[k]));

  const rand = mulberry32(7);
  const sample = nextSample(rand, 0);
  const normal = evaluate(sample, '帧耗时', thresholds);
  check('B3 不触发路径：样本内值判定零告警', normal.alert === false && normal.op === '>' && normal.value <= thresholds['帧耗时'].limit);
  const fpsOk = evaluate(sample, '帧率', thresholds);
  check('B4 不触发路径：帧率在阈值内零告警', fpsOk.alert === false);

  // 触发路径：同一判定面喂越阈值样本（帧率低于阈值即告警）
  const badSample = { '帧率': 12.5, '帧耗时': 80, '首屏耗时': 2000 };
  const fpsAlert = evaluate(badSample, '帧率', thresholds);
  check('B5 触发路径：越阈值帧率判告警', fpsAlert.alert === true && fpsAlert.value === 12.5);
  const msAlert = evaluate(badSample, '帧耗时', thresholds);
  check('B6 触发路径：越阈值帧耗时判告警', msAlert.alert === true);
  const paintAlert = evaluate(badSample, '首屏耗时', thresholds);
  check('B7 触发路径：越阈值首屏耗时判告警', paintAlert.alert === true);

  const reading = formatReading(fpsOk);
  check('B8 四件套制式：指标名+数值+单位+环境注记齐', reading.includes(fpsOk.metric) && reading.includes(String(fpsOk.value)) && reading.includes(fpsOk.unit) && reading.includes(ENV_NOTE));
  const alertLine = formatAlert(fpsAlert);
  check('B9 告警行载明配置面身份（非权威口径）', alertLine.includes('[ALERT]') && alertLine.includes('非权威口径'));

  // 确定性复跑：同种子同序列零漂移
  const run1 = runCollection({ samples: 5, seed: 99, thresholds });
  const run2 = runCollection({ samples: 5, seed: 99, thresholds });
  check('B10 同种子复跑零漂移', JSON.stringify(run1.readings) === JSON.stringify(run2.readings) && JSON.stringify(run1.alerts) === JSON.stringify(run2.alerts));
  check('B11 样本数×指标数=读数条数', run1.readings.length === 5 * Object.keys(thresholds).length);

  // 触发/不触发两路径在收集面各出现一次（自定义阈值配置驱动）
  const mixed = runCollection({ samples: 2, seed: 1, thresholds: { '帧率': { op: '<', limit: 40, unit: 'fps' }, '帧耗时': { op: '>', limit: 9999, unit: '毫秒' } } });
  check('B12 收集面告警触发路径成立', mixed.alerts.some((l) => l.includes('帧率')));
  check('B13 收集面不触发路径成立（零告警指标零产出）', !mixed.alerts.some((l) => l.includes('帧耗时')));
}

function groupC() {
  console.log('C 组：词面纪律（本臂交付文件机检）');
  // 禁词表以拼字面构造：词面不整串出现在本文件内，机检才不会自命中
  const forbidden = [
    '构建管' + '线', '性能监' + '测', '性能监' + '控', '降级开' + '关',
    'fallback 开' + '关', '卡' + '点', '层' + '级', String.fromCharCode(26368), '监' + '测', '本文实' + '拍',
  ];
  const scanned = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir, { withFileTypes: true })) {
      if (name.name === 'records' || name.name === 'node_modules' || name.name.startsWith('_work')) continue;
      const full = join(dir, name.name);
      if (name.isDirectory()) walk(full);
      else if (['.mjs', '.json', '.md', '.txt'].includes(extname(name.name))) scanned.push(full);
    }
  };
  walk(root);
  check('C1 扫描覆盖交付文件', scanned.length >= 5, 'files=' + scanned.length);
  const hits = [];
  for (const file of scanned) {
    const text = readFileSync(file, 'utf8');
    for (const word of forbidden) {
      if (text.includes(word)) hits.push(resolve(file).replace(root, '') + ' :: ' + word);
    }
  }
  check('C2 禁词零命中（全字扫描含单字项）', hits.length === 0, hits.join('; '));
}

console.log('deploy-lab selftest —— ' + new Date().toISOString().slice(0, 10) + '（本地演练环境，纯 Node 零依赖）');
await groupA();
await groupB();
groupC();
console.log('----');
console.log('结果: pass=' + passed + ' fail=' + failed + (failed === 0 ? '  （全过，exit 0）' : '  （存在不过项，exit 1）'));
// 退出码经 exitCode 表达、事件循环自然排空收尾（Windows 下强杀 process.exit
// 会撞 libuv handle 收尾断言，见本轮坑记）
process.exitCode = failed === 0 ? 0 : 1;
