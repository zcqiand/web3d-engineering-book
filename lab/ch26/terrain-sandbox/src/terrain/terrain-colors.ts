/**
 * 高程分带着色 —— 顶点色路线：按归一化高程把顶点落进固定分带，
 * 各带颜色值为模块级常量（可断言：同带同色，色值确定不漂移）。
 */
import * as THREE from 'three';

/** 高程分带：stopFrom/stopTo 为归一化高程区间（左闭右开），color 为固定色值 */
export interface ElevationBand {
  name: string;
  stopFrom: number;
  stopTo: number;
  color: number;
}

/** 分带表：低→高四带，色值为本模块冻结常量（selftest B 组逐项断言） */
export const ELEVATION_BANDS: readonly ElevationBand[] = [
  { name: '低地草甸', stopFrom: 0.0, stopTo: 0.35, color: 0x4f7a3a },
  { name: '缓坡林地', stopFrom: 0.35, stopTo: 0.62, color: 0x5e8b46 },
  { name: '山脊岩地', stopFrom: 0.62, stopTo: 0.85, color: 0x8a806e },
  { name: '高峰雪盖', stopFrom: 0.85, stopTo: 1.0, color: 0xe9edf0 },
];

/** 归一化高程 → 分带序号（越界钳制到首末带） */
export function bandIndexAt(normalized: number): number {
  const t = Math.min(Math.max(normalized, 0), 1);
  for (let i = ELEVATION_BANDS.length - 1; i >= 0; i -= 1) {
    const band = ELEVATION_BANDS[i];
    if (t >= band.stopFrom) return i;
  }
  return 0;
}

/** 颜色 hex → 线性 RGB 三分量（0..1） */
export function bandColorAt(index: number): [number, number, number] {
  const color = new THREE.Color(ELEVATION_BANDS[index].color);
  return [color.r, color.g, color.b];
}

/** 把分带顶点色写进地形网格的 color 属性（高程取顶点 y / heightScale 归一化） */
export function applyElevationBands(geometry: THREE.BufferGeometry, heightScale: number): void {
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    const normalized = position.getY(i) / heightScale;
    const [r, g, b] = bandColorAt(bandIndexAt(normalized));
    colors[i * 3 + 0] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}
