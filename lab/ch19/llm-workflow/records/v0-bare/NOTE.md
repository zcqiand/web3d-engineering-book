# v0-bare 生成稿说明

- 输入：仅 `prompts/bare-prompt.md` 的一句话裸提示（无版本、无 API 基线、无约束清单）。
- 生成者：本臂 LLM（claude 型实测臂，被测模型本体）。
- 生成时间：2026-12-08。
- 生成形态：模型在无版本信息下自选 CDN importmap + unpkg 固定版本 0.152.0（凭训练记忆猜的版本号），并写出 `outputEncoding` / `physicallyCorrectLights` 两个已移除/已改名的旧 API——这正是裸提示的典型失败面。
- 留档原则：生成稿即产物，被红线拦下的问题不做洗稿，保留原样供正误对照。
