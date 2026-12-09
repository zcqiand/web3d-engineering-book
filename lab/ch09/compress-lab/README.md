# compress-lab - 压缩产物加载验证工程（ch09）

消费端验证：加载 asset-pipeline-scripts 仓 compress-pipeline 流水线的五态产物，
同机位同光照渲染对照 + 下载/解码耗时实测打点 + 压缩感知面板。

## 运行

```bash
npm install
npm run setup-decoders   # 从 node_modules/three 复制解码器到 public/decoders/
npm run dev
```

资产前提：`public/assets/` 下需有五份同源产物（由 compress-pipeline 产出后复制落位，
命名 baseline.glb / draco.glb / ktx2.glb / meshopt.glb / combo.glb）。

产物与解码器均不入库（139MB 重媒体，见 .gitignore）：按 compress-pipeline
重跑压缩链再复制落位，解码器跑 `npm run setup-decoders` 再生。

## 变体

地址栏 `?variant=` 参数化（缺省 baseline），命名与流水线方案开关逐字一致：

| 取值 | 加载产物 | 说明 |
| :--- | :--- | :--- |
| baseline | baseline.glb | 未压缩基准件 |
| draco | draco.glb | Draco 几何压缩（KHR_draco_mesh_compression） |
| ktx2 | ktx2.glb | KTX2 贴图压缩（KHR_texture_basisu） |
| meshopt | meshopt.glb | meshopt 几何+缓冲压缩（EXT_meshopt_compression） |
| combo | combo.glb | Draco+KTX2 两级组合 |

面板逐项显示：文件体积、下载耗时（本地服务，仅作耗时参照）、解码耗时、三角形数、
贴图格式、文件携带的扩展——体积列与流水线 stats.mjs 同源可对账。

## 解码器说明

Draco / KTX2 解码器一律取 three 仓自带的 `examples/jsm/libs` 同仓文件
（draco/gltf 与 basis 目录），版本随 three@0.187.0 走，不另行拉取独立版本；
`public/decoders/` 是可再生产物，`npm run setup-decoders` 可随时还原。
meshopt 解码器经 `three/examples/jsm/libs/meshopt_decoder.module.js` 打包引入，无需落盘。

三个解码器无条件全部挂载：文件用不用某种压缩由文件自身决定，加载端按需取用；
缺了哪件解码器，对应压缩方案的文件会在面板报出解码失败原文——这正是
取舍矩阵「兼容面」一维的观察点。
