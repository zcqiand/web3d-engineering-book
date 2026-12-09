# 第 17 章重建产出检查记录（bonsai）

> 参照性检查：红线口径沿用第 11 章质检红线，本文只记录本集实测值与核对
> 结论，**不重立、不改写任何红线数值**。所有数字抄自
> `chapters/_work/receipts-ch017/train-bonsai.json`（训练回执），零自造。

## 检查项与实测值

| 检查项 | 本集实测值 | 核对方式 | 结论 |
|---|---|---|---|
| splat 总数 | 1,215,607 | 回执值与查看器端 `packedSplats.numSplats` 运行时双读数一致（splat-viewer 实测同值） | 通过 |
| PSNR | 30.127 | 训练回执 eval@6999（test_split every=8 汇报口径） | 通过 |
| SSIM | 0.9335 | 同上 | 通过 |
| LPIPS | 0.142 | 同上 | 通过 |
| PLY 字段 | 62 字段全有限（INRIA 标准：x/y/z/nx/ny/nz/f_dc_0..2/f_rest_0..44/opacity/scale_0..2/rot_0..3，normals 置零） | 训练回执：62 字段零缺失、payload 字节数精确吻合（62×4×n）、xyz 有限性全查通过 | 通过 |
| 文件体积 | 301,472,145 字节（约 301 MB） | 回执值 = 盘上实测 = 查看器加载字节数，三方一致 | 通过 |
| 训练规模 | 7k iters，训练本体 8.3 分钟（tqdm 终值 7000/7000，~15.5 it/s 稳态） | train-run.log | 通过 |

## 查看器端接入复核（本臂实测，2026-12-08）

- 查看器运行时 splat 计数 = **1,215,607**，与训练回执精确一致（无截断、无丢弃）。
- 加载耗时约 1.1-1.7 秒（本地 dev 服务，301 MB 整文件下载+解析）。
- 三步截图留档：`lab/ch17/splat-viewer/screenshots/`（bonsai-load = 加载中
  HUD 实况、bonsai-render = 整树渲染成立、bonsai-orbit = 轨道交互后）。
- 渲染环境：真实 GPU headless（Chrome 新无头，ANGLE D3D11，Intel UHD 630），
  非 SwiftShader 软件渲染。

## 数据集出处与许可现状

数据集出处与许可现状：bonsai 场景来自 Mip-NeRF 360（Barron et al., CVPR
2022，官方 GCS bucket 单场景包），官方渠道无明示许可条款——本书只跑算法
实验、不复制原图作为插图，引用以论文 BibTeX 为准。

## 产物清单

| 产物 | 路径 |
|---|---|
| 训练回执 | `chapters/_work/receipts-ch017/train-bonsai.json` |
| 最终 PLY（62 字段） | `chapters/_work/ch017-data/bonsai-train/bonsai_7k.ply` |
| 查看器工程 | `code/web3d-engineering-book/lab/ch17/splat-viewer/` |
| 查看器内副本 | `lab/ch17/splat-viewer/public/assets/splats/bonsai_7k.ply`（临时区大件，随书仓 .gitignore 已排除，源件在 chapters/_work） |
| 三步截图 | `lab/ch17/splat-viewer/screenshots/bonsai-{load,render,orbit}.png` |
