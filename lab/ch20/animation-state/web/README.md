# lab/ch20/animation-state/web — AnimationMixer 状态机播放组件

Web 域实测工程（第 20 章「骨骼绑定与动画驱动」20.3 实战节的配套件）。
依赖版本以 `package.json` 实装字段为准（全书锁定的 three 基线）。

## 组件 API 面（src/state-machine.ts）

`AnimationStateMachine(root: THREE.Object3D, options?)`：

| API | 说明 |
|-----|------|
| `register(name, clip)` | 注册一个状态（同名重复抛错），返回 this 可链式 |
| `registerAll([[name, clip], ...])` | 批量注册，与 glTFLoader 的 animations 数组对位 |
| `has(name)` / `stateNames` | 状态集查询 |
| `switchTo(name, duration?)` | 切换触发：首次或 duration<=0 硬切；否则过渡混合；重复切当前态幂等 |
| `current` / `isTransitioning` / `transition` | 当前态与过渡进度查询（progress 0→1） |
| `getWeight(name)` | 读实时权重，过渡混合期间两态权重交叉由此读出 |
| `update(deltaSeconds)` | 帧驱动，调用方每帧喂真实帧间隔；过渡结算也在此发生 |
| `stopAll()` / `dispose()` | 停播回收 / 释放混合器缓存 |

options：`defaultTransition`（默认 0.3 秒）、`throwOnUnknownState`（默认 true）。

复用口径：任何 glTF 角色资产——glTFLoader 的 `gltf.scene` 作 root、
`gltf.animations` 逐条 register，两条语句起步。组件只管播放组织，
不加载资产、不做状态图编排、不管理渲染循环。

## 合成剪辑自测（src/clips.ts + src/selftest.ts）

真实 glTF 角色资产由实测臂一交付后在整合臂合流；自测用程序化合成轨道
（待机=正弦浮沉，行走=直线行进），轨道类型与绑定名规则和真实剪辑一致，
组件执行路径两者完全相同。

运行：

```bash
npm install
npm run selftest   # Node 直跑，无需浏览器/WebGL；输出落 selftest-result.txt
npm run build      # tsc + vite build
npm run dev        # 浏览器演示：idle/walk 按钮切换 + 过渡进度条
```

断言清单（12 项，全部落 selftest-result.txt）：

- A1 状态注册两态 / A1b 初始无当前态
- A2 初始态播放（idle 权重 1）
- A3 switchTo 进入过渡态
- A4 过渡中权重交叉（中点 idle≈0.5 / walk≈0.5）
- A5 切换后单态播放（walk 独占，旧态停播）/ A5b 过渡记录清空
- A6 当前态驱动位姿（无循环接缝窗口内验证）/ A6b 默认过渡时长生效 / A6c 切回 idle 单态
- A7 幂等切换 / A7b 未注册态抛错

已验证结论（2026-12-08 实测）：selftest exit 0（12 PASS / 0 FAIL），
`npm run build` exit 0（仅 three 全量包 >500kB chunk 警告，非失败）。

## 真实资产接入

在整合段完成：实测臂一交付 Blender 绑定工程与 glTF 剪辑后，把
`makeActorRoot()/make*Clip()` 换成 glTFLoader 加载产物即可，组件接线不变。
