# ch22 全书示例回退开关统一验收记录（exec examples_required 第 5 项）

- 日期：2026-12-08；执行臂：ch022 实测臂三（外层 harness，宿主工程零触碰）
- 模板来源：`lab/ch22/webgpu-dual/web/src/fallback-switch.ts`（臂一产，`attachFallbackSwitch` 外接形态：能力检测+双轨选择+降级日志，宿主 API 面零改动）
- 边界依据：ch022-concept-precheck `shaderfx_switch_attachment_boundary`（挂开关=外层接入禁改宿主 API 面；ch21 接入仅作一行凭据）
- 留档惯例：沿 lab/ch20/ch21 records 制式；harness 过程件在 `_work/arm3-harness/`（run-output.txt 为运行实录）

## 一、全覆盖结构面（21 工程逐项登记）

| 工程 | 浏览器渲染面 | 渲染器入口点 | 模板接入点（外接落点） |
|---|---|---|---|
| ch01/scene-template | 有 | `src/main.ts:18` | 入口模块顶层，renderer 创建行外包 attachFallbackSwitch(entry) |
| ch02/first-mesh | 有 | `src/main.ts:13` | 同上（ch01 底座同形态） |
| ch03/normal-lab | 有 | `src/main.ts:10` | 同上 |
| ch04/uv-map | 有 | `src/main.ts:9` | 同上 |
| ch05/pbr-material | 有 | `src/main.ts:11` | 同上；renderer 供 PMREMGenerator IBL 消费，双轨渲染器同接口可换 |
| ch06/scene-graph | 有 | `src/main.ts:12` | 同上 |
| ch07/camera-rig | 有 | `src/main.ts:8` | 同上；renderer 为 CameraRig 组件输入（renderer.domElement） |
| ch08/alignment | 有 | `src/main.ts:10` | 同上；跨章直引 ch07/camera-rig 组件，接入只包本入口不动 ch07 |
| ch09/compress-lab | 有 | `src/main.ts:10` | 同上；loader-setup.ts:26 createLoaderChain 消费 renderer，跨章引 ch07 组件同 ch08 口径 |
| ch10/usd-roundtrip | **N/A** | 无 | 纯 Python/Blender 工具链（全目录零渲染器调用），无接入面，如实定 N/A |
| ch11/check-demo | **N/A** | 无 | 资产样本集（glb 样本+报告留档），无 web 工程，N/A |
| ch12/scene-lab | 有 | `src/main.ts:10` | 入口模块顶层 |
| ch13/param-family | **N/A** | 无 | 纯 Blender Geometry Nodes 工具链，N/A |
| ch14/cadquery-parts | 有 | `web/src/main.ts:23` | web/ 入口模块顶层（cadquery/ 为 Python 生成侧不接入） |
| ch15/ai-asset-flow | 有 | `web/src/main.ts:22` | web/ 入口模块顶层 |
| ch16/ai-refinery | 有 | `web/src/main.ts:28` | web/ 入口模块顶层 |
| ch17/splat-viewer | 有 | `src/main.ts:24` | 入口模块顶层；SparkRenderer 挂 WebGLRenderer 渲染循环（spark 2.4.0），非独立渲染器 |
| ch18/ai-texture-rig | 有 | `web/src/main.ts:34` | web/ 入口模块顶层 |
| ch19/llm-workflow | 有 | `scene/src/main.ts:11` | scene/ 入口；工厂函数形态（createRenderer/createCamera/…），接入点=createRenderer 工厂调用处外包 |
| ch20/animation-state | 有 | `web/src/main.ts:17`＋`web/src/main-real.ts:18`（双入口） | main() 函数体内 renderer 创建处外包，两入口同模板各接一次 |
| ch21/shader-fx | 有 | `web/src/main.ts:19` | **仅外层一行凭据**（见第四节）；composer.ts:68 只消费 renderer 不创建 |

统计：21 工程 = 18 有渲染面（合计 19 个入口点，ch20 双入口）+ 3 N/A（ch10/ch11/ch13，记录非缺席）。19 个入口点行号全部实读核验（harness 结构面断言 5 项 + grep 复核 14 项，零失配）。全部渲染面工程统一 `THREE.WebGLRenderer`，零工程用 WebGPURenderer；three 版本统一 0.187.0（ch17 另有 spark 2.4.0）。

