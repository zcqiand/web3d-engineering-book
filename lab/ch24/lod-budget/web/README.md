# lab/ch24/lod-budget

LOD 三档预算与释放实测工程：同资产高/中/低三档切换（距离阈值+滞回防抖）/异步按需加载（等待期过渡呈现）/dispose 释放管理（资产卸载钩子+泄漏对照）/显存预算表生成（估算公式唯一权威）。

## 运行

```bash
cd web
npm run dev        # 开发态；演示经 URL 参数切换：
#   http://localhost:5173/?mode=manual   滚轮推拉（默认）
#   http://localhost:5173/?mode=auto     自动推拉（覆盖三档全程）
#   http://localhost:5173/?dist=20       定距（供截图定机位）
npm run build      # 构建验收（回执落 records/build.txt）
npm run selftest   # Node 自测桩件（回执落 web/selftest-result.txt）
npm run smoke      # 源级纪律机检（回执落 records/smoke.txt）
```

## 模块

| 文件 | 职责 |
|------|------|
| `web/src/lod-controller.ts` | LOD 三级切换控制器：high/mid/low 判档 + 滞回防抖（进退档阈值错开），纯逻辑可自测 |
| `web/src/async-loader.ts` | 按需拉取加载器：在途去重、等待期旧档在屏、加载/释放时序留痕 |
| `web/src/dispose-manager.ts` | 释放管理器：贴图→材质→几何逐一 dispose + 卸载钩子 + 泄漏对照路径 |
| `web/src/asset-family.ts` | 演示资产族：程序化三档精度（球段数分档+种子噪声贴图），零外部资产 |
| `web/src/demo-scene.ts` | 演示场景：低模先行、原地换装零跳变、auto/manual 距离来源 |
| `web/src/perf-meter.ts` | 读数三件套制式（沿 ch23） |
| `web/src/main.ts` | 入口：HUD 读数 + window.__ch24Readings / __ch24State 抓取钩子 |
| `web/src/selftest.ts` | 四组自测：滞回防抖/加载时序/释放计数回落/预算算例 |
| `scripts/budget-script.mjs` | 显存预算表生成脚本（估算公式唯一权威，输出整数 MB） |
| `scripts/asset-families.json` | 预算脚本输入样例（四资产族，正文表 24-1 底稿） |

## 记录

- `records/budget-table.md`：预算表产出（脚本 --out 落盘，可再生成）
- `records/build.txt` / `records/smoke.txt`：构建与机检回执
- `web/selftest-result.txt`：自测回执
