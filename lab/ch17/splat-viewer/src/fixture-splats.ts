import * as THREE from 'three';
import type { PackedSplats } from '@sparkjsdev/spark';

/**
 * 冒烟测试夹具（fixture）：程序化生成的确定性高斯点云。
 *
 * 为什么用程序化夹具：真实照片重建的 .ply 产出由训练环节另行生成（第 17 章
 * 拍摄-重建-训练链路），在训练产出到位之前，渲染冒烟需要一份「不依赖外部
 * 文件、每次运行逐字节一致」的点云。章节正文只引用真实重建产出，不引用本
 * 夹具——夹具仅用于验证「spark 渲染管线 + 相机交互 + 网格共存」这条接入链
 * 本身是通的。
 *
 * 形状：彩虹环面（主结构）+ 中心球核（提供近景深度层次），共约 900 个
 * splat。随机数用固定种子的 mulberry32，保证任何机器上形状完全一致。
 */

/** 固定种子 PRNG：夹具要求确定性，禁用 Math.random 之类的不可复现源 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const FIXTURE_NOTE = 'smoke fixture: procedural rainbow torus (not a real rebuild output)';

const TORUS_SPLATS = 700;
const CORE_SPLATS = 200;
const TORUS_MAJOR_R = 1.2;
const TORUS_MINOR_R = 0.45;

/**
 * 把夹具 splat 逐个压入 spark 的 PackedSplats 缓冲。
 * 该函数签名与 SplatMesh 的 constructSplats 回调直接对齐，
 * 由 main.ts 以 new SplatMesh({ constructSplats: buildFixtureSplats }) 消费。
 */
export function buildFixtureSplats(packed: PackedSplats): void {
  const rand = mulberry32(20261208);
  const center = new THREE.Vector3();
  const scales = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const color = new THREE.Color();

  packed.ensureSplats(TORUS_SPLATS + CORE_SPLATS);

  // 环面主体：沿主圆周走 hue（彩虹环），管半径方向抖动给出厚度感。
  // 各向异性 scale 是 3DGS 数据的常态（椭球而非均匀球），这里照实模拟。
  for (let i = 0; i < TORUS_SPLATS; i++) {
    const t = (i / TORUS_SPLATS) * Math.PI * 2;
    const tube = rand() * Math.PI * 2;
    const minor = Math.sqrt(rand()) * TORUS_MINOR_R;
    center.set(
      (TORUS_MAJOR_R + minor * Math.cos(tube)) * Math.cos(t),
      minor * Math.sin(tube),
      (TORUS_MAJOR_R + minor * Math.cos(tube)) * Math.sin(t),
    );
    // 高斯椭球的三个轴尺度各不相同，量级与真实重建产出的细碎椭球相当
    scales.set(0.015 + rand() * 0.03, 0.01 + rand() * 0.02, 0.015 + rand() * 0.03);
    euler.set(rand() * Math.PI * 2, rand() * Math.PI * 2, rand() * Math.PI * 2);
    quaternion.setFromEuler(euler);
    color.setHSL(t / (Math.PI * 2), 0.85, 0.55);
    packed.pushSplat(center, scales, quaternion, 0.85, color);
  }

  // 中心球核：白-暖色渐变的近景层，验证遮挡与混合路径都工作
  for (let i = 0; i < CORE_SPLATS; i++) {
    // 球面均匀采样：用 arccos 反变换避免极点聚集
    const u = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    const r = 0.55 * Math.cbrt(rand());
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    center.set(r * s * Math.cos(phi), r * u, r * s * Math.sin(phi));
    scales.set(0.02 + rand() * 0.025, 0.02 + rand() * 0.025, 0.02 + rand() * 0.025);
    euler.set(rand() * Math.PI * 2, rand() * Math.PI * 2, rand() * Math.PI * 2);
    quaternion.setFromEuler(euler);
    color.setHSL(0.08 + rand() * 0.06, 0.55, 0.7);
    packed.pushSplat(center, scales, quaternion, 0.8, color);
  }
}
