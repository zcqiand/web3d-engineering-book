import * as THREE from 'three';
import type { DoorRig } from './scene-graph';

// 矩阵级联调试辅助：三层逐级打印局部空间与世界空间的数值对照。
// 局部空间 = 对象自身坐标系；世界空间 = 场景根坐标系——两套数必须分开读，
// 「数字对不上画面」多数时候是拿一层的局部数值去套了另一层的坐标系语境。
// 三层挂接关系、四组示例局部坐标与传播路径见 scene-graph.ts 顶部注释。

// three 的 elements 按列主序存储，这里按行拼装只为打印可读
function fmt(m: THREE.Matrix4): string {
  const e = m.elements;
  const row = (r: number): string =>
    `[${e[r].toFixed(2)}, ${e[r + 1].toFixed(2)}, ${e[r + 2].toFixed(2)}, ${e[r + 3].toFixed(2)}]`;
  return [row(0), row(4), row(8), row(12)].join('\n');
}

interface NodeRow {
  label: string;
  node: THREE.Object3D;
}

export function dumpMatrixChain(rig: DoorRig, openT: number): void {
  // 先把三层矩阵统一刷新到最新：动画每帧改 leaf.rotation.y，直接读可能读到旧值；
  // updateWorldMatrix(true, true) 自上而下重算局部矩阵并逐级级联出世界矩阵，
  // 保证打印数值与当前画面同帧（0.187.0 源码实名 API，先 updateMatrix 再级联相乘）
  rig.root.updateWorldMatrix(true, true);

  const rows: NodeRow[] = [
    { label: 'frame  门框（父）', node: rig.frame },
    { label: 'leaf   门扇（子）', node: rig.leaf },
    { label: 'handle 把手（孙）', node: rig.handle },
  ];
  console.log(`[matrix-debug] 开合度 t=${openT.toFixed(2)}（0=全关 1=全开）`);
  for (const { label, node } of rows) {
    const local = node.position;
    const world = node.matrixWorld.elements;
    console.log(
      `[matrix-debug] ${label}\n` +
        `  局部空间 position=(${local.x.toFixed(2)}, ${local.y.toFixed(2)}, ${local.z.toFixed(2)})\n` +
        `  世界空间 position=(${world[12].toFixed(2)}, ${world[13].toFixed(2)}, ${world[14].toFixed(2)})\n` +
        `  localMatrix=\n${fmt(node.matrix)}\n` +
        `  matrixWorld=\n${fmt(node.matrixWorld)}`,
    );
  }
  // 一条对照锚点：leaf 与 handle 的局部 position 恒为挂接值、不随开合变；
  // 变的是各自 matrixWorld 的旋转与平移块——两级读数分开看才对得上画面
  console.log(
    '[matrix-debug] 对照锚点：leaf 局部 position 恒为 (0.90, 1.05, 0.00)（挂在 frame 下），' +
      'handle 局部 position 全关时为 (0.45, 0.00, 0.00)；世界 position 随开合角变化——' +
      '变化写进 matrixWorld 的旋转与平移块，不在局部数值里',
  );
}
