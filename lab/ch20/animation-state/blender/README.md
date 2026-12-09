# lab/ch20/animation-state/blender

第 20 章手工域 Blender 工程留档：权重实验 + idle/walk 关键帧剪辑 + glTF 动画导出。

**边界登记**：绑定（骨架推断/蒙皮关系）归第 18 章 auto-rig（C070），本章只消费其产物做手工域实验——权重修正与关键帧制作，不重讲绑定原理。

## 上游产物

`../_work/robot-tier-a-rigged.glb`（第 18 章 `robot-tier-a-rigged.glb` 操作副本，
上游基线：34 骨 / 54511 蒙皮顶点 / 20492 三角，sha256 前 16 位 `b5008c7af7a1551c`）。

## 脚本与产物

| 文件 | 作用 | 产物 |
|------|------|------|
| `weight_experiment.py` | 权重实验：bone_28（右膝）屈膝 60° 两态同机位渲染；失控态=膝邻域权重整体改写至 bone_27 制造关节塌陷；后恢复权重并清姿态 | `renders/weight-ok.png` / `renders/weight-fail.png` / `renders/weight-experiment-meta.json` / `weight-experiment.blend`（失控态留证）/ `animation-state.blend`（恢复后中性姿态底座） |
| `make_clips.py` | idle（91 帧，3.0s 呼吸微摆循环）与 walk（37 帧，1.2s 四肢摆动循环）关键帧剪辑；glTF 导出（ACTIONS 模式） | `../assets/robot-tier-a-animated.glb` / `renders/export-options.json` / `animation-state.blend`（含双 action 回存） |
| `verify_export.py` | 导出 glb 二进制直读验证 | `verify-export.json` |

## 运行

```
blender --background --factory-startup --python weight_experiment.py
blender --background --factory-startup --python make_clips.py
python -I verify_export.py
```

Blender 版本以 version-lock.json 为准。

## 失控态实验说明（如实登记）

`weight-fail.png` 中的关节塌陷/拉伸撕裂是**故意制造的实验形态**：把 bone_28
（右膝）顶点组的权重整体转移到 bone_27（大腿），使膝以下区域在屈膝时不跟随
小腿骨骼，邻域权重失配即出现塌陷与撕裂。实验后权重已逐位恢复
（总权重 3116.12135 前后相等），正常态与动画剪辑均使用恢复后的权重。
