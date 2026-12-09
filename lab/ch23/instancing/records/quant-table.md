# 表 23-N Draw Call 收益量化表（arm2 无头浏览器实测回填版）

同一场景、同一机位、同一光照，三态分别经 `web/index.html?mode=baseline|instanced|batched` 加载；
读数取自页面 `window.__ch23Readings`（Draw Call 数=首帧后渲染统计计数，帧率=2 秒窗帧计数折算），
原始输出逐条对照 `records/perf-run.txt`（指标名+数值+单位+环境注一行）。

| 指标 | 改造前（baseline） | 改造后（instanced） | 改造后（batched） |
| ---- | ------------------ | ------------------- | ----------------- |
| Draw Call 数 | 754 次/帧 | 2 次/帧 | 2 次/帧 |
| 帧率 | 31 fps | 31 fps | 31 fps |
| 备注 | 千份独立 Mesh | 一份网格千份实例 | 一个批次绘制对象 |

运行环境注：Windows 11 台式机 + Chrome 158 无头（HeadlessChrome/158.0.0.0，SwiftShader 软件渲染）+ 1280x720 + three@0.187.0 锁定基线口径；同机同场景同机位同批实测。帧率为软件渲染实测值，不代表实机 GPU 性能；三态帧率持平系软件渲染下 CPU 端提交开销不构成瓶颈，如实记录。baseline 态 Draw Call 数 754 为 1000 份 Mesh 视锥剔除后的实绘计数。
