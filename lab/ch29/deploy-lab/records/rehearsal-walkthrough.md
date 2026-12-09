# ch29 全程演练走查记录（deploy-lab 侧，甲3 臂）

date: 2026-12-09（机器本地时区 +0800）
臂别: StepB 甲3（全程演练回执 + 四段验收清单执行记录）
预判时长: 25 分钟
环境注（R8 诚实口径）: 全程演练为本地模拟「线上」面——静态托管（serve.mjs，
127.0.0.1:5329）+ 脚本生成的模拟访客指标流；非真实产线，读数不代表生产
环境结论；监控数据不含任何真实访客数据断言。
演练记录双仓同源: build-pipeline 侧全链回执 = code/asset-pipeline-scripts/
build-pipeline/records/rehearsal-full.txt；本文件与 acceptance.md 为
deploy-lab 侧走查面，两仓记录同源同一枚样本。

## 演练样本身份（一枚资产贯穿全链，交接契约兑现）

- 资产: prop-crate-a.glb（ch27 样本库在盘资产，复用零新产）
- 源路径: code/web3d-engineering-book/lab/ch27/quality-gate-demo/assets/prop-crate-a.glb
- sha256: 10796f5489173848a87875a00f2af9dba5d0ce3c6040e4114ccb2209e84c26e4（18652 bytes）
- 演练暂存副本: 本仓 _work/rehearsal/sample/prop-crate-a.glb（字节级同一件，
  sha256 与源一致，见 rehearsal-full.txt [1]）
- 版本号全链同源: v29-rehearsal-01（首轮）/ v29-rehearsal-02（回归第二轮）
- 拦截演示件: 同一样本注入命名缺陷标记（节点名「Bad Node」，命名红线），
  _work/rehearsal/defect/prop-crate-a-defect.glb——与主线同一资产线，非第二样本

## 时间线与每段退出码（全部真实跑，禁美化）

| 时刻(+0800) | 动作 | 命令 | 退出码 | 留档 |
| --- | --- | --- | --- | --- |
| 06:52:06 前 | selftest 复跑 | python -X utf8 test/selftest.py（build-pipeline） | 0（29/29） | rehearsal-full.txt [0] |
| 06:52:06 | 样本暂存+缺陷注入 | cp + GLB JSON 改名脚本（_work 过程件） | 0 | sha256 双侧一致；asset-check 预检缺陷件=2 |
| 06:52:20 | Run A 全链正路径 | build_pipeline.py <样本> --version v29-rehearsal-01 --schemes baseline --registry records/version-registry.json | 0 | output/runs/20261210-rehearsal-runA/（receipt+manifest+双报告，5 件） |
| 06:52:35 | Run A2 回归第二轮 | 同上，--version v29-rehearsal-02 | 0（回归分拣缺陷在案） | output/runs/20261210-rehearsal-runA2/ + records/version-registry.json（2 条 records） |
| 06:52:36 | Run B 拦截路径 | build_pipeline.py <缺陷件> --version v29-defect | 2（两组件双 2，压缩/校验段 skipped） | output/runs/20261210-rehearsal-runB-intercept/（仅 4 件报告，零压缩产物） |
| 06:52:4x | 双轨校验接线实测 | fallback_gate.py <ch22 模板源（只读）> / <无词面 bundle> | 0 / 2 | rehearsal-full.txt [5] |
| 06:53:0x | 托管面起服 | npm run serve（DEPLOY_LAB_PORT=5329） | 常驻进程 | GET / → HTTP 200（641 bytes，页面含 twin-panel/孪生 挂载面）；越界路径 /../package.json → 403 |
| 06:53:1x | 监控采集·正式阈值 | npm run collect（默认 12 样本 seed 20261209） | 0 | 零告警（12 样本 × 3 项全在阈值内）；读数四件套逐条留档 |
| 06:53:1x | 监控采集·告警路径 | npm run collect --config _work/alert-demo-thresholds.json（复用甲2 演示阈值配置） | 0 | 告警 12 笔留档（帧率低于阈值 40 fps）；阈值=本章配置面自定值非权威口径 |
| 06:53:1x | 监控采集·演练种子 | node monitor/collect.mjs --samples 12 --seed 20261210 | 0 | 零告警；新种子新序列（确定性自证） |
| 06:53:21 | deploy-lab selftest 复跑 | node test/selftest.mjs | 0（pass=28 fail=0） | 甲2 records/selftest-run.txt 同口径 |
| 06:53:2x | 收服 | taskkill（PID 14064） | — | 复探连接拒绝=托管面已停 |
| 06:58:27 | RERUN：selftest 复跑（修复臂闭合 stage_verify 后） | python -X utf8 test/selftest.py（build-pipeline） | 0（33/33，含 loopback 四例） | rehearsal-full.txt [7] |
| 06:59:0x | RERUN 第一遍复跑（v29-rehearsal-03/-04） | 同上命令，但 --out 误用相对路径 | 1（quality-gate 段 FileNotFoundError，回执 tail 留痕） | output/runs/20261210-rehearsal-rerun03、04/；事故口径与本臂修正见 rehearsal-full.txt [7]（--out 须绝对路径） |
| 07:00:05 | RERUN 第二遍复跑（v29-rehearsal-05/-06，绝对路径） | build_pipeline.py <同一样本> --registry records/version-registry.json | 0 / 0（两轮回归分拣 unchanged=2，登记追加至 6 条） | output/runs/20261210-rehearsal-rerun05、06/（报告五件齐）；验收第 6 项改判过 |

## 走查要点（集成消费面）

- 部署对象: lab/ch28/twin-panel 构建产物（dist/），面板源码零触碰、
  dist/ 再生成零触碰——托管面只换入口服务方式（deploy.config.json 凭据）。
- 资源释放沿部署对象自带纪律（IOU-6 一句沿用式，裁2；本臂零重讲）。
- 监控采集: 甲2 唯一新写组件原样消费；读数制式回指 ch23 四件套
  （指标名/数值/单位/环境注记），每条读数自带环境注记（模拟访客数据，
  非真实访客数据）。
- 确定性自证: seed 20261209 采集序列与甲2 records/alert-demo.txt 逐值
  一致（26.2/28.9/27.1/32.7 fps…），同种子同序列可复跑。

## 缺陷回报（甲1 侧，禁自改，提请协调方裁决）

版本回归核对在编排层读登记文件一侧存在缺陷：登记文件为追加制 records
数组，stage_verify 取顶层 assets 键作上一轮指纹，prev 指纹恒空 → 每轮
回归判全量 added（A2 实测 added=2/changed=0/unchanged=0）。登记面正常。
明细与实测读数见 build-pipeline/records/rehearsal-full.txt [3]；
acceptance.md 第 6 项按实测判不过。

## 汇总

全程演练完成：构建→质检→压缩→校验集成（Run A exit 0）→ 集成消费
（serve HTTP 200/越界 403）→ 监控采集与告警（采集 exit 0、告警 12 笔
留档）；拦截路径 exit 2 留档；双轨校验正反 0/2 留档。
RERUN 补验（2026-12-09 07:00）: stage_verify 修复臂闭合后，同一样本
绝对路径连跑 v29-rehearsal-05/-06 两轮 exit 0、回归分拣 unchanged=2
两轮一致，第 6 项改判过（相对路径事故笔如实留痕，见 rehearsal-full.txt [7]）。
四段验收终态: 13/13 零不过。
