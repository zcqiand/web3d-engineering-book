# Web 3D 資產工程：Three.js × Blender 全鏈管線 - 程式碼清單

[English](README.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md) | 繁體中文 | [Deutsch](README.de.md) | [Español](README.es.md)

## 關於本書

《Web 3D 資產工程》（副題：Three.js × Blender 全鏈管線）面向 Web 3D 生產中被多數教材跳過的一段路：資產從建模軟體到瀏覽器之間的工程環節。數字孿生大屏、電商設定器、BIM 網頁化這類專案的返工，大多不在渲染程式碼裡，而在資產環節——座標系錯位、貼圖丟失、面數超標、AI 生成的模型帶著破面直接進場景。這些問題有一個共同點：靠多學幾個渲染 API 解決不了。本書以「建模層 → AI 資產管線 → 資產交換層 → 渲染互動層 → CI 質檢交付」全鏈為主線，按五卷 30 章走完整條鏈，把質檢紅線、翻車排查 SOP、AI 資產入庫門禁落成可複製的清單與指令碼。

全書覆蓋：建模與程式化生成（Blender、Geometry Nodes、CadQuery）、座標系與單位對齊、glTF/USD 資產交換規範與 Draco/KTX2 壓縮流水線、質檢紅線與自動檢查、五章 AI 專章（圖轉 3D 工具鏈、AI 精修與烘焙、攝影測量與 3DGS、生成式貼圖與自動繫結、LLM 輔助開發）、骨骼動畫與著色器、WebGPU 渲染管線、例項化合批與 LOD 記憶體預算，最後以四個可上線的實戰案例收口：智慧艙室設定器、生態地形生成器、AI 資產質檢流水線、輕量數字孿生臺。

讀者畫像：有前端或程式設計基礎、想進入 3D 視覺化 / 數字孿生方向的工程師（中初級為主），以及已經在用圖轉 3D、生成式貼圖等工具、需要給 AI 生成資產建立入庫標準的 3D 團隊。讀者需要能讀懂 TypeScript 程式碼並有基本的指令列使用經驗；不要求 3D 建模經驗，Blender 與 CadQuery 的使用在書內按需講解。

## 本書特點

- 全鏈單冊走完：建模 → AI 資產管線 → 資產交換 → 渲染互動 → CI 質檢交付，五卷 30 章相互銜接，術語與規範前後一致，不需要在三份材料之間來回對照。
- 五章 AI 專章覆蓋完整 AI 管線：圖轉 3D 工具鏈、AI 精修與烘焙、攝影測量與 3DGS、AI 貼圖與動畫、LLM 輔助開發——AI 生成的資產經過規範管線修到質檢達標入庫，而不是生成完直接進場景。
- 三件 API 教程不給的內容落成指令碼：資產質檢紅線 checklist、翻車排查 SOP、AI 資產入庫 CI 門禁；指令碼獨立成倉交付，支援檢查模式與退出碼約定，可直接接入團隊 CI。
- 每章以可跑工程收尾：每章有明確的可執行交付物；四個實戰案例（艙室設定器、地形生成器、AI 質檢流水線、數字孿生臺）各為獨立可上線工程。
- 版本逐項實測鎖定：全書 API 以 three@0.187.0 為基線，依賴版本以隨書倉 version-lock.json 為準、逐項實測落盤；WebGPU 相關內容標註實驗性，每處給出 WebGLRenderer 回退路徑。
- 章級驗證工程隨書交付：主示例倉按 lab/chNN/ 目錄組織章級工程，各工程獨立可執行。

## 案例倉庫

| 倉庫名                   | 說明                                                                                     |
| :----------------------- | :--------------------------------------------------------------------------------------- |
| w3d-asset-pipeline       | 配套案例倉一：資產管線與質檢案例（check_alignment / compress-pipeline / asset-check / quality-gate / build-pipeline，第 8/9/11/27/29 章綁定），獨立凍結交付（https://github.com/zcqiand/w3d-asset-pipeline） |
| w3d-cabin-configurator   | 配套案例倉二：智慧艙室設定器（第 25 章），Three.js + Fastify，獨立凍結交付（https://github.com/zcqiand/w3d-cabin-configurator） |
| w3d-terrain-generator    | 配套案例倉三：生態地形生成器（第 26 章），獨立凍結交付（https://github.com/zcqiand/w3d-terrain-generator） |
| w3d-digital-twin         | 配套案例倉四：輕量數位孿生台（第 28 章），獨立凍結交付（https://github.com/zcqiand/w3d-digital-twin） |
| web3d-engineering-book   | 隨書工程倉：全書各章 lab 教學工程（lab/chNN/），各工程獨立可執行（https://github.com/zcqiand/web3d-engineering-book） |

> 勘誤與反饋：https://github.com/zcqiand/web3d-engineering-book/issues

## 程式碼清單說明

本書所有程式碼清單均收錄於本目錄，對應書稿中「程式碼清單 N-M」標題塊。

### 執行環境

```bash
# 渲染基线：three@0.187.0（npm）；构建：vite@8.4.1；语言：TypeScript 7.0.2
# 资产处理：@gltf-transform/core@4.5.1（含 functions/cli 同版本族）；Draco 编码器 draco3dgltf@1.5.9；meshopt 编码器 meshoptimizer@1.3.0；KTX2 转码工具 KTX-Software 4.4.2
# 建模与 CAD：Blender 5.2 LTS（内置 Python 3.13）；CadQuery 2.8.0（pip）
# Node.js 与 Python 的安装要求以仓内各工程的 package.json 与 README 为准；全部锁定版本清单见主示例仓 version-lock.json

# 克隆主示例仓
git clone https://github.com/zcqiand/web3d-engineering-book.git
cd web3d-engineering-book

# 章级工程按 lab/chNN/ 目录组织、各自独立运行，进入对应工程目录后：
npm install
npm run dev

# 配套案例仓（按需克隆，各仓同理；w3d-asset-pipeline：https://github.com/zcqiand/w3d-asset-pipeline）
git clone https://github.com/zcqiand/w3d-terrain-generator.git
cd w3d-terrain-generator
# 按仓内 README 安装（npm 与 pip 两侧依赖相互独立）
```

### 目錄結構

```
src/
├── 代码清单1-* … 代码清单29-*   # 第 1-29 章，共 113 个清单文件（命名「代码清单N-M_ 描述.扩展名」）
└── extracted_code_manifest.json   # 全部清单索引（title/lang/chapter_file/line/extracted_file/source）
```