## 二、实跑双轨抽样（4 工程，代表性覆盖：最小例/PBR 面/动画+glb/composer 最难例）

方法：外层 harness（`_work/arm3-harness/attach-probe.ts`）——结构面校验只读宿主入口实文件定位 renderer 创建行；行为冒烟用「宿主形态适配器」（复刻各工程入口对渲染器的消费形态）接臂一模板，注入探针跑两轨，宿主文件零改动。

| 工程 | 开关态 | 选轨结果 | 宿主消费验证 | 结论 |
|---|---|---|---|---|
| ch01/scene-template | 探针=WebGPU 就绪 | track=webgpu，日志「增强轨就绪，走 WebGPURenderer」 | setSize+domElement 交付（模板底座形态） | PASS |
| ch01/scene-template | 探针=navigator.gpu 不存在 | track=webgl2 自动降级，日志「回退开关：WebGPU 不可用…自动降级到 WebGLRenderer 基线轨」 | 同上，基线轨交付 | PASS |
| ch05/pbr-material | 就绪/不存在 | webgpu / webgl2 两态均正确选轨 | PMREM 消费形态适配器双轨通吃（renderer 同接口可换） | PASS×2 |
| ch20/animation-state | 就绪/不存在 | 两态正确（main.ts 与 main-real.ts 同形态各验一入口结构面） | animation-loop 消费交付；另跑宿主自带 `npm run selftest`＝12/12 全过 | PASS×2＋宿主自测全绿 |
| ch21/shader-fx | 就绪/不存在 | 两态正确 | orbit-controls+composer-chain 消费交付；宿主自带 `npm run selftest`＝16/16 全过 | PASS×2＋宿主自测全绿 |

harness 汇总：TOTAL 35 PASS 35 FAIL 0（exit=0；含每工程「外接不侵入宿主」键集前后相等断言、降级日志词面断言、结构面登记行核对）。实录：`_work/arm3-harness/run-output.txt`。

## 三、WebGPU 轨失败项如实留痕（不修宿主不硬凑）

- Node v24.15.0 环境实态：`navigator` 存在但 `navigator.gpu=undefined`；真实 `createTrackRenderer('webgpu')` 与 `createTrackRenderer('webgl2')` 均 `ReferenceError: document is not defined`（渲染器构建需浏览器 DOM/WebGL 上下文），原样留痕于 harness 实录。
- 判定：**浏览器渲染面（GPU 实渲）本环境不可测**，两态运行画面截图归 evidence_surface 截图环节（与臂一回执 pending 项一致）；本记录的「两轨结果」= 开关选轨/降级路径/宿主交付面验证，不是 GPU 实渲凭据。
- 自洽性：与 version_policy「主线保证 WebGLRenderer 回退可用」口径自洽——全书 19 个入口点现有形态本就是 WebGLRenderer（基线轨即现状），挂开关后基线轨行为零变化（外接不侵入断言保证）；WebGPU 轨为增强轨，属实验性内容，按 C082 口径标注实验性处理，本验收不为其出「生产可用」凭据。

## 四、ch21 特别边界凭据（一行）

shader-fx 挂开关仅作外层验证（第二节末行）＋本行凭据：ch28 回用绑定句在位未动——`chapters/chapter-021.md` L244「第 28 章数字孪生台的告警高亮直接回用，不重写」与 L266 章末带走件句、`lab/ch21/shader-fx/web/README.md:15`「组件 API 面（纯函数式接线，ch28 回用约束）」三处原样；本臂对 lab/ch21 内部零改动（宿主 selftest 16/16 复跑通过即旁证）。

## 五、登记面备注（如实记录）

- 派单卡猜测 ch14/ch19 为 N/A 候选：实查两者均有浏览器渲染面（ch14 web/ 渲染 CadQuery 产物 glb，ch19 scene/ 为可跑验收版），按代码证据登记为「有」。
- ch15/ch16 web/package.json 的 name 字段残留 `scene-template`（模板克隆未改名），不影响本验收，不改动（宿主零触碰）。
- ch08/ch09 跨章相对路径直引 ch07 组件：接入只包各自入口，ch07 组件 API 面不动，跨章依赖不受开关影响。
