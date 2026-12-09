# cadquery-parts - 支架结构件生成（ch14）

用 CadQuery 以函数签名承载参数的支架生成工程：孔位/筋板/倒角三类特征
各一个生成函数，改型即改参数；产物经 STL 中转转出 glb，进 Web 场景
渲染并自动化截图。工程与产物全部可由脚本再生。

## 参数清单（函数形参即整套可调项）

| 特征函数 | 关键形参（默认值） | 可调范围 |
| :--- | :--- | :--- |
| 孔位 add_holes | hole_diameter（6.0）/ hole_count（4）/ start_offset（15.0）/ spacing（16.0） | 孔径 3~12 / 孔数 2~8 / 首孔距 10~40 / 孔距 8~40 |
| 筋板 add_ribs | rib_count（2）/ rib_length（25.0）/ rib_height（25.0）/ rib_thickness（6.0） | 根数 2~4 / 边长 10~60 / 边高 10~60 / 板厚 4~12 |
| 倒角 add_fillet | radius（3.0，圆角形式） | 1~6，须小于板厚一半 |

主体形参（底板长宽厚、立板高厚）见 `base_plate` / `wall_plate`；
装配顺序在 `build_bracket`：主体布尔并 → 倒角 → 钻孔 → 补筋板
（孔边保持锐边是机械惯例，倒角先于孔位做，避免边选择被孔扰动）。

## 三档规格变体

- 标准（standard）：函数默认值原样出件
- 紧凑（compact）：全尺寸收一档，孔与筋板同步收缩
- 加强（heavy）：主体放大、孔加粗、筋板三根

## 目录

- `cadquery/build_bracket.py` —— 特征生成函数与装配函数（几何全在这里）
- `cadquery/build_variants.py` —— 三档变体生成 + STL 中转导出 glb + 三项
  质量检查读数（三角化/法线/面数），读数落 `_work/variants-report.json`
- `web/` —— 第 1 章工程模板克隆叠加：GLTFLoader 加载未压缩 glb，
  按包围盒取景，读数面板供截图链判定加载完成
- `assets/glb/` —— 三档导出产物（不入库，删后按下列命令重出）
- `assets/screenshots/` —— 三档自动化截图（无头浏览器链，同机位同光照，
  场景静态无动画，重跑像素一致）
- `_work/` —— 中间件与读数（stl 中间产物、截图链脚本、vite 日志）

## 复现

```bash
# 1. 三档变体生成 + 导出 + 质量检查读数（依赖环境见书内锁定口径）
cd cadquery
python build_variants.py

# 2. Web 加载验证（工程模板克隆，npm install 后起本地服务）
cd ../web
npm install
npx vite --port 5256 --strictPort

# 3. 无头浏览器截图（前置：上一步服务已在 5256 端口）
cd ../_work/_harness
npm install
node grab.mjs
```

导出的 glb 接入 Web 端与既有 glTF 导入链一致（第 8/9 章口径）；
如需压缩，按第 9 章的压缩取舍矩阵（表 9-1）选型，compress-pipeline
直接可用。本章产物未经压缩，加载端用不上解码器。
