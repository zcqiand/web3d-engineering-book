import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
// glb 用运行期 URL 解析而非静态 ?url 导入：Blender 侧尚未产出 glb 时页面仍能正常
// 打开（静态导入缺文件会让 dev 直接报错阻塞整个演示），验证环节自身给出加载失败提示
const glbUrl = new URL('../assets/pbr-roundtrip.glb', import.meta.url).href;

// glTF 回环验证：加载 Blender 侧导出的 pbr-roundtrip.glb，把材质参数与导出前的
// 记录逐项对位——「白模之谜」的本章内验证口径：参数语义与导出口径错位即丢失
// （只作现象层面的判定；错位的系统性根因展开留后续章）。验证成立的标准=双材质
// 的 metalness/roughness/baseColor 与导出前记录一致，即参数语义对位成立。

/** 导出前记录的形状：与 scripts/blender/make_pbr.glb.py 的 print 记录逐字段对应 */
interface RecordedMaterial {
  readonly name: string;
  readonly metalness: number;
  readonly roughness: number;
  /** baseColor 以线性空间记录（Blender 的场景参照色即线性值，glTF 直接承载） */
  readonly baseColor: readonly [number, number, number];
}

/** 导出前记录（与 make_pbr.glb.py 打印的 recorded 清单一致，改脚本须同步改这里） */
const RECORDED: readonly RecordedMaterial[] = [
  { name: 'PBR_Metal', metalness: 1.0, roughness: 0.25, baseColor: [1.0, 0.766, 0.336] },
  { name: 'PBR_Wood', metalness: 0.0, roughness: 0.6, baseColor: [0.55, 0.35, 0.18] },
];

/** 标量容差 0.01（glTF 因子为 JSON 数值，往返误差远小于此）；颜色容差 2/255 一个量化台阶 */
const SCALAR_EPS = 0.01;
const COLOR_EPS = 2 / 255;

function compareMaterial(mesh: THREE.Mesh, recorded: RecordedMaterial): boolean {
  const mat = mesh.material as THREE.MeshStandardMaterial;
  // 加载侧的 Color 处于工作色彩空间（sRGB），读回线性值才能与导出前的线性记录对位
  const linear = new THREE.Color();
  mat.color.getRGB(linear, THREE.LinearSRGBColorSpace);
  const checks: readonly [string, number, number, number][] = [
    ['metalness', mat.metalness, recorded.metalness, SCALAR_EPS],
    ['roughness', mat.roughness, recorded.roughness, SCALAR_EPS],
    ['baseColor.r', linear.r, recorded.baseColor[0], COLOR_EPS],
    ['baseColor.g', linear.g, recorded.baseColor[1], COLOR_EPS],
    ['baseColor.b', linear.b, recorded.baseColor[2], COLOR_EPS],
  ];
  let alive = true;
  for (const [label, actual, expected, eps] of checks) {
    const ok = Math.abs(actual - expected) <= eps;
    if (!ok) alive = false;
    console.log(`[roundtrip] ${recorded.name}.${label}: 导出前=${expected.toFixed(3)} 回环后=${actual.toFixed(3)} ${ok ? '存活' : '丢失'}`);
  }
  return alive;
}

/** 回环验证入口：加载 glb → 逐材质对位 → console 输出参数存活清单；任一项丢失即抛错 */
export function verifyRoundtrip(): void {
  new GLTFLoader().load(
    glbUrl,
    (gltf) => {
      const meshes = new Map<string, THREE.Mesh>();
      gltf.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) meshes.set(obj.name, obj);
      });
      let allAlive = true;
      for (const recorded of RECORDED) {
        const mesh = meshes.get(recorded.name);
        if (mesh === undefined) {
          console.error(`[roundtrip] ${recorded.name}: 网格缺失，回环验证失败`);
          allAlive = false;
          continue;
        }
        allAlive = compareMaterial(mesh, recorded) && allAlive;
      }
      if (!allAlive) throw new Error('glTF 回环验证失败：存在丢失参数（见上方存活清单）');
      console.log('[roundtrip] 回环验证通过：双材质参数语义对位成立，导出不丢失');
    },
    undefined,
    (err) => console.error('[roundtrip] glb 加载失败（先跑 make_pbr.glb.py 产出 assets/pbr-roundtrip.glb）', err),
  );
}
