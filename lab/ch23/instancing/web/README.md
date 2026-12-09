# lab/ch23/instancing

千级重复物件（千棵树级）改造实测工程：基线 / InstancedMesh / 合批三态对照，Draw Call 与帧率取数。

## 运行

```bash
cd web
npm run dev        # 开发态；三态经 URL 参数切换：
#   http://localhost:5173/?mode=baseline
#   http://localhost:5173/?mode=instanced
#   http://localhost:5173/?mode=batched
npm run build      # 构建验收（回执落 records/build.txt）
npm run selftest   # Node 自测桩件（回执落 web/selftest-result.txt）
npm run smoke      # 源级纪律机检（回执落 records/smoke.txt）
```

## 模块

| 文件 | 职责 |
| ---- | ---- |
| `src/baseline-scene.ts` | 基线形态：同网格同材质多份独立 Mesh；共享舞台（机位/光照/排布确定性种子） |
| `src/perf-meter.ts` | 性能测量：Draw Call 计数读数 + 2 秒帧率窗；读数=指标名/数值/单位三件套 |
| `src/instanced-forest.ts` | 改造组件：`createInstancedMesh({geometry, material, transforms})` → InstancedMesh（API 面从简稳定，供第 26 章地形沙盘散布直接回用） |
| `src/batched-merge.ts` | 合批对照：`createBatchedMesh(...)` → BatchedMesh（three 实态导出已核；实态不可用时降级手动合并并注记） |
| `src/main.ts` | 入口：`?mode=` 三态加载；读数完成后写 `window.__ch23Readings` 供无头浏览器抓取 |
| `src/selftest.ts` | Node 自测（物件数守恒/实例数守恒/API 面/合批构造/读数形态/帧率桩件） |

## 约定

- 物件数常量 `TREE_COUNT=1000` 可调；调整后三态同批重测。
- 公平性：三态共用同一份确定性排布、同一机位、同一光照、同一测量口径。
- 量化表模板在 `records/quant-table.template.md`，数值由实测回填，本仓不预填。
