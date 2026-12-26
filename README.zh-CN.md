# Web 3D 资产工程：Three.js × Blender 全链管线 - 代码清单

[English](README.md) | [日本語](README.ja.md) | 简体中文 | [繁體中文](README.zh-TW.md) | [Deutsch](README.de.md) | [Español](README.es.md)

## 关于本书

《Web 3D 资产工程》（副题：Three.js × Blender 全链管线）面向 Web 3D 生产中被多数教材跳过的一段路：资产从建模软件到浏览器之间的工程环节。数字孪生大屏、电商配置器、BIM 网页化这类项目的返工，大多不在渲染代码里，而在资产环节——坐标系错位、贴图丢失、面数超标、AI 生成的模型带着破面直接进场景。这些问题有一个共同点：靠多学几个渲染 API 解决不了。本书以「建模层 → AI 资产管线 → 资产交换层 → 渲染交互层 → CI 质检交付」全链为主线，按五卷 30 章走完整条链，把质检红线、翻车排查 SOP、AI 资产入库门禁落成可复制的清单与脚本。

全书覆盖：建模与程序化生成（Blender、Geometry Nodes、CadQuery）、坐标系与单位对齐、glTF/USD 资产交换规范与 Draco/KTX2 压缩流水线、质检红线与自动检查、五章 AI 专章（图转 3D 工具链、AI 精修与烘焙、摄影测量与 3DGS、生成式贴图与自动绑定、LLM 辅助开发）、骨骼动画与着色器、WebGPU 渲染管线、实例化合批与 LOD 内存预算，最后以四个可上线的实战案例收口：智能舱室配置器、生态地形生成器、AI 资产质检流水线、轻量数字孪生台。

读者画像：有前端或编程基础、想进入 3D 可视化 / 数字孪生方向的工程师（中初级为主），以及已经在用图转 3D、生成式贴图等工具、需要给 AI 生成资产建立入库标准的 3D 团队。读者需要能读懂 TypeScript 代码并有基本的命令行使用经验；不要求 3D 建模经验，Blender 与 CadQuery 的使用在书内按需讲解。

## 本书特点

- 全链单册走完：建模 → AI 资产管线 → 资产交换 → 渲染交互 → CI 质检交付，五卷 30 章相互衔接，术语与规范前后一致，不需要在三份材料之间来回对照。
- 五章 AI 专章覆盖完整 AI 管线：图转 3D 工具链、AI 精修与烘焙、摄影测量与 3DGS、AI 贴图与动画、LLM 辅助开发——AI 生成的资产经过规范管线修到质检达标入库，而不是生成完直接进场景。
- 三件 API 教程不给的内容落成脚本：资产质检红线 checklist、翻车排查 SOP、AI 资产入库 CI 门禁；脚本独立成仓交付，支持检查模式与退出码约定，可直接接入团队 CI。
- 每章以可跑工程收尾：每章有明确的可运行交付物；四个实战案例（舱室配置器、地形生成器、AI 质检流水线、数字孪生台）各为独立可上线工程。
- 版本逐项实测锁定：全书 API 以 three@0.187.0 为基线，依赖版本以随书仓 version-lock.json 为准、逐项实测落盘；WebGPU 相关内容标注实验性，每处给出 WebGLRenderer 回退路径。
- 章级验证工程随书交付：主示例仓按 lab/chNN/ 目录组织章级工程，各工程独立可运行。

## 案例仓库

| 仓库名                   | 说明                                                                                     |
| :----------------------- | :--------------------------------------------------------------------------------------- |
| w3d-asset-pipeline       | 配套案例仓一：资产管线与质检案例（check_alignment / compress-pipeline / asset-check / quality-gate / build-pipeline，第 8/9/11/27/29 章绑定），独立冻结交付（https://github.com/zcqiand/w3d-asset-pipeline） |
| w3d-cabin-configurator   | 配套案例仓二：智能舱室配置器（第 25 章），Three.js + Fastify，独立冻结交付（https://github.com/zcqiand/w3d-cabin-configurator） |
| w3d-terrain-generator    | 配套案例仓三：生态地形生成器（第 26 章），独立冻结交付（https://github.com/zcqiand/w3d-terrain-generator） |
| w3d-digital-twin         | 配套案例仓四：轻量数字孪生台（第 28 章），独立冻结交付（https://github.com/zcqiand/w3d-digital-twin） |
| web3d-engineering-book   | 随书工程仓：全书各章 lab 教学工程（lab/chNN/），各工程独立可运行（https://github.com/zcqiand/web3d-engineering-book） |

> 勘误与反馈：https://github.com/zcqiand/web3d-engineering-book/issues

## 代码清单说明

本书所有代码清单均收录于本目录，对应书稿中「代码清单 N-M」标题块。

### 运行环境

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

### 目录结构

```
src/
├── 代码清单1-* … 代码清单29-*   # 第 1-29 章，共 113 个清单文件（命名「代码清单N-M_ 描述.扩展名」）
└── extracted_code_manifest.json   # 全部清单索引（title/lang/chapter_file/line/extracted_file/source）
```
