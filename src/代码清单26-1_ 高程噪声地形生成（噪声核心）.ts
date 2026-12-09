/** 整数格点哈希：确定性伪随机的噪声基石，同 seed 同格点同值（逐位可复现） */
function hash2(ix: number, iz: number, seed: number): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// …（余略：平滑衰减曲线 fade）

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