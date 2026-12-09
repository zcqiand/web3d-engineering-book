# ch29 上线验收清单执行记录（deploy-lab 侧，甲3 臂）

date: 2026-12-09
环境注: 本地模拟「线上」面（R8 诚实口径）——静态托管 serve.mjs
（127.0.0.1:5329）+ 脚本生成的模拟访客指标流；非真实产线，读数不代表
生产环境结论。Python 3.11.7 / node v24.15.0 / Windows 11。
执行面: build-pipeline 全链三轮（Run A/A2/B）+ fallback_gate 正反两路 +
serve/collect 三轮采集 + 双侧 selftest 复跑（全真实跑，留档
build-pipeline/records/rehearsal-full.txt 与本仓 records/rehearsal-walkthrough.md）。
制式: 沿 ch25/ch27/ch28 验收清单体例，四段分组（构建/校验/集成/监控），
逐项 = 判据 + 实测读数或核验动作 + 过/不过。

## 一、构建段

1. **提交收集入队**
   判据: 资产路径+版本号入队成队列，路径不存在即门前拦截（阻断级）。
   核验: Run A 回执 submit 段 queued=1、assets 落暂存样本绝对路径、
   version=v29-rehearsal-01、missing 空、blocking=false；Run B 同构入队 1 件。
   判定: **过**。锚: rehearsal-full.txt [2][4]。

2. **质检段双组件接线（复用 asset-check / quality-gate，零改写）**
   判据: 两组件各走一条命令、各回一个退出码（ch11 三档接口位）；任一回 2
   即门禁阻断；质检报告双件落盘。
   核验: Run A 实测 asset-check 退出码 0 / quality-gate 判级退出码 0，
   报告汇总「共 1 件，合格 1」双侧一致；Run B 实测双 2。
   判定: **过**。锚: output/runs/20261210-rehearsal-runA/ 双报告 + runB 回执。

3. **压缩段（复用 compress-pipeline，参数面接入）**
   判据: 全走组件既有 --input/--scheme 参数面，产物落输入资产旁；
   选型回指第 9 章压缩取舍矩阵，零新写压缩逻辑。
   核验: Run A 产物 1 件 prop-crate-a-baseline.glb（18300 bytes，源 18652，
   scheme=baseline）；Run B 被拦截后零产物（defect 暂存目录实测无 -baseline.glb）。
   判定: **过**。锚: runA artifact-manifest.json + runB 目录清单。

4. **统一退出码表达（CI 门禁接入形态：一条命令、一个退出码）**
   判据: 0=四段全过 / 1=仅警告级 / 2=任一阻断级（沿 asset-check 三档，
   零另立口径）；零平台绑定。
   核验: Run A exit 0、Run B exit 2（真实跑）；selftest 复跑 29/29 exit 0
   （含 intercept-exit-2 / intercept-compress-skipped / intercept-no-artifacts
   拦截断言）。
   判定: **过**。锚: rehearsal-full.txt [0][2][4]。

## 二、校验段

5. **版本号登记**
   判据: 过质检段的资产才进登记；登记含版本号/日期/逐件指纹/gate 凭据。
   核验: records/version-registry.json 实测 records=2 条
   （v29-rehearsal-01/-02，date 2026-12-09，各 assets keys=2，
   gate={'stage':'verify','manifest':True}），追加制无覆写。
   判定: **过**。锚: rehearsal-full.txt [3] 登记文件核验段。

6. **版本回归核对（变更前后指纹分拣）**
   判据: 回归比对按 changed/added/removed/unchanged 四类分拣；同件二轮
   应判 unchanged。
   实测（首判 2026-12-09 上午轮）: Run A2 回归分拣 added=2 / changed=0 /
   removed=0 / unchanged=0（预期 unchanged=2）。
   根因: 编排层读登记一侧取顶层 assets 键，登记文件实为追加制 records
   数组，上一轮指纹恒取空 → 分拣对上一轮不生效；version_registry 模块
   本体行为正确（selftest 模块级断言过，未覆盖编排层经登记文件回路）。
   复跑补验（2026-12-09 07:00，协调方 RERUN 指令，修复臂已闭合缺陷）:
   stage_verify 改按登记追加制数组取上一条记录基准（首轮如实判首建）；
   selftest 补 4 条登记回路用例复跑 33/33 exit 0；同一样本绝对路径连跑
   v29-rehearsal-05/-06 两轮，回执实测 exit 0、ac=0/qg=0、回归分拣
   unchanged=2/added=0/changed=0 两轮一致，登记谱系追加至 6 条
   （v29-rehearsal-01…-06，追加制零覆写）。
   附记（口径事故，如实留痕）: 第一遍复跑（-03/-04）误用相对路径 --out，
   quality-gate 子进程 cwd 在组件仓致报告写偏+FileNotFoundError 退 1——
   该两轮 manifest 回归分拣已判对（unchanged=2）且登记已追加，仅报告
   五件缺双件；--out 绝对路径口径已入回执 [7]。
   判定: **过**（首判不过的缺陷已闭合，复跑读数为凭）。
   锚: rehearsal-full.txt [3][7]。

