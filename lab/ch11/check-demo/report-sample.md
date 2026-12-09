# check-demo 全量跑分报告（样例）

对 `assets/` 三档样本逐项核验质检红线（面数/命名/贴图尺寸/材质完整性）的实跑输出。

复现命令（仓库根 `code/` 下执行）：

```bash
python asset-pipeline-scripts/asset-check/asset_check.py \
    web3d-engineering-book/lab/ch11/check-demo/assets \
    --report web3d-engineering-book/lab/ch11/check-demo/report-sample.json
```

实跑输出（逐项判定+汇总）：

```
[prop-crate-a.glb]
  面数     PASS —— 三角面数实测 12（警告线 30000，阻断线 50000）
  命名     PASS —— 文件名与节点/网格/材质共 4 个名称均符合小写连字符风格
  贴图尺寸   PASS —— crate-texture 1024×1024
  材质完整性  PASS —— 1 个网格图元全部挂接有效材质且基础色通道有值
  判定：合格（零阻断零警告）
[prop-ruin-c.glb]
  面数     FAIL —— 三角面数实测 80012，超过阻断线 50000
  命名     FAIL —— 5 个名称不合小写连字符风格：节点名「Ruin_Post」、节点名「Ruin_Wall」、网格名「Ruin_Post」、网格名「Ruin_Wall」、材质名「Ruin_Base」
  贴图尺寸   FAIL —— ruin-texture 4096×4096 单边超过上限 2048
  材质完整性  FAIL —— 1/2 个网格图元材质完整性不达标：Ruin_Post 第 0 个图元未挂接材质
  判定：阻断级（不可入库）
[prop-statue-b.glb]
  面数     WARN —— 三角面数实测 34848，落在警告区间（30000，50000]，可入库须整改
  命名     PASS —— 文件名与节点/网格/材质共 4 个名称均符合小写连字符风格
  贴图尺寸   WARN —— statue-texture 1536×1536 边长不是 2 的幂
  材质完整性  PASS —— 1 个网格图元全部挂接有效材质且基础色通道有值
  判定：警告级（可入库须整改）

汇总：共 3 件，合格 1，警告级 1，阻断级 1；退出码 2
```

同内容结构化版本见 `report-sample.json`（含阈值快照，机器可读）。

三档与两级分级的映射：三档是样本集的分档，判级仍只有两级——
合格=零阻断零警告（退出码 0）；踩线=触发警告级，可入库须整改（退出码 1）；
违规=触发阻断级，不可入库（退出码 2）。全目录跑分因含违规件，整体退出码为 2。
