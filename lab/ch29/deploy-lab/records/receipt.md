# ch29 deploy-lab 甲2 臂自测回执

date: 2026-12-09（selftest 运行打印日期=机器本地时区 2026-12-08）
臂别: StepB 甲2（deploy-lab 集成面）
预判时长: 25 分钟

## 交付件清单（全部落 lab/ch29/deploy-lab/）

| # | 交付件 | 状态 | 凭据 |
| --- | ------ | ---- | ---- |
| 1 | 集成面 serve.mjs + deploy.config.json（dist/ 静态托管） | 已落 | A3-A13 全过；standalone 起服实跑 HTTP=200，页含 twin-panel 挂载 |
| 2 | 监控采集脚本 monitor/collect.mjs + alert-thresholds.json（本章唯一新写组件） | 已落 | B1-B13 全过；CLI 实跑 records/collect-run.txt |
| 3 | test/selftest.mjs（集成断言+采集两路径断言） | 已落 | exit 0，pass=28 fail=0（records/selftest-run.txt） |
| 4 | README.md（部署对象与演练口径登记） | 已落 | ch28 L530 锚回指 + IOU-6 一句 + 一条命令运行口径 + 甲3 演练入口 |
| 5 | records/（本臂自测回执） | 已落 | 本文件 + selftest-run.txt + collect-run.txt + alert-demo.txt |

## 硬约束自查

- twin-panel 源码零触碰：本臂全部写入仅落 lab/ch29/deploy-lab/ 与其 _work/，零写入 ch28/twin-panel/ 任何文件；dist/ 只读消费（serve_root 直指），再生成禁令遵守（零 build 调用）。
- build-pipeline 零触碰：零写入 code/asset-pipeline-scripts/。
- 本臂不做全程演练（甲3 面）：演练入口两命令已就绪并各自实跑验通（serve HTTP 200 / collect exit 0）。
- 词面纪律：C 组机检扫描本臂全部交付文件（.mjs/.json/.md/.txt，不含 records），禁词表（构建管线/性能监测/性能监控/降级开关/fallback 开关/卡点/层级/单字项/监测/本文实拍）零命中；注释面监控词形统一「监控采集/性能采集」。
- 零依赖：三件脚本纯 Node 内置模块，零 npm install，零新依赖（anti-obsolescence 面自证）。

## 口径登记

- 部署对象来源=lab/ch28/twin-panel（chapter-028.md L530 锚句，原文逐字落 deploy.config.json source_anchor_text）；面板源码与 dist/ 再生成零触碰。
- IOU-6 一句沿用式（裁2）已落三处集成面：deploy.config.json dispose_note / serve.mjs 头注与启动横幅 / README。
- 监控采集口径回指 ch23 四件套制式（指标名/数值/单位/环境注记）；告警阈值=本章配置面自定值非权威口径（配置文件 note 载明）。
- R8 诚实声明：数据面=脚本生成的模拟访客指标流（固定种子确定性），非真实访客数据；ENV_NOTE 随每条读数输出。
- 越界守门判例：WHATWG URL 解析器会归一化 %2e%2e，穿越判定必须在 decodeURIComponent 后的原始串上做（serve.mjs resolveRequestPath 先解码后裁决，A7/A13 双断言）。
- 坑记：Windows 下 selftest 用 process.exit 强杀会撞 libuv handle 收尾断言（exit 127），改 process.exitCode + 事件循环自然排空；fetch/undici keep-alive 空闲 socket 须 server.closeAllConnections 先断再 close。
