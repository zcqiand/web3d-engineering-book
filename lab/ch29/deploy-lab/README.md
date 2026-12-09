# deploy-lab：ch29 演练仓（部署对象集成面）

本仓是第 29 章上线闭环演练的集成面（StepB 甲2 臂交付）：把部署对象的
构建产物接入本地静态托管，配上监控采集脚本（指标采集 + 阈值告警）。
全程演练走查与四段验收清单的执行记录归甲3 臂，本仓只备好入口命令。

## 部署对象来源（ch28 L530 锚句兑现）

部署对象 = `lab/ch28/twin-panel`。第 28 章章末留了话（chapter-028.md L530
原文）：

> 这套孪生面板工程落 lab/ch28/twin-panel，第 29 章上线闭环直接取用它作
> 部署对象，构建与上线接入不再另起炉灶。

本仓兑现这句话：集成的就是 twin-panel 的在盘 dist/ 构建产物（vite build
链原样产出），**面板源码零触碰，dist/ 再生成零触碰**——托管面换的只是
入口处的服务方式，不动部署对象一件文件（凭据见 `deploy.config.json`）。

资源释放沿部署对象自带纪律（IOU-6 一句沿用式，裁2；twin-panel 已实现
dispose 面，本章零重讲）。

## 监控采集（本章唯一新写组件）

`monitor/collect.mjs`：指标采集 + 阈值告警。读数制式回指 ch23 四件套
（指标名/数值/单位/环境注记），机制零重讲；告警阈值读
`monitor/alert-thresholds.json`（**本章配置面自定值，非权威口径**）。

数据面诚实声明（R8）：指标流为脚本生成的模拟访客数据（固定种子、同种
子同序列），非真实访客数据，不含任何真实生产流量断言；接入真实指标源
只需替换 `nextSample` 供给面，判定与输出契约零改动。

## 目录结构

```text
deploy-lab/
├── README.md                        # 本文件
├── package.json                     # lab 族制式（零依赖，纯 Node 内置模块）
├── deploy.config.json               # 集成配置（部署对象来源锚句 + IOU-6 一句）
├── serve.mjs                        # 静态托管面（消费 dist/，越界路径守门）
├── monitor/
│   ├── alert-thresholds.json        # 告警阈值（配置面自定值，非权威口径）
│   └── collect.mjs                  # 监控采集脚本（本章唯一新写组件）
├── test/
│   └── selftest.mjs                 # 自测（A 集成面 / B 采集两路径 / C 词面纪律）
└── records/                         # 本臂自测回执留档
```

## 运行口径（一条命令各一事）

```bash
npm run selftest   # 自测：集成断言 + 采集触发/不触发两路径，全过 exit 0
npm run serve      # 起本地静态托管：http://127.0.0.1:5329/（端口可 DEPLOY_LAB_PORT 覆盖）
npm run collect    # 跑一轮监控采集（默认 12 枚样本；--samples/--seed/--config 可调）
```

零依赖声明：三件脚本只用 Node 内置模块，零 npm install，零新依赖
（沿 twin-panel node+three junction 仓制式的栈面，本仓连 three 都不用）。

## 演练走查入口（甲3 臂全程演练用）

```bash
cd lab/ch29/deploy-lab
npm run serve      # 先起托管面
npm run collect    # 再跑采集（另开终端；告警演示可换自定义阈值配置 --config）
```

两件入口就绪即演练走查就绪：托管面给出部署对象入口页，采集脚本给出
四件套读数与告警事件，走查回执落各自 records/（build-pipeline 侧回执
与走查记录同源同一枚样本，交接契约见 precheck structure_frozen_points[8]）。
