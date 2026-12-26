# Web 3D Asset Engineering: Three.js × Blender Full-Chain Pipeline - Code Listings

English | [日本語](README.ja.md) | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md) | [Deutsch](README.de.md) | [Español](README.es.md)

## About This Book

Web 3D Asset Engineering (subtitle: Three.js × Blender Full-Chain Pipeline) addresses the stretch of Web 3D production that most textbooks skip: the engineering steps between asset authoring software and the browser. Rework in digital-twin dashboards, e-commerce configurators, and web-based BIM projects mostly does not happen in rendering code but in the asset stage — mismatched coordinate systems, missing textures, face counts over budget, and AI-generated models entering the scene with broken faces. These problems share one trait: they cannot be solved by learning a few more rendering APIs. The book takes the full chain from modeling layer → AI asset pipeline → asset exchange layer → rendering and interaction layer → CI quality-gate delivery as its main line, walks the entire chain across five volumes and 30 chapters, and turns quality red lines, troubleshooting SOPs, and AI asset intake gates into reusable checklists and scripts.

Coverage includes: modeling and procedural generation (Blender, Geometry Nodes, CadQuery), coordinate-system and unit alignment, the glTF/USD asset exchange specification with Draco/KTX2 compression pipelines, quality red lines and automated checks, five dedicated AI chapters (image-to-3D toolchains, AI refinement and baking, photogrammetry and 3DGS, generative textures and auto-rigging, LLM-assisted development), skeletal animation and shaders, the WebGPU rendering pipeline, instanced batching, and LOD memory budgets — closing with four shippable real-world cases: a smart cabin configurator, an ecological terrain generator, an AI asset QA pipeline, and a lightweight digital-twin console.

Who it is for: engineers with front-end or programming fundamentals who want to move into 3D visualization / digital twins (mainly junior to intermediate), and 3D teams already using image-to-3D and generative-texture tools who need intake standards for AI-generated assets. Readers should be able to read TypeScript code and have basic command-line experience; 3D modeling experience is not required — Blender and CadQuery usage is explained in the book as needed.

## What Makes This Book Different

- The whole chain in one volume: modeling → AI asset pipeline → asset exchange → rendering and interaction → CI quality-gate delivery; five volumes and 30 chapters interlock, with terminology and conventions consistent throughout, so you do not need to cross-reference three separate materials.
- Five dedicated AI chapters cover a complete AI pipeline: image-to-3D toolchains, AI refinement and baking, photogrammetry and 3DGS, AI textures and animation, and LLM-assisted development — AI-generated assets are fixed up through a standard pipeline until they pass QA and enter the repository, rather than going straight into the scene after generation.
- Three things API tutorials do not hand you, delivered as scripts: an asset QA red-line checklist, a troubleshooting SOP, and an AI asset intake CI gate; the scripts ship in a standalone repo, support check mode and exit-code conventions, and plug directly into team CI.
- Every chapter ends with a runnable project: each chapter has a clear runnable deliverable; the four real-world cases (cabin configurator, terrain generator, AI QA pipeline, digital-twin console) are each standalone shippable projects.
- Versions pinned by item-by-item hands-on testing: APIs throughout the book use three@0.187.0 as the baseline, dependency versions follow version-lock.json in the companion repo and are tested and recorded item by item; WebGPU content is marked experimental, with a WebGLRenderer fallback path given at every point.
- Chapter-level verification projects ship with the book: the main example repo organizes chapter-level projects under lab/chNN/, and each project runs independently.

## Case Repositories

| Repository               | Description                                                                              |
| :----------------------- | :--------------------------------------------------------------------------------------- |
| w3d-asset-pipeline       | Companion case repo 1: asset pipeline and QA cases (check_alignment / compress-pipeline / asset-check / quality-gate / build-pipeline, bound to chapters 8/9/11/27/29), delivered as an independent frozen release (https://github.com/zcqiand/w3d-asset-pipeline) |
| w3d-cabin-configurator   | Companion case repo 2: smart cabin configurator (chapter 25), Three.js + Fastify, delivered as an independent frozen release (https://github.com/zcqiand/w3d-cabin-configurator) |
| w3d-terrain-generator    | Companion case repo 3: ecological terrain generator (chapter 26), delivered as an independent frozen release (https://github.com/zcqiand/w3d-terrain-generator) |
| w3d-digital-twin         | Companion case repo 4: lightweight digital twin console (chapter 28), delivered as an independent frozen release (https://github.com/zcqiand/w3d-digital-twin) |
| web3d-engineering-book   | Book project repo: chapter-level lab teaching projects (lab/chNN/), each project runs independently (https://github.com/zcqiand/web3d-engineering-book) |

> Errata and feedback: https://github.com/zcqiand/web3d-engineering-book/issues

## About the Code Listings

All code listings in the book are collected in this directory and correspond to the "代码清单 N-M" (Listing N-M) caption blocks in the manuscript.

### Environment

```bash
# Rendering baseline: three@0.187.0 (npm); build: vite@8.4.1; language: TypeScript 7.0.2
# Asset processing: @gltf-transform/core@4.5.1 (with the matching functions/cli version family); Draco encoder draco3dgltf@1.5.9; meshopt encoder meshoptimizer@1.3.0; KTX2 transcoding tool KTX-Software 4.4.2
# Modeling and CAD: Blender 5.2 LTS (bundled Python 3.13); CadQuery 2.8.0 (pip)
# Node.js and Python installation requirements follow the package.json and README of each project in the repo; the full locked version list is in version-lock.json in the main example repo

# Clone the main example repo
git clone https://github.com/zcqiand/web3d-engineering-book.git
cd web3d-engineering-book

# Chapter-level projects are organized under lab/chNN/ and each runs independently; after entering the corresponding project directory:
npm install
npm run dev

# Companion case repos (clone as needed; the same applies to each repo; w3d-asset-pipeline: https://github.com/zcqiand/w3d-asset-pipeline)
git clone https://github.com/zcqiand/w3d-terrain-generator.git
cd w3d-terrain-generator
# Install per the repo README (npm and pip dependencies are independent of each other)
```

### Directory Structure

```
src/
├── 代码清单1-* … 代码清单29-*   # Chapters 1-29, 113 listing files in total (named 「代码清单N-M_ 描述.扩展名」, i.e. ListingN-M_description.ext)
└── extracted_code_manifest.json   # Index of all listings (title/lang/chapter_file/line/extracted_file/source)
```