7. **回退开关双轨校验接线（IOU-4 第三处）**
   判据: 词面同形+口径同源（回指 ch22 模板，模板本体零触）；词面齐备判
   过，任一缺失判不过（阻断级）。
   核验: 正样本=ch22 webgpu-dual/web/src 只读扫描，6 文件词面齐备，
   exit 0；反样本=无词面 bundle，六族词面+模板接入名全数缺失，exit 2；
   链内（Run A）未传 --dist 按设计跳过，manifest 诚实注记 checked=false
   findings=["未提供构建产物目录，双轨校验跳过"]。
   判定: **过**（正反两路径均实测；链内跳过已注记）。
   锚: rehearsal-full.txt [5]。

## 三、集成段

8. **部署对象集成（ch28 twin-panel 构建产物）**
   判据: 集成的就是 twin-panel 在盘 dist/（vite build 链原样产出），
   面板源码零触碰、dist/ 再生成零触碰，托管面只换入口服务方式。
   核验: serve.mjs 起服 127.0.0.1:5329 → GET / HTTP 200（641 bytes），
   页面含 twin-panel/孪生 挂载面；本臂零写入 ch28/twin-panel/。
   判定: **过**。锚: walkthrough 时间线 06:53:0x 行 + deploy.config.json。

9. **越界路径守门**
   判据: 托管面拒绝服务根目录之外的路径。
   核验: --path-as-is 请求 /../package.json → HTTP 403。
   判定: **过**。锚: walkthrough 时间线。

10. **deploy-lab 自测复跑**
    判据: 集成断言+采集触发/不触发两路径断言全过 exit 0。
    核验: node test/selftest.mjs 复跑 pass=28 fail=0，exit 0（06:53:21）。
    判定: **过**。锚: walkthrough 时间线末段。

## 四、监控段

11. **指标采集四件套（口径回指 ch23）**
    判据: 每条读数按指标名/数值/单位/环境注记四样留档；采集机制零重讲。
    核验: 正式阈值采集 12 样本 × 3 项（帧率 fps / 帧耗时 毫秒 /
    首屏耗时 毫秒），36 条读数逐条带环境注记，exit 0、零告警（全在
    阈值内：帧率≥24 / 帧耗时≤50 / 首屏≤1500，配置面自定值）。
    判定: **过**。锚: collect 正式轮输出（walkthrough 引 rehearsal-full.txt [6]）。

12. **阈值告警触发**
    判据: 越阈值指标流触发告警事件留档；告警阈值=本章配置面自定值，
    非权威口径；触发/不触发双路径。
    核验: 演示阈值配置（复用甲2 _work/alert-demo-thresholds.json，帧率
    阈值 40 fps）真实跑 → 告警 12 笔逐条留档，exit 0；同轮正式配置零告警
    构成不触发对照。甲2 records/alert-demo.txt 已有一笔，本臂为全链演练
    语境另跑一笔（配置复用、执行独立）。
    判定: **过**。锚: collect 告警轮输出。

13. **数据面诚实口径（R8）**
    判据: 指标流为脚本生成的模拟访客数据，逐条读数自带环境注记，零真实
    生产流量断言；固定种子确定性可复跑。
    核验: 36 条读数注记逐条在案（「模拟访客数据…非真实访客数据」）；
    seed 20261209 序列与甲2 alert-demo.txt 逐值一致（26.2/28.9/27.1/
    32.7 fps…）=同种子同序列复跑自证；seed 20261210 另立新序列零漂移混用。
    判定: **过**。锚: walkthrough 走查要点 + rehearsal-full.txt [6]。

## 汇总

13 项：13 过 0 不过（终态）。
第 6 项（版本回归分拣）首判不过——甲1 编排层读登记缺陷，回报协调方后
由修复臂闭合；2026-12-09 07:00 复跑补验（同一样本 v29-rehearsal-05/-06
绝对路径连跑两轮，unchanged=2 两轮一致，selftest 33/33 含 loopback 四例）
改判**过**。其余 12 项未受修复影响，复用首轮回执（Run A/A2/B、
fallback_gate 正反、serve/collect 三轮、双侧 selftest 复跑读数均原样有效）。
验收门「四段全过零不过项」已满足。
