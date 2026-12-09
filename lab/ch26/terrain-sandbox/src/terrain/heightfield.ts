/**
 * 高程噪声地形模块 —— 噪声函数自研最小实现（值噪声 + 多倍频叠加，零新依赖，R7）。
 * 链路：噪声场 → 平面网格顶点高程写入 → 法线计算 → 高程分带顶点色（着色属性随网格交付）。
 * 参数组织沿第 13 章参数树思路：配置=纯数据值对象，参数集中/可调/可版本化，零行为。
 */
import * as THREE from 'three';
import { applyElevationBands } from './terrain-colors.ts';

/** 地形配置值对象：噪声参数 + 散布约束共用一棵参数树（接口契约冻结面） */
export interface TerrainConfig {
  seed: number;
  octaves: number;
  scale: number;
  heightScale: number;
  treeDensity: number;
  slopeMaxDeg: number;
  heightMin: number;
  heightMax: number;
}

/** 缺省配置：千棵树档密度、中段高程带为植被约束带 */
export const DEFAULT_TERRAIN_CONFIG: TerrainConfig = {
  seed: 20261209,
  octaves: 5,
  scale: 0.032,
  heightScale: 14,
  treeDensity: 1,
  slopeMaxDeg: 25,
  heightMin: 2.5,
  heightMax: 8.5,
};

/** 世界尺度：地形为 WORLD_SIZE 见方的平面网格 */
export const WORLD_SIZE = 120;
export const SEGMENTS = 120;

/** 整数格点哈希：确定性伪随机的噪声基石，同 seed 同格点同值（逐位可复现） */
function hash2(ix: number, iz: number, seed: number): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** 平滑衰减曲线（值噪声插值加权） */
function fade(t: number): number {
  return t * t * (3 - 2 * t);
}

/** 单倍频值噪声：双线性插值四角格点哈希值，输出 [0,1] */
function valueNoise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fz = fade(z - iz);
  const v00 = hash2(ix, iz, seed);
  const v10 = hash2(ix + 1, iz, seed);
  const v01 = hash2(ix, iz + 1, seed);
  const v11 = hash2(ix + 1, iz + 1, seed);
  const a = v00 + (v10 - v00) * fx;
  const b = v01 + (v11 - v01) * fx;
  return a + (b - a) * fz;
}

/** 多倍频叠加（分形噪声）：逐倍频频率翻倍、幅度减半，归一化回 [0,1] */
export function fbm(x: number, z: number, config: TerrainConfig): number {
  let sum = 0;
  let amplitude = 1;
  let frequency = config.scale;
  let total = 0;
  for (let o = 0; o < config.octaves; o += 1) {
    sum += valueNoise(x * frequency, z * frequency, config.seed + o * 1013) * amplitude;
    total += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return sum / total;
}

/** 高程场接口（契约冻结面）：世界坐标采样 + 地形网格 + 显式 dispose */
export interface Heightfield {
  /** 世界坐标高程采样：与网格顶点写入同一噪声场，散布侧按此取地表高度 */
  sample(x: number, z: number): number;
  /** 地形网格：已写入顶点高程、已算法线、已挂高程分带着色属性 */
  geometry: THREE.BufferGeometry;
  dispose(): void;
}

/** 高程场工厂：噪声场 → 网格位移 → 法线 → 分带着色，一次建齐 */
export function createHeightfield(config: TerrainConfig): Heightfield {
  const sample = (x: number, z: number): number => fbm(x, z, config) * config.heightScale;

  const geometry = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, SEGMENTS, SEGMENTS);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    position.setY(i, sample(x, z));
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  // 高程分带顶点色随网格交付：装配层只需开 vertexColors 材质即有着色面
  applyElevationBands(geometry, config.heightScale);

  return {
    sample,
    geometry,
    dispose(): void {
      geometry.dispose();
    },
  };
}
