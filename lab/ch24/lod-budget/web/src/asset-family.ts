/**
 * 演示资产族生成器 —— 同一资产的 high/mid/low 三档精度，程序化生成（固定种子，
 * 沿 ch23 mulberry32 判例），零外部资产依赖：几何用球段数分档，贴图用种子噪声
 * DataTexture 分辨率分档。三档同轮廓同材质参数，保证切换目验只差精度不差形状。
 */
import * as THREE from 'three';
import type { LodTier } from './lod-controller.ts';

/** 每档生成参数：球段数（几何精度）与贴图边长（纹理精度） */
export interface TierSpec {
  sphereWidthSegments: number;
  sphereHeightSegments: number;
  textureSize: number;
}

/** 三档参数表：high 精细、mid 居中、low 最粗 */
export const TIER_SPECS: Record<LodTier, TierSpec> = {
  high: { sphereWidthSegments: 96, sphereHeightSegments: 64, textureSize: 256 },
  mid: { sphereWidthSegments: 48, sphereHeightSegments: 32, textureSize: 128 },
  low: { sphereWidthSegments: 16, sphereHeightSegments: 12, textureSize: 64 },
};

/** 种子固定的确定性伪随机（沿 ch23 判例） */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 种子噪声贴图：RGBA Uint8 DataTexture，同种子同尺寸逐位一致 */
export function createTierTexture(tier: LodTier): THREE.DataTexture {
  const spec = TIER_SPECS[tier];
  const size = spec.textureSize;
  const random = mulberry32(2024 + size);
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i += 1) {
    data[i * 4 + 0] = Math.floor(random() * 255);
    data[i * 4 + 1] = Math.floor(random() * 255);
    data[i * 4 + 2] = Math.floor(random() * 255);
    data[i * 4 + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.needsUpdate = true;
  return texture;
}

/** 单档资产：几何+贴图+材质（每档独立一套，供释放管理器逐一处置） */
export interface TierAsset {
  tier: LodTier;
  geometry: THREE.BufferGeometry;
  texture: THREE.DataTexture;
  material: THREE.MeshStandardMaterial;
  stats: { vertices: number; triangles: number; textureSize: number };
}

/** 生成某档资产：球体几何（顶点数随段数分档）+ 种子噪声贴图 */
export function createTierAsset(tier: LodTier): TierAsset {
  const spec = TIER_SPECS[tier];
  const geometry = new THREE.SphereGeometry(1, spec.sphereWidthSegments, spec.sphereHeightSegments);
  const texture = createTierTexture(tier);
  const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.65, metalness: 0.1 });
  const triangles = spec.sphereWidthSegments * spec.sphereHeightSegments * 2;
  return {
    tier,
    geometry,
    texture,
    material,
    stats: {
      vertices: (spec.sphereWidthSegments + 1) * (spec.sphereHeightSegments + 1),
      triangles,
      textureSize: spec.textureSize,
    },
  };
}
