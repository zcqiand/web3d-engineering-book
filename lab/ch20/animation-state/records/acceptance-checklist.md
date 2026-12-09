# 状态机播放验收清单（ch20 · lab/ch20/animation-state）

> 制式沿 ch18 两份清单（auto-rig 角色可用性验收清单 / 生成式贴图校验清单）：
> 逐项可勾选，N 项全对才通过。每项附实测对应（读数 / 截图 / 断言引用）。
> 实测凭据：`records/switch-verify.txt`（headless 真实跑，9 断言全 PASS，exit 0）、
> `screenshots/frame-idle.png` 与 `screenshots/frame-walk.png`（同机位同光照对照帧）、
> `_work/_harness/grab-results.json`（HUD 读数快照）、
> `web/selftest-result.txt`（臂二合成剪辑自测 12/12 PASS）。

- [x] 资产载入：真实 glb（robot-tier-a-animated.glb，sha256 前 16 位 bcd139cc7506daa8）经 glTFLoader 加载成功，动画剪辑两枚在位（idle 3.0s / walk 1.2s，HUD 时长行读数 3.0s/1.2s；导出侧读回验证见 blender/verify-export.json 两检查全绿）；
- [x] 状态注册：idle/walk 两态对位注册成状态集（switch-verify S1：stateNames=["idle","walk"]）；
- [x] 初始态建立：加载后初始 idle 单态播放（S2：current=idle、无过渡、混合 idle=1.000；frame-idle.png HUD 同读数）；
- [x] 切换触发：switchTo('walk') 即入过渡态（S3：current 立即翻转 walk、isTransitioning=true、from=idle）；
- [x] 过渡混合：过渡中段两态混合权重交叉（S4 实测 progress=0.675 时 idle=0.325 / walk=0.675，均严格处于开区间）；
- [x] 切换完成：目标态独占播放（S5：walk=1.000、idle=0.000、过渡记录清空；frame-walk.png HUD 同读数）；
- [x] 幂等与安全：过渡中重复切当前态不回退不抛错（S6），未注册态 switchTo 抛错且不污染当前态（S8）；
- [x] 双向切换：walk→idle 切回完成，idle 独占恢复（S7：idle=1.000、walk=0.000）；
- [x] 页面零脚本错误（S9：pageerror/console error 零捕获；截图链 grab-results.json 两帧 errors 均空）；
- [x] 工程构建：`npm run build`（tsc && vite build）真实跑 exit 0（仅 three 全量包 >500kB chunk 警告，非失败，与臂二口径一致）。

10 项全对，状态机播放产物才能入库。
使用时机：状态机组件接入真实资产后（整合臂）、章节定稿引用实测读数前，逐项勾选；
任一项不过，错误属于接线或切换行为类，须回工程排查复跑，禁带病引用读数。
