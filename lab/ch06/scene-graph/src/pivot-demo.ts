import * as THREE from 'three';
import type { DoorRig } from './scene-graph';

export type PivotMode = 'wrong' | 'zeroed';

// 门扇宽度：与 scene-graph 的门洞尺寸同一口径，错位幅度由它决定
export const PANEL_W = 0.9;

// Pivot（对象旋转与缩放所围绕的基准点）两态几何：
// - wrong：几何中心压在门扇原点——旋转轴不落在铰链自由边一侧的预期位置，
//   门扇绕原点打转，具象呈现「建模侧与渲染侧约定不一致 → 资产错位」的典型来源（本工程核心演示）
// - zeroed：Pivot 归零——把基准点移到业务约定位置（门扇 = 铰链边线），
//   几何整体平移 +PANEL_W/2 让铰链边压在对象原点上，绕原点的旋转就是真实门的开合
export function buildLeafGeometry(mode: PivotMode): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(PANEL_W, 2.1, 0.06);
  if (mode === 'zeroed') {
    // 只平移几何顶点、不碰对象变换：门扇原点仍挂在父层（门框铰链线）处，
    // 层级关系零改动，唯一变量 = 基准点落在几何的哪个位置——单变量对照
    g.translate(PANEL_W / 2, 0, 0);
  }
  return g;
}

// 应用两态：换几何 + 把手随动。
// wrong 档把手挂接位 = (0.45, 0, 0)（自由边在 +0.45）；zeroed 档几何整体 +PANEL_W/2，
// 挂接位随同一偏移移到 (0.90, 0, 0)——旋钮中心恒距自由边 0.07（「粘在门扇上」的视觉事实，
// 靠的正是挂接语义：孩子只认父层的坐标系，父层几何挪多少它跟多少）
export function applyPivotMode(mode: PivotMode, rig: DoorRig): void {
  // 旧几何整体替换，显式 dispose 避免 GPU 侧资源堆积
  rig.panel.geometry.dispose();
  rig.panel.geometry = buildLeafGeometry(mode);
  rig.handle.position.x = PANEL_W / 2 + (mode === 'zeroed' ? PANEL_W / 2 : 0);
}
