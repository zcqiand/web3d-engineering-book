# 提示→场景迭代回路实录（records/iteration-log.md）

> 生成者=本臂 LLM（claude 型实测臂，被测模型本体）；验收执行=同一实测臂按红线清单逐条判定；build 全部真实运行，退出码原样记录。日期：2026-12-08。
> 诚实声明：v0-bare 与 v1 均为本臂真实生成——v0 只见裸提示一句话，v1 见结构化上下文全文；两版差异即「上下文给法」这一被测变量的直接结果。生成稿未做事后修饰，被拦问题原样保留。

## 被测需求（两侧同一）

带旋转网格 + 光照 + 轨道控制的三维场景（可构建的 vite + TypeScript 工程）。

## 正误对照：裸提示 vs 结构化上下文

| 维度 | v0-bare（裸提示） | v1（结构化上下文） |
|------|-------------------|---------------------|
| 工程形态 | 单 HTML + CDN importmap，无构建工程 | vite+ts 工程，`npm run build` 可判 |
| 依赖版本 | 模型凭记忆自猜 0.152.0 写死进 importmap | 按 0.187.0 实装（package.json 锁定） |
| API 形态 | 写出 `outputEncoding`/`sRGBEncoding`、`physicallyCorrectLights` 两个已移除/已改名旧 API | 按 API 基线写 `outputColorSpace`/`SRGBColorSpace` |
| 可跑判定 | 不过（旧 API 在 0.187.0 运行时抛错；且无构建口径，红线第 1 条无法成立） | 第 1 轮 build 即拦（见下），修正后过 |
| 可读判定 | 无注释、无常量提名、职责平铺 | 首轮即有提名倾向，仍见魔法数字（修正后过） |

**对照结论**：裸提示的失败面集中在「版本靠猜 + API 靠记忆」，两者都是模型训练记忆的时效债；结构化上下文用「依赖版本 + API 基线」两段直接消掉这类债，剩下的失败面收敛到工程纪律层，由约束清单 + 红线验收接住。

## 第 1 轮（结构化生成 → 验收 → 修正）

- **输入**：`prompts/structured-context.md` 全文。
- **产物**：v1 草稿（原样留档 `records/v1/src/main.ts`，修正前快照）。
- **红线逐条判定**：
  - 可跑：**不过**。`npm run build` exit 1，tsc 报 `src/main.ts(33,9): error TS6133: 'delta' is declared but its value is never read.`（渲染循环里取了 `getDelta()` 却用 `clock.elapsedTime` 转速，双轨冗余导致未用变量撞上 strict 档 noUnusedLocals）。
  - 可读：**不过**。魔法数字裸奔：自转速度 0.4/0.7、光强 2.2/0.35 全部内联无提名；注释为零。
  - 可维护：**不过**。场景/渲染器/相机/物体/光照/循环全部顶层平铺，改一处要通读全局；无函数分层。
- **修正点**：删未用的 `delta`（转速统一走 `getElapsedTime()`）；常量提名（SPIN_SPEED_X/Y 等，附一句「为什么」注释）；拆函数分层（createRenderer/createCamera/createSubject/createLights/main）。

## 第 2 轮（修正产物 → 复验 → 微调确认）

- **产物**：修正后 `scene/src/main.ts`（终稿形态）。
- **红线逐条判定**：
  - 可跑：**过**。`npm run build` exit 0（tsc 零错误；vite 8 modules transformed，built in 275ms）。附带一条 chunk >500kB 的 vite warning——属现象级提示，非三条红线判定项，本轮裁决：不动（教学场景无性能口径需求，也不借它展开性能方法论）。
  - 可读：**过**。常量提名 + 每段一句级「为什么」注释（如「阻尼开启后每帧必须 update()」「旧 outputEncoding 已移除」）。
  - 可维护：**过**。职责分函数，改转速/亮度只动顶部常量区。
- **修正点**：无。

## 第 3 轮（终稿复验）

- **产物**：`scene/` 终稿不变。
- **判定**：复跑 `npm run build`，exit 0（built in 177ms），与第 2 轮结果一致，终稿态稳定。
- **修正点**：无。

## 回路结论

结构化上下文 + 红线验收的迭代回路成立：3 轮内从「可跑不过」收敛到「三条全过」，每轮修正点均可追溯到具体红线条目。裸提示版止步于第 1 条红线之前（连可判的构建口径都没有），两版差距即上下文给法的价值。
