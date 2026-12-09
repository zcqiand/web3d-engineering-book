import * as THREE from 'three';

// 参照物与待验资产的摆放间距：两件并排又互不遮挡，
// 断言跑在待验资产自己的原点上，间距不参与任何判定
export const REFERENCE_X = -1.4;
export const ASSET_X = 1.4;

export interface CompareScene {
  scene: THREE.Scene;
  /** 参照门与待验资产的合体：一键取景的取景对象 */
  bothRoot: THREE.Group;
  /** 待验资产挂点：glb 加载完成后挂到这里（挂点原点即地面） */
  assetMount: THREE.Group;
}

export function createCompareScene(): CompareScene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1a1a2e');

  // 双灯沿用模板口径（环境光 + 平行灯拉明暗面），配光参数语义已在第 5 章立稳
  scene.add(new THREE.AmbientLight('#ffffff', 0.5));
  const keyLight = new THREE.DirectionalLight('#ffffff', 1.2);
  keyLight.position.set(3, 5, 2);
  scene.add(keyLight);

  const bothRoot = new THREE.Group();
  scene.add(bothRoot);

  // 地面：对照双方都需要一条共同的贴地基准线，Pivot 项的「贴地」才看得见
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(6, 0.1, 4),
    new THREE.MeshStandardMaterial({ color: '#2c2c44' }),
  );
  ground.position.set(0, -0.05, 0);
  scene.add(ground);

  // 门式参照物：按 Blender 侧同一套建模数值程序化搭出（Y-up 语境下的复刻），
  // 门装物件口径沿第 6/7 章的工程（只搬数值不重讲层级原理）；
  // 参照物天生零偏差，它的存在让「待验资产差多少」有肉眼可比的基准
  const reference = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: '#7a5230' });
  const postGeo = new THREE.BoxGeometry(0.12, 2.2, 0.14);
  const leftPost = new THREE.Mesh(postGeo, frameMat);
  leftPost.position.set(-0.51, 1.1, 0);
  const rightPost = new THREE.Mesh(postGeo, frameMat);
  rightPost.position.set(0.51, 1.1, 0);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.12, 0.14), frameMat);
  lintel.position.set(0, 2.14, 0);
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 2.1, 0.06),
    new THREE.MeshStandardMaterial({ color: '#4a9eda' }),
  );
  panel.position.set(0, 1.05, 0);
  // 顶部尖标与 +x 侧门把是刻意的不对称性：躺倒后尖标指向水平方向，一眼可辨
  const spike = new THREE.Mesh(
    new THREE.ConeGeometry(0.15, 0.25, 32),
    new THREE.MeshStandardMaterial({ color: '#e0a63f' }),
  );
  spike.position.set(0, 2.325, 0);
  const handle = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.06, 0.1),
    new THREE.MeshStandardMaterial({ color: '#e0a63f' }),
  );
  handle.position.set(0.33, 1.05, 0.08);
  reference.add(leftPost, rightPost, lintel, panel, spike, handle);
  reference.position.set(REFERENCE_X, 0, 0);
  bothRoot.add(reference);

  // 待验资产挂点：glb 根节点挂进来后保持原点在挂点位置，
  // Pivot 断言比对的是资产自身原点与包围盒底面中心，挂点平移不干扰判定
  const assetMount = new THREE.Group();
  assetMount.position.set(ASSET_X, 0, 0);
  bothRoot.add(assetMount);

  return { scene, bothRoot, assetMount };
}
