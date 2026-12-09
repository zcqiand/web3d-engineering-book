/**
 * 散布资产 prototype 程序化生成 —— 沿 ch24/ch25 工艺（固定种子确定性生成，
 * 零外部模型文件零新依赖）。两族单变体：植被族 tree-a / 岩石族 rock-a。
 * 单件面数在 ch11 红线内（<30000 三角面），面数/顶点数从生成几何实测统计，
 * scatter-catalog.json 登记件与这里逐项对账（selftest D 组，禁手填）。
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** 种子固定的确定性伪随机（mulberry32，沿 ch23/ch24/ch25 判例） */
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

/** 种子噪声贴图：RGBA Uint8 DataTexture，同种子同尺寸逐位一致（沿 ch25 工艺） */
function createNoiseTexture(seed: number, size: number): THREE.DataTexture {
  const random = mulberry32(seed);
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

/** prototype 资产：三样（几何/贴图/材质）+ 实测统计 + 显式 dispose */
export interface ProtoAsset {
  family: 'tree' | 'rock';
  geometry: THREE.BufferGeometry;
  texture: THREE.DataTexture;
  material: THREE.MeshStandardMaterial;
  stats: { vertices: number; triangles: number };
  dispose(): void;
}

/** 从生成几何实测统计（顶点数=position 计数，面数=索引数/3，非索引几何=顶点数/3） */
function measureStats(geometry: THREE.BufferGeometry) {
  const index = geometry.getIndex();
  const vertices = geometry.attributes.position.count;
  return {
    vertices,
    triangles: index ? index.count / 3 : vertices / 3,
  };
}

/** 位移到族内相对位置再参与合并 */
function placed(geometry: THREE.BufferGeometry, x: number, y: number, z: number): THREE.BufferGeometry {
  geometry.applyMatrix4(new THREE.Matrix4().makeTranslation(x, y, z));
  return geometry;
}

function wrapProto(
  family: ProtoAsset['family'],
  geometry: THREE.BufferGeometry,
  texture: THREE.DataTexture,
  material: THREE.MeshStandardMaterial,
): ProtoAsset {
  return {
    family,
    geometry,
    texture,
    material,
    stats: measureStats(geometry),
    dispose(): void {
      // 三样逐一显式 dispose（贴图→材质→几何，先拆引用面再卸数据体）
      texture.dispose();
      material.dispose();
      geometry.dispose();
    },
  };
}

/** 植被族 tree-a：树干（七棱柱）+ 两层锥形树冠拼装，根基在 y=0 */
function buildProtoTree(): ProtoAsset {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(placed(new THREE.CylinderGeometry(0.09, 0.14, 1.3, 7), 0, 0.65, 0));
  parts.push(placed(new THREE.ConeGeometry(0.55, 1.1, 8), 0, 1.6, 0));
  parts.push(placed(new THREE.ConeGeometry(0.4, 0.9, 8), 0, 2.2, 0));
  const geometry = mergeGeometries(parts);
  const texture = createNoiseTexture(2601, 128);
  const material = new THREE.MeshStandardMaterial({
    map: texture, color: 0x3f6f34, roughness: 0.85, metalness: 0.02,
  });
  return wrapProto('tree', geometry, texture, material);
}

/** 岩石族 rock-a：二十面体细分一级 + 顶点确定性扰动（角点同址同扰动，网格不裂缝） */
function buildProtoRock(): ProtoAsset {
  const geometry = new THREE.IcosahedronGeometry(0.6, 1);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    // 扰动量由量化坐标哈希决定：同一空间角点拿到同一扰动，水密不裂
    const qx = Math.round(x * 100);
    const qy = Math.round(y * 100);
    const qz = Math.round(z * 100);
    const jitter = 0.85 + hashJitter(qx, qy, qz) * 0.35;
    position.setXYZ(i, x * jitter, y * jitter * 0.75, z * jitter);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  const texture = createNoiseTexture(2602, 128);
  const material = new THREE.MeshStandardMaterial({
    map: texture, color: 0x7d7a72, roughness: 0.95, metalness: 0.01, flatShading: true,
  });
  return wrapProto('rock', geometry, texture, material);
}

/** 量化坐标哈希 → [0,1)（确定性，与格点噪声同族工艺） */
function hashJitter(ix: number, iy: number, iz: number): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** 两族 prototype 齐备（植被/岩石），散布场装配一次取全 */
export function buildAllPrototypes(): { tree: ProtoAsset; rock: ProtoAsset } {
  return { tree: buildProtoTree(), rock: buildProtoRock() };
}
