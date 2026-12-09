# twin-panel 上线验收清单执行记录

date: 2026-12-09
环境注: headless Chrome 158（HeadlessChrome/158.0.0.0）+ SwiftShader 软件渲染
（--enable-unsafe-swiftshader），视口 1280x800；本环境读数不代表实机 GPU 性能。
执行面: `_work/_harness/grab.mjs`（raw 凭据 grab-results.json）+ `node test/selftest.js`
（53 passed / 0 failed）+ `npx tsc --noEmit`（零错误）+ `npx vite build`（成功）。
留档: `records/run-full.txt`（全链实录与性能四件套）；画面凭据 `shots/`。
制式: 沿 ch25/ch27 案例章四类分组，逐项 = 判据 + 核验动作 + 过/不过。

## 一、数据接入

1. **模拟流接入与契约兑现**
   判据: 挂载页起泵后 HUD 出全场账（mounted/released/档位），快照逐条过
   契约换算（resolveStatus），枚举外取值不静默降级。
   核验: HUD 实测「mounted=5 released=0 tier=alarm」；selftest A1-A7
   （三元换算表封闭且一一对应）、B1-B7（同时间入参同快照）、C1-C3
   （7212 条快照全落枚举内）、F5（枚举外 → 零目标）全 PASS。
   判定: **过**。锚: selftest A/B/C/F + run-full §1。

2. **数据源诚实口径**
   判据: 数据源为脚本生成的模拟工位状态流，工程内明示声明、零现场采集断言。
   核验: README「数据源诚实声明」节在案；mock-stream.js 文件头同口径声明；
   全工程 grep 零「现场采集/真实产线」类断言词面。
   判定: **过**。锚: README + src/ingestion/mock-stream.js 头注。

## 二、着色正确性

3. **告警高亮挂载（组件原样）**
   判据: 挂载后呈现面由第 21 章 shader-fx 组件材质接管，卸载还原原材质引用。
   核验: selftest D1（接管）/D4（引用全等还原+幂等）；import 凭据 =
   highlight.js → ch21 scan-fx.ts（组件文件零改动）。
   判定: **过**。锚: selftest D 组 + arm2-grading 回执。

4. **分级档位逐台对表**
   判据: 三档（calm/alert/alarm）三色 uniform 落档位取值表，档位变化就地
   改写不重挂；色值为本工程自定配置（沿组件机制非色值）。
   核验: selftest D2/D3/D7（12 台逐台对表）/E4；档位表外取值拒绝（E5）。
   判定: **过**。锚: selftest D/E 组。

5. **GLSL 零新增（机检）**
   判据: 本工程 src 全树不着色器源码字面（gl_Position/gl_FragColor/void
   main(/vertexShader/fragmentShader/uniform float/uniform vec 六族标记零命中），
   分级只落 uniform 配置面。
   核验: selftest E1 机检 PASS（新增 focus.js/main.js 纳入扫描后复跑仍零命中）。
   判定: **过**。锚: selftest E1。

6. **后处理链三级原样**
   判据: RenderPass 起链 → 泛光 pass 加工 → OutputPass 收尾，零第四级零改序；
   消费面限泛光强度参数面。
   核验: selftest E2（链序逐位）/E3（alarm 档 1.2 注入）；postfx.js 组装本体
   = ch21 composer.ts 原样透传。
   判定: **过**。锚: selftest E2/E3。

## 三、告警联动

7. **状态翻转 → 高亮生效联动**
   判据: 快照内告警/严重告警工位挂载数与快照逐台对表，翻回日常档自动卸载。
   核验: selftest H2（mounted=5/5 对表）/D6/D8；挂载页实测触发拍
   mounted=5 released=0（run-full §1）。
   判定: **过**。锚: selftest H2/D6/D8 + run-full §1。

8. **critical 档触发取景到位（组件一次调用）**
   判据: critical 工位触发视角聚焦，镜头目标点落目标工位包围盒中心，
   取景距离与组件反算值吻合；highlight 档不动镜头；节流窗内合并触发。
   核验: 实测 st-04 触发，目标点 [4.5,0.9,-3] 与包围盒中心距离 < 1e-6
   （selftest G1/H4 同断言），距离 1.7321 ≈ 理论值 1.732；G4/G5 节流两向；
   F3（多台同落 critical 按快照序取头一台）。
   判定: **过**。锚: selftest F/G/H 组 + run-full §3。

9. **泛光档位联动（装配侧接线）**
   判据: 全场告警档抬升时泛光强度按档位切换，scene 不触链。
   核验: 挂载页实测触发拍 bloomStrength=1.2（alarm 顶档）；selftest H3
   （onBloomTier 出口断言）。
   判定: **过**。锚: selftest H3 + run-full §1。

10. **dispose 退出（释放纪律沿用）**
    判据: 退出即全场高亮卸载还原、登记面清空、聚焦停听（第 24 章释放管理器
    口径直接沿用，本工程为渲染应用必消费）。
    核验: 挂载页 __ch28Dispose() → { disposed: true, ledgerSize: 0 }；
    selftest D9/H8（卸载还原/幂等）。
    判定: **过**。锚: selftest D4/D9/H8 + run-full §4。

## 四、性能

11. **帧率均值（读数档）**
    判据: 运行态 rAF 连续采样成立、采样窗内零停帧零脚本报错；headless 读数
    留档，不设实机阈值（软渲读数不得当实机性能结论）。
    实测: 161 帧 / 5003ms，均值 32.2 fps（rAF 计数法，headless 无垂直同步锁）。
    环境注: headless Chrome 158 + SwiftShader，不代表实机 GPU 性能。
    判定: **过**（读数取得且采样窗零停帧；实机性能不下结论）。锚: run-full 性能表。

12. **帧耗时**
    判据: 同采样窗帧耗时均值/峰值留档（四件套制式）。
    实测: 均值 31.07 ms / 峰值 31.7 ms（同环境注）。
    判定: **过**。锚: run-full 性能表。

13. **首屏可交互**
    判据: 导航起至 HUD 出全场账（状态泵首拍落地）即首屏可交互。
    实测: 317 ms（本机静态服务、无网络开销口径；轮询粒度 50ms）。
    判定: **过**。锚: run-full 性能表。

14. **可部署可访问**
    判据: 构建产物成、静态服务可访问、页面零脚本报错。
    实测: vite build 成功（dist 584.24 kB / gzip 144.92 kB）；127.0.0.1:5352
    全程可访问；页面脚本报错零（唯一 errors=favicon.ico 404，浏览器默认请求
    非页面资源）。
    判定: **过**。锚: run-full 头注 + grab-results.json errors。

## 汇总

14/14 过，零不过项；无头环境不可测项（实机 GPU 帧率）已诚实注记，未设实机结论。
可上线口径核验: 完整工程 + 模拟数据接入完成 + 四类全过 + 工程可部署可访问。
