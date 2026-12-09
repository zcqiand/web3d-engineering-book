import * as THREE from 'three';

// 故障件工厂：同一份 BoxGeometry 预制件打底（第 2 章 2.2 末段伏笔——内部替使用者算好填好 position、
// index、normal 属性），按档位制造两种「法线方向错误」。两档现象同名（面还在、异常暗色=黑面），
// 但数据层病因不同——正是黑面诊断决策树两步排查的实物教材。

export type FaultKind = 'inward-normal' | 'flipped-winding';

// 材质显式开 DoubleSide（双面渲染）：这是排查「面不见了」时最常见的应急操作——单面材质下绕序翻转的
// 封闭体会整面消失（第 2 章现象）；开双面后面回来了，朝向数据却原样参与光照，于是呈现为本章的黑面。
// 两档共用同一材质生成函数，保证「同灯同材质，只动数据」，暗色归因到数据层才成立。
const faultyMaterial = (): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color: '#9c6ade', side: THREE.DoubleSide });

export function buildFaultyMesh(kind: FaultKind): THREE.Mesh {
  const geometry = new THREE.BoxGeometry(1, 1, 1);

  if (kind === 'inward-normal') {
    // 档位一「法线朝内（倒扣）」：绕序原封不动，只把 normal 属性逐条取反——
    // 顶点朝向数据整体翻转后，光照的方向计算全部落空，面可见却拒绝光照，只剩环境光分量（异常暗色）。
    const normal = geometry.getAttribute('normal');
    for (let i = 0; i < normal.count; i++) {
      normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i));
    }
    normal.needsUpdate = true;
  } else {
    // 档位二「绕序翻转」：只把每个三角形 index 的后两个引用对调（第 2 章同一手法），normal 属性保持出厂朝外——
    // 绕序与法线数据自此互相矛盾：面的渲染判定翻转，而出厂朝向数据经双面材质的反面补偿后同样朝内，仍呈黑面。
    // 这正是诊断树第一步先查绕序的依据：绕序错误是倒扣的直接根因（第 2 章已立的因果链），且检查成本最低。
    const index = geometry.getIndex();
    if (!index) throw new Error('BoxGeometry 必带 index，此分支仅为类型收窄，不应到达');
    for (let t = 0; t < index.count; t += 3) {
      const second = index.getX(t + 1);
      index.setX(t + 1, index.getX(t + 2));
      index.setX(t + 2, second);
    }
    index.needsUpdate = true;
  }

  return new THREE.Mesh(geometry, faultyMaterial());
}
