# quality-gate-demo：质检流水线消费端演示

消费端演示工程：以**使用方**身份接入 `asset-pipeline-scripts/quality-gate`
（双引擎资产质检流水线），对自带样本库全量执行全链核验，产出统一 schema
（quality-gate/report@1.0）报告双件与运行回执，并示范一条 AI 谱面疑似项
的修复报告成文制式。本工程不改流水线任何代码与配置——引擎目录的
config/checks.json、报告 schema、谱面项名均为上游契约，消费端只读。

## 目录结构

```
quality-gate-demo/
├── README.md                 # 本文件
├── run_gate.py               # 全链运行脚本（双引擎：规则 + AI 辅助）
├── tools/
│   └── make_defects.py       # 程序化构造缺陷样本（纯 stdlib，真 GLB 字节）
├── assets/                   # 样本库（6 件，构成见下表）
├── reports/
│   ├── quality-report.json   # 流水线报告（quality-gate/report@1.0）
│   ├── quality-report.md     # 报告 markdown 同源双件
│   └── repair-sample.md      # 修复报告实例（位置/读数/谱面项/建议 四段）
├── records/
│   ├── run-full.txt          # 运行回执（逐文件判定行+汇总行+退出码语义注记）
│   └── repair-sample-note.txt # 该样本复检对照注记（精修不在本工程范围）
└── _work/                    # 过程件（不入库）：启用 AI 引擎的运行配置等
```

## 运行方法

```bash
# 1. 缺陷样本由脚本程序化构造（已入库；重建样本库时执行）
python tools/make_defects.py
# 2. 全链运行：样本库全量 → 规则引擎 + AI 辅助引擎 → 报告双件 + 运行回执
python run_gate.py
```

依赖：Python 3 标准库，零第三方依赖，CI 无头可跑。

## 消费方式（跨仓相对路径 sys.path 注入）

本 demo 在 web3d-engineering-book 仓内（`lab/ch27/`），被消费的
quality-gate 在 asset-pipeline-scripts 仓（同属随书代码区 `code/` 下的
**独立目录**）——跨仓消费，路径约定为「向上定位同级 code/ 仓」：
`run_gate.py` 从自身位置向上逐级查找 `asset-pipeline-scripts/quality-gate`，
命中后 `sys.path.insert` 注入，直接 `from qg import pipeline, rules` 复用其
`run_pipeline` 全链入口（`import asset_check` 的权威件引入由 qg 包内部按
自身相对位置完成，消费端不感知）。

双引擎开启方式：AI 引擎受配置 `engine.ai_engine.enabled` 控制（缺省
false）。消费端不改引擎目录的 checks.json——运行时读缺省配置、内存中置
enabled=true，启用版配置落 `_work/checks-ai-on.json`（过程件不入库）。

## 样本库构成（来源三栏）

| 文件 | 来源 | 说明 |
| --- | --- | --- |
| prop-crate-a.glb | ch11 样本 | 复制自 `lab/ch11/check-demo/assets/`，PASS 基准件 |
| prop-statue-b.glb | ch11 样本 | 同上；运行中真实触发「面数超标」AI 谱面项与面数/贴图 WARN |
| prop-ruin-c.glb | ch11 样本 | 同上；ch11 原生反面教材，四项规则全 FAIL |
| defect-degenerate.glb | 程序化构造缺陷件 | `tools/make_defects.py` 生成：三点共线零面积退化三角形（破面 SUSPECT，一件一缺陷） |
| defect-nonmanifold.glb | 程序化构造缺陷件 | 同上：三个面共用一条边（非流形 SUSPECT，一件一缺陷） |
| defect-texdangling.glb | 程序化构造缺陷件 | 同上：image 引用外链文件缺失（贴图缺失 SUSPECT；规则引擎同步出贴图尺寸 WARN，属预期） |

第三栏（ch15-ch16 复用件）：开产前已盘查
`lab/ch15/ai-asset-flow/assets/`（gen-tier-a/b、robot-tier-a/b 为生成产物）
与 `lab/ch16/ai-refinery/_work/`（cleaned-high 等为精修产物）——均为
生成/精修**输出**，无现成缺陷构造件可复用，故三件缺陷样本走程序化构造
（构造形制沿 quality-gate/selftest.py 的 build_glb/pack_geometry，
构造后已实跑流水线验证检测器逐件出项）。

## 退出码语义（重要区分）

`run_gate.py` 的退出码与流水线判级码**刻意分离**：

- **run_gate.py 退出码** = 流水线是否执行成功（0=报告与回执落盘成功，
  2=执行失败）。样本库全量跑完 exit 0 表示「核验已完整执行」。
- **流水线判级码**（`summary.exit_code`，asset_check 约定：0=全部通过；
  1=仅警告级；2=任一阻断级）= 资产质量口径，写入
  `reports/quality-report.json` 与 `records/run-full.txt`。本样本库按设计
  含缺陷件，判级 2 属预期。

即：执行成功 ≠ 全部资产 PASS。CI 若以本 demo 为模板，两码各取所需。
