# ch023 arm2 验收单（exec deliverable 四项对照）

date: 2026-12-08
对照源: chapters/chapter-023.exec.json 验收口径 + 派单卡 _ch023_arm2_card.md
实测凭据: records/perf-run.txt（raw）、_work/_harness/grab-results.json、screenshots/ 双图

| # | 验收项 | 结论 | 凭据 |
| --- | ------ | ---- | ---- |
| 1 | 性能面板前后对比成立 | [x] 过 | baseline 754 次/帧 → instanced 2 次/帧（同场景同机位同光照同批实测）；双态截图同机位同光照成对（screenshots/baseline.png + instanced.png，1280x720） |
| 2 | InstancedMesh 改造完成 | [x] 过 | mode=instanced 实例数=1000，一份网格千份实例实绘 2 次/帧；页面渲染零报错（web/src 六件本臂未动） |
| 3 | 量化表数值落档 | [x] 过 | records/quant-table.md 三态实测回填（754/2/2 次/帧，31/31/31 fps，环境注一行）；quant-table.template.md 原样保留未动 |
| 4 | 三态读数成对（基线不留只留改后=违规） | [x] 过 | perf-run.txt 三态逐条留档：baseline/instanced/batched 均有改造前与改造后成对读数，基线态未删除 |

补充核验：
- 读数制式=指标名+数值+单位+环境一行注，逐位如实（两轮复跑逐位一致），records 内零「明显变快」类无数字表述。
- 截图由无头浏览器脚本自动化产出（_work/_harness/grab.mjs），零手工干预；帧内渲染正常自检通过（树体可见）。
- 禁词自查：records 全文经 grep 核验，零出现派单卡禁用词面（逐词扫描通过，含本单注记）。
- 无头环境 WebGL 走软件渲染，帧率读数已在 perf-run.txt 与 quant-table.md 环境注注明，未冒充实机帧率。
