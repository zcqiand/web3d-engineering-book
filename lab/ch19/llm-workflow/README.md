# ch19 llm-workflow —— 提示→场景工作流实测工程

本章「LLM 赋能 3D 开发」的场景半实测留档：提示模板 → LLM 真实生成 → 验收红线逐条判定 → 修正的完整回路。

## 结构

```
llm-workflow/
├── prompts/
│   ├── bare-prompt.md          # 裸提示（对照实验反例侧输入）
│   └── structured-context.md   # 结构化上下文骨架：依赖版本/API 基线/约束清单三段
├── records/
│   ├── v0-bare/                # 裸提示生成稿（生成稿即产物，被拦问题不洗稿）
│   ├── v1/                     # 结构化生成第 1 轮草稿快照（build exit 1 的原样留存）
│   ├── iteration-log.md        # 3 轮迭代实录：每轮提示/产物/逐条判定/修正点
│   └── acceptance-scene.md     # 红线三条逐条验收记录 + 正反判例
├── scene/                      # 终稿：可跑验收版（vite + TypeScript + three@0.187.0）
│   ├── src/main.ts
│   ├── index.html / vite.config.ts / tsconfig.json / package.json
│   └── dist/                   # 构建产物（build exit 0 凭据）
└── README.md
```

## 复现

```bash
cd scene
npm install
npm run build   # 终稿态：exit 0
```

## 边界：LLM 生成 + 人工验收

- **生成**：`records/` 下两版生成稿均由 LLM 真实生成（裸提示版只见一句话输入；结构化版见三段上下文全文），生成稿原样留档，被红线拦下的问题不洗稿。
- **验收**：三条红线（可跑/可读/可维护）由人工逐条判定——可跑看 build 退出码，可读/可维护是人工审读判定；红线判定不自动化、不由生成方自评放行。
- **修正**：修正由人工给点、按红线条目落到具体位置；每轮修正点在 `records/iteration-log.md` 可追溯。
