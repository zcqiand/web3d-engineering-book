import * as THREE from 'three';

// 绕序：构成一个面的顶点排列顺序，决定面朝向与可见性。
// 背面剔除由渲染侧开启：Three.js 材质默认 FrontSide，剔除开启后，从相机看去，
// 顶点按逆时针（ccw）排列的面判定为正面，按顺时针（cw）排列的面判定为反面而被剔除——朝向变了，可见性跟着变。

// 同一组空间顶点：每顶点一行（x/y/z 三分量），便于与正文逐行对读。
// 这三个点从相机的观察方向看去构成逆时针排列。
const VERTICES = [
  -0.6, -0.5, 0.0, // 顶点 0：左下
   0.6, -0.5, 0.0, // 顶点 1：右下
   0.0,  0.6, 0.0, // 顶点 2：顶
] as const;

export type Winding = 'ccw' | 'cw';

// 写法一：索引式（indexed）。position 只存一次顶点，绘制顺序由 index 指定。
// 0→1→2 即原始逆时针绕序；把后两个引用对调成 0→2→1，
// 同样的三个顶点、同样的空间位置，绕序立即翻转成顺时针——翻转朝向不必动 position。
export function buildTriangle(winding: Winding): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  // 展开成可变数组：Float32BufferAttribute 接收 number[]，只读元组不能直接传入
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([...VERTICES], 3),
  );
  const ccwIndex = [0, 1, 2];
  const cwIndex = [0, 2, 1]; // 与 ccwIndex 只差后两个引用的对调
  geometry.setIndex(winding === 'ccw' ? ccwIndex : cwIndex);
  return geometry;
}

// 写法二（对照）：无索引式（non-indexed）。不设 index，
// position 数组里顶点的排列顺序本身就是绕序——把顶点 1 与顶点 2 在数组里对调，
// 同样三个空间位置得到顺时针版本。两种写法的渲染结果一一对应，
// 索引式省显存（顶点不重复存储），无索引式更直观（所见顺序即绘制顺序）。
export function buildTriangleFromPositionOrder(winding: Winding): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const ordered: number[] =
    winding === 'ccw'
      ? [...VERTICES]
      : [
          VERTICES[0], VERTICES[1], VERTICES[2], // 顶点 0：左下（保持首位）
          VERTICES[6], VERTICES[7], VERTICES[8], // 顶点 2：顶（对调到中间）
          VERTICES[3], VERTICES[4], VERTICES[5], // 顶点 1：右下（对调到末位）
        ];
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(ordered, 3));
  return geometry;
}
