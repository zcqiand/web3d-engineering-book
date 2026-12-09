# twin-panel：数据驱动的轻量孪生面板

面板工程定位：数据驱动的轻量孪生面板——数字孪生的轻量形态，以三维面板
映射物理工位状态（状态着色 / 告警高亮 / 视角聚焦）。工程组织按
「数据映射 → 视觉分级 → 交互联动」三层解耦：换一套数据源，面板机制
原样迁移到其他状态场景。数据源与机制解耦是本工程的结构件，不是实现细节。

## 数据源诚实声明

本工程的数据源为**脚本生成的模拟工位状态流，非真实产线数据**，
不含任何现场采集断言。模拟流由 `src/ingestion/mock-stream.js`
按固定种子生成（时间驱动翻转、同时间入参同快照），只用于驱动
映射机制与联动行为的验证。接入真实数据源属工程侧替换：
只需替换 `stateAt` 的供给面，下游契约与消费模块零改动。

## 状态映射契约（全工程唯一数据结构口径）

`src/ingestion/schema.js` 为两段式契约件：状态枚举 → 视觉档位 → 动作
三元结构，全工程后续模块（视觉分级 / 交互联动 / 场景装配）一律消费
此契约，**不得另立数据结构**：

| 状态枚举 | 视觉档位 | 动作 |
| --- | --- | --- |
| normal | calm | none |
| warning | alert | highlight |
| critical | alarm | highlight_focus |

枚举外取值经 `resolveStatus` 返回 null，消费方必须视为契约违例，
不得静默降级。

## 目录结构

```text
twin-panel/
├── README.md                        # 本文件
├── package.json                     # lab 族制式（three 0.187.0 / vite / selftest）
├── tsconfig.json / vite.config.ts   # 构建口径（root=web，产物出 ../dist 不入库）
├── web/
│   └── index.html                   # 挂载页（#app 容器 + HUD 双行读数）
├── src/
│   ├── main.js                      # 全链装配（createPanelChain 纯状态面 + startPanel 挂载页）
│   ├── ingestion/                   # 数据接入模块
│   │   ├── schema.js                # 状态映射契约（三元结构，纯数据件）
│   │   └── mock-stream.js           # 模拟工位状态流生成器（确定性，纯逻辑）
│   ├── grading/                     # 视觉分级模块
│   │   ├── tier-uniforms.ts         # 档位→uniform 取值表（三组色值为本工程自定配置）
│   │   ├── highlight.js             # 告警高亮接线（shader-fx 原样挂载/就地分级/卸载还原）
│   │   ├── postfx.js                # 后处理链接入（三级链序原样 + 泛光档位参数面）
│   │   └── dispose.js               # 释放登记面（卸载一律委托组件自带 dispose）
│   ├── interaction/                 # 交互联动模块
│   │   ├── focus-trigger.ts         # 触发裁定纯函数（pickFocusTargets/requestFocus）
│   │   └── focus.js                 # 触发层（事件监听+目标解析+组件调用与节流）
│   └── scene/
│       └── panel-scene.ts           # 工位网格布局 + 状态档位着色接线 + 显存预算口径注释
├── test/
│   ├── selftest.js                  # 自测 53 项（A-H 八组，见下「自测覆盖」）
│   └── ts-resolve-loader.mjs        # Node 直跑 TS 的扩展名补全 loader（复用件 bundler 口径导入适配）
├── records/                         # 实测留档（run-full 回执 / 验收执行记录）
├── shots/                           # 运行画面凭据（软件实拍·自动化截图）
└── _work/                           # 过程件（不入库）
```

## 跨章复用件登记

两组件的挂载均为原样接入、算法与源码零改动（import 路径即复用凭据，
组件文件零改动）：

- **camera-rig**（第 7 章组件，`lab/ch07/camera-rig/src/camera-rig.ts`）：
  取景算法唯一实现位，本工程只写触发逻辑（告警事件 → 目标工位 → 组件调用），
  `frameObject` 一次调用完成取景；消费面见 `src/interaction/`。
- **shader-fx**（第 21 章组件，`lab/ch21/shader-fx/web/src/`）：告警高亮
  原样挂载（attachScanFx），GLSL 源码零新增（selftest E1 机检在案），分级差异
  只落在 uniform 配置面（uBaseColor/uEdgeColor/uScanColor 三组色值 + 泛光强度
  为本工程自定配置，沿用的是组件机制不是色值）；后处理链三级链序
  （RenderPass→UnrealBloomPass→OutputPass）原样接入不重组（composer.ts 原样透传）。
- **dispose 纪律**（第 24 章）：特效句柄卸载即还原原材质、显存随卸载归还，
  释放管理器口径直接沿用（管理器本体零重写，登记接线见 `src/grading/dispose.js`；
  本工程为渲染应用，属必消费场景）。
- **three 实例去重**：跨工程复用要求 three 类实例唯一（instanceof 判型），
  本工程与 ch07 仓的 `node_modules/three` 均为 junction，指向
  `lab/ch21/shader-fx/web/node_modules/three`（同 0.187.0 单副本）；重装依赖后
  需重做两条 junction（`mklink /J <仓>/node_modules/three <ch21 三副本路径>`），
  否则挂载与取景的跨工程判型失灵。

## 自测覆盖

`node test/selftest.js`（纯 Node，无浏览器无 WebGL）53 项分八组：
A 组 schema 三元结构（7）/ B 组翻转确定性（7）/ C 组枚举封闭性（3）/
D 组高亮挂载-分级-卸载-还原（9）/ E 组 GLSL 零新增机检与三级链序（5）/
F 组触发目标解析（6）/ G 组聚焦 director 节流与组件实效（8）/
H 组全链装配与 dispose 退出（8）。复用件内部无扩展名相对导入经
`test/ts-resolve-loader.mjs` 适配，src 侧零改动。

## 显存预算口径

预算编制方法唯一权威 = 第 24 章表 24-1，本工程直接填用不复算：
资产族逐项估算（贴图项按宽×高×每像素字节×mipmap 系数×数量，
几何项按顶点数×每顶点 32 字节），整数 MB 零小数，合计约 33 MB
（估算值）。明细口径注释见 `src/scene/panel-scene.ts`；
实测读数落 `records/` 留档（四件套制式：指标名/数值/单位/环境注），
估算与实测两类数字分列、互不顶替。

## 复现两步

```bash
npm run selftest   # 第一步：纯 Node 自测 53 项（exit 0 = 全过，无浏览器无 WebGL）
npm run dev        # 第二步：起挂载页（vite），浏览器开 http://localhost:5173 看全链运行
```

构建与产物核验（可选）：`npm run build` 出 `../dist`（不入库），
任一静态服务指向 dist 即可复跑实测链（制式见 `records/run-full.txt` 头注）。
依赖重装后记得补 three 副本 junction（见「跨章复用件登记」末条）。
