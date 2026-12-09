# 扫描特效组件验收清单（ch21 · lab/ch21/shader-fx）

> 制式沿 ch18 两份清单与 ch20 状态机播放验收清单：
> 逐项可勾选，N 项全对才通过。每项附实测对应（断言编号 / 截图 / 回执引用）。
> 实测凭据：`web/selftest-result.txt`（臂一 Node 自测 16 PASS 0 FAIL）、
> `records/smoke.txt`（整合臂 API 面冒烟 10 PASS 0 FAIL，exit 0）、
> `screenshots/scan-early.png` · `scan-mid.png` · `scan-late.png`（同机位同光照三时刻帧）、
> `screenshots/scan-real.png`（真实 glb 资产扫描帧，可选增强项）、
> `_work/_harness/grab-results.json`（HUD 读数快照）、
> `records/build.txt`（`npm run build` 原样输出，exit 0）。

- [x] GLSL 两段管线：顶点/片元两段着色器源码独立成段（shaders.ts，58 行），职责分工明确——顶点做变换与 varying 准备，片元输出 fresnel 边缘项 + 扫描环推进项（臂一自测 A1/A1b：GLSL 零 sampler2D 零 texture() 调用 PASS）；
- [x] uniform 清单对账：GLSL 声明 7 项（uTime/uProgress/uScanCenter/uScanWidth/uBaseColor/uEdgeColor/uScanColor）与组件 uniforms 键集全等（臂一自测 A3 PASS；冒烟 S2/S3 实测 uProgress、uScanCenter、uTime 三项可写可读）；
- [x] varying 传递：vNormal/vViewDir/vWorldY 三条 varying 两段声明全等且片元全部消费（臂一自测 A2/A2b PASS）；
- [x] EffectComposer 链序：RenderPass → UnrealBloomPass → OutputPass 固定链序，运行时断言非仅静态检查（臂一自测 A7/A7b PASS；冒烟 S5b buildPasses 链序复验 PASS；三帧截图即经此链真实渲染输出）；
- [x] 扫描单调性：uProgress 0→1 推进，uProgress 与 uScanCenter（扫描环世界 y 中心）双双严格单调（臂一自测 A4/A4b/A4c PASS；冒烟 S2/S2b 五步 0→0.25→0.5→0.75→1 复验 PASS，uScanCenter 0.000→2.224）；三帧画面实证：扫描环自底座（0.15）经躯干中段（0.5）上移至头部（0.85），逐帧只上不下；
- [x] 挂载/卸载幂等：双挂载返回同一句柄、dispose 还原全部原材质、双 dispose 无副作用、卸载后可重挂（臂一自测 A6/A6b/A6c/A6d PASS；冒烟 S1/S1b/S4/S4b/S5 复验 PASS）；
- [x] 三帧可复现：headless（puppeteer-core + 系统 Chrome 无头 + SwiftShader）同机位（相机 3.2,2.2,3.6 lookAt 0,1.1,0）同光照（环境光 0.35 + 平行光 1.6，与演示页同一套），uTime 冻结 0、autoAdvance 关闭，帧间唯一自由度=URL 参数指定的 uProgress；三帧 HUD 读数 uProgress=0.150000/0.500000/0.850000 与 uScanCenter=0.334/1.112/1.891 在画面内可读（grab-results.json 数值快照同源）；截图脚本 `_work/_harness/grab.mjs` 可重跑复现；
- [x] 真实资产整合：ch20 glb 副本（robot-tier-a-animated.glb，sha256 前 16 位 bcd139cc7506daa8，副本落 web/_work/assets/robot.glb，ch20 原件未动）经 GLTFLoader 载入后 attachScanFx 直接挂载出效——scan-real.png（uProgress=0.6）扫描环在真实模型上正常显影，组件对资产零依赖的复用契约坐实；
- [x] 页面零脚本错误：截图链四帧 pageerror/console error 捕获仅 favicon.ico 404 一项（浏览器自动请求，页面代码未引用，无害），零真实脚本错误；
- [x] 工程构建：`npm run build`（tsc && vite build）真实跑 exit 0（仅 three 全量包 >500kB chunk 常规警告，非失败；输出原样落 records/build.txt）。

10 项全对，扫描特效组件产物才能入库。
使用时机：组件接入真实资产后（整合臂）、章节定稿引用实测读数前，逐项勾选；
任一项不过，错误属于着色器接线或推进行为类，须回工程排查复跑，禁带病引用读数。
