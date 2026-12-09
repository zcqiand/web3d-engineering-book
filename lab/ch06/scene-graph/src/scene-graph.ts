import * as THREE from 'three';

// 全开角度：绕 Y 轴约 100°。门扇自铰链线向 +x 展开，负号使自由边朝观察者一侧扫开
// （沿 ch2 右手系约定做本章内的方向陈述，不引入任何跨软件对照值——对照面在后续章节）
const OPEN_ANGLE = THREE.MathUtils.degToRad(-100);

// 三层挂接关系（父子层级：子对象的变换依附父对象，渲染时经矩阵级联得到世界变换），
// 四组示例局部坐标与正文对码一致：
//   scene（场景根）
//    └─ root（总根：整体摆位只动这一处）
//        └─ frame（门框，父层）：原点 (0, 0, 0)
//            └─ leaf（门扇，子层）：挂接位 (0.9, 1.05, 0)——铰链线（左柱内缘）× 扇高中点
//                └─ handle（把手，孙层）：挂接位 (0.45, 0, 0)（自由边一侧），
//                   旋钮几何中心在门扇坐标系的表现值 = (0.38, 0, 0.06)
//
// 矩阵级联传播路径（自上而下逐级相乘）：
//   handle.matrixWorld = frame.matrixWorld × leaf.matrix × handle.matrix
// 因此移动 frame（父）时把手（孙）的世界位置随之移动——「子依附父」的机制本体；
// 而 leaf 的旋转只影响自己与它的子层，不会反向惊动父层 frame。
// 场景图（以树形层级组织场景对象并逐级传播变换的渲染结构）在 Three.js 中
// 正由这一串 Object3D 承载：Group 是纯变换载体，Mesh 额外携带几何与材质。
export interface DoorRig {
  /** 总根：整个门装部件挂它进 scene，整体摆位只动这一处 */
  root: THREE.Group;
  /** 门框（父层）：原点 (0,0,0) */
  frame: THREE.Group;
  /** 门扇（子层）：挂接位 (0.9, 1.05, 0)，开合动画只写它的 rotation.y */
  leaf: THREE.Group;
  /** 门扇面板：几何基准点两态由 pivot-demo 决定（Pivot 归零的实验对象） */
  panel: THREE.Mesh;
  /** 把手（孙层）：挂接位 (0.45, 0, 0)，随门扇一起开合 */
  handle: THREE.Mesh;
  /** t ∈ [0,1]：0 = 全关，1 = 全开（约 100°）；插值动画由 main 驱动，这里只定终态姿态 */
  setOpenT: (t: number) => void;
}

export function createDoorRig(): DoorRig {
  const root = new THREE.Group();

  // 门框（父层，原点 (0,0,0)）：两根侧柱 + 一根横梁，框出 0.9 宽门洞
  // （门洞 x ∈ [0.9, 1.8]，左柱内缘 0.9 即铰链线所在）
  const frame = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: '#7a5230' });
  const postGeo = new THREE.BoxGeometry(0.12, 2.2, 0.14);
  const leftPost = new THREE.Mesh(postGeo, frameMat);
  leftPost.position.set(0.84, 1.1, 0);
  const rightPost = new THREE.Mesh(postGeo, frameMat);
  rightPost.position.set(1.86, 1.1, 0);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.12, 0.14), frameMat);
  lintel.position.set(1.35, 2.26, 0);
  frame.add(leftPost, rightPost, lintel);
  root.add(frame);

  // 门扇（子层）：Group 原点钉在铰链线 × 扇高中点 (0.9, 1.05, 0)——
  // 这一步就是「父子挂接」本身：面板与把手都做它的孩子，开合只动这一层
  const leaf = new THREE.Group();
  leaf.position.set(0.9, 1.05, 0);
  frame.add(leaf);

  // 面板占位几何：居中压在门扇原点（wrong 档形态），main.ts 启动即被 applyPivotMode
  // 按当前 Pivot 档替换；尺寸与 pivot-demo 保持同一口径（0.9 × 2.1），
  // 两处不同步会放大错位幅度、污染单变量对照
  const panelMat = new THREE.MeshStandardMaterial({ color: '#4a9eda' });
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.1, 0.06), panelMat);
  leaf.add(panel);

  // 把手（孙层）：挂接位 (0.45, 0, 0)（门扇局部坐标，自由边一侧）。
  // 旋钮几何中心相对挂接点偏移 (-0.07, 0, 0.06)，在门扇坐标系的表现值 = (0.38, 0, 0.06)：
  // x 自由边内收 0.07，z 凸出 0.06 骑在面板面上（面板半厚 0.03）
  const handle = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.06, 0.1),
    new THREE.MeshStandardMaterial({ color: '#e0a63f' }),
  );
  handle.position.set(0.45, 0, 0);
  handle.geometry.translate(-0.07, 0, 0.06);
  leaf.add(handle);

  const setOpenT = (t: number): void => {
    // 只写 leaf.rotation.y 一个分量：开合是绕门框侧柱轴（铰链线）的单轴旋转，
    // 不碰 position/scale——门扇的挂接位置与尺寸不该被动画改动
    leaf.rotation.y = OPEN_ANGLE * THREE.MathUtils.clamp(t, 0, 1);
  };
  setOpenT(0);

  return { root, frame, leaf, panel, handle, setOpenT };
}
