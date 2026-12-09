/**
 * 程序化资产族生成器 —— 沿 ch24 工艺（固定种子确定性生成、零外部模型文件零新依赖）。
 * 三资产族：座椅（三变体）/内饰（两变体）/氛围灯（单变体）。
 * 每个变体 = 几何（BoxGeometry/CylinderGeometry 参数化拼装后合并）+ 种子噪声贴图（DataTexture）
 * + 材质，三样字段口径与装配层 DisposableAsset 对账（geometry/texture/material）。
 * 面数/顶点数从生成的几何实测统计，asset-families.json 的元数据必须与这里的输出一致
 * （selftest 逐项对账），座椅/内饰为道具类，面数红线判定归第 11 章口径（只引用不复算）。
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** 种子固定的确定性伪随机（沿 ch23/ch24 判例） */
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
export function createFamilyTexture(seed: number, size: number): THREE.DataTexture {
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

/** 单变体资产：三样字段口径 + 场景对象 + 实测统计 */
export interface FamilyVariant {
  /** 变体名（与配置状态枚举逐字一致，如 seat-a） */
  variant: string;
  geometry: THREE.BufferGeometry;
  texture: THREE.DataTexture;
  material: THREE.MeshStandardMaterial;
  /** 场景对象：单网格（几何已合并），装配层与切换管理器都以此为挂载单位 */
  object: THREE.Mesh;
  stats: { vertices: number; triangles: number; textureSize: number };
}

/** 资产族：同族多态的变体集合 */
export interface AssetFamily {
  /** 族标识：与配置状态字段一一对应（seat→seatVariant，trim→trimVariant，ambient 无变体键） */
  id: 'seat' | 'trim' | 'ambient';
  name: string;
  variants: FamilyVariant[];
}

/** 从合并后的几何实测统计（顶点数=position 计数，面数=索引数/3） */
function measureStats(geometry: THREE.BufferGeometry, textureSize: number) {
  const index = geometry.getIndex();
  return {
    vertices: geometry.attributes.position.count,
    triangles: index ? index.count / 3 : 0,
    textureSize,
  };
}

/** 平移变换工具：把子几何摆到族内相对位置再参与合并 */
function placed(geometry: THREE.BufferGeometry, x: number, y: number, z: number): THREE.BufferGeometry {
  geometry.applyMatrix4(new THREE.Matrix4().makeTranslation(x, y, z));
  return geometry;
}

/** 旋转+平移复合变换工具（靠背倾角用） */
function posed(
  geometry: THREE.BufferGeometry,
  rotX: number,
  x: number,
  y: number,
  z: number,
): THREE.BufferGeometry {
  const matrix = new THREE.Matrix4().makeRotationX(rotX).setPosition(x, y, z);
  geometry.applyMatrix4(matrix);
  return geometry;
}

/** 变体参数面：尺寸/倾角/颜色/种子/贴图边长都参数化，变体间只差参数 */
interface VariantSpec {
  cushion: [number, number, number];
  backrest: [number, number, number];
  backTilt: number;
  legRadius: number;
  legHeight: number;
  color: number;
  seed: number;
  textureSize: number;
  headrest: boolean;
  armrests: boolean;
}

const SEAT_SPECS: Record<string, VariantSpec> = {
  'seat-a': {
    cushion: [0.9, 0.12, 0.8], backrest: [0.9, 0.7, 0.1], backTilt: -0.12,
    legRadius: 0.035, legHeight: 0.25, color: 0x9a6b3f, seed: 2501, textureSize: 512,
    headrest: false, armrests: false,
  },
  'seat-b': {
    cushion: [0.94, 0.14, 0.84], backrest: [0.94, 0.74, 0.12], backTilt: -0.18,
    legRadius: 0.04, legHeight: 0.28, color: 0x2e2a28, seed: 2502, textureSize: 512,
    headrest: true, armrests: false,
  },
  'seat-c': {
    cushion: [0.98, 0.16, 0.88], backrest: [0.98, 0.78, 0.14], backTilt: -0.24,
    legRadius: 0.045, legHeight: 0.3, color: 0x1f3a4d, seed: 2503, textureSize: 1024,
    headrest: true, armrests: true,
  },
};

/** 座椅单变体生成：坐垫+靠背（带倾角）+四腿（+头枕/扶手按参数）合并为单网格 */
function buildSeatVariant(variant: string, spec: VariantSpec): FamilyVariant {
  const parts: THREE.BufferGeometry[] = [];
  const cushion = placed(
    new THREE.BoxGeometry(...spec.cushion), 0, spec.legHeight + spec.cushion[1] / 2, 0,
  );
  parts.push(cushion);
  const backCenterY = spec.legHeight + spec.cushion[1] + spec.backrest[1] / 2 - 0.05;
  parts.push(posed(
    new THREE.BoxGeometry(...spec.backrest), spec.backTilt, 0, backCenterY, -spec.cushion[2] / 2 + 0.05,
  ));
  const legOffsets: Array<[number, number]> = [
    [-0.35, 0.3], [0.35, 0.3], [-0.35, -0.3], [0.35, -0.3],
  ];
  for (const [lx, lz] of legOffsets) {
    parts.push(placed(
      new THREE.CylinderGeometry(spec.legRadius, spec.legRadius, spec.legHeight, 10),
      lx, spec.legHeight / 2, lz,
    ));
  }
  if (spec.headrest) {
    parts.push(posed(
      new THREE.BoxGeometry(0.4, 0.18, 0.1), spec.backTilt, 0, backCenterY + spec.backrest[1] / 2 + 0.12,
      -spec.cushion[2] / 2 + 0.05,
    ));
  }
  if (spec.armrests) {
    for (const ax of [-0.55, 0.55]) {
      parts.push(placed(
        new THREE.BoxGeometry(0.08, 0.06, 0.6), ax, spec.legHeight + spec.cushion[1] + 0.12, 0,
      ));
    }
  }
  const geometry = mergeGeometries(parts);
  const texture = createFamilyTexture(spec.seed, spec.textureSize);
  // 氛围灯受体初始自发光强度为 0：开灯后由联动模块按配置强度驱动
  const material = new THREE.MeshStandardMaterial({
    map: texture, color: spec.color, roughness: 0.7, metalness: 0.08,
    emissive: new THREE.Color(0xffd9a0), emissiveIntensity: 0,
  });
  const object = new THREE.Mesh(geometry, material);
  object.name = `seat-${variant}`;
  return {
    variant,
    geometry,
    texture,
    material,
    object,
    stats: measureStats(geometry, spec.textureSize),
  };
}

const TRIM_SPECS: Record<string, VariantSpec> = {
  'trim-a': {
    cushion: [1.6, 0.06, 0.3], backrest: [0.5, 0.3, 0.6], backTilt: 0,
    legRadius: 0.02, legHeight: 0.1, color: 0x35383d, seed: 2601, textureSize: 512,
    headrest: false, armrests: false,
  },
  'trim-b': {
    cushion: [1.6, 0.06, 0.3], backrest: [0.5, 0.3, 0.6], backTilt: 0,
    legRadius: 0.02, legHeight: 0.1, color: 0x6b4a2f, seed: 2602, textureSize: 1024,
    headrest: false, armrests: true,
  },
};

/** 内饰单变体生成：仪表台横板+中控立板（+木纹饰条按参数）合并为单网格 */
function buildTrimVariant(variant: string, spec: VariantSpec): FamilyVariant {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(placed(new THREE.BoxGeometry(...spec.cushion), 0, 0.55, -0.9));
  parts.push(posed(
    new THREE.BoxGeometry(...spec.backrest), -0.35, 0, 0.72, -0.9 + 0.15,
  ));
  if (spec.armrests) {
    // trim-b 专属饰条：薄板参数差异即变体差异的一部分
    parts.push(placed(new THREE.BoxGeometry(1.6, 0.02, 0.06), 0, 0.62, -0.72));
  }
  const geometry = mergeGeometries(parts);
  const texture = createFamilyTexture(spec.seed, spec.textureSize);
  const material = new THREE.MeshStandardMaterial({
    map: texture, color: spec.color, roughness: 0.55, metalness: 0.15,
    emissive: new THREE.Color(0xffd9a0), emissiveIntensity: 0,
  });
  const object = new THREE.Mesh(geometry, material);
  object.name = `trim-${variant}`;
  return {
    variant,
    geometry,
    texture,
    material,
    object,
    stats: measureStats(geometry, spec.textureSize),
  };
}

/** 氛围灯族单变体：灯带本体网格（自发光材质，开关/强度由联动模块驱动） */
function buildAmbientVariant(): FamilyVariant {
  const parts: THREE.BufferGeometry[] = [];
  // 门板氛围灯带两根 + 顶棚灯带一根，薄板拼装
  parts.push(placed(new THREE.BoxGeometry(0.02, 0.5, 1.4), -1.1, 0.5, 0));
  parts.push(placed(new THREE.BoxGeometry(0.02, 0.5, 1.4), 1.1, 0.5, 0));
  parts.push(placed(new THREE.BoxGeometry(1.8, 0.02, 0.06), 0, 1.05, -0.3));
  const geometry = mergeGeometries(parts);
  const texture = createFamilyTexture(2701, 64);
  const material = new THREE.MeshStandardMaterial({
    map: texture, color: 0x222222, roughness: 0.4, metalness: 0.1,
    emissive: new THREE.Color(0xffc06a), emissiveIntensity: 0,
  });
  const object = new THREE.Mesh(geometry, material);
  object.name = 'ambient-strip-a';
  // 受体标记：氛围灯联动模块按此标记在场景中找到受照材质并驱动其参数
  object.userData.ambientReceptive = true;
  return {
    variant: 'strip-a',
    geometry,
    texture,
    material,
    object,
    stats: measureStats(geometry, 64),
  };
}

/** 座椅族（三变体） */
export function buildSeatFamily(): AssetFamily {
  return {
    id: 'seat',
    name: '座椅族',
    variants: Object.keys(SEAT_SPECS).map((variant) => buildSeatVariant(variant, SEAT_SPECS[variant])),
  };
}

/** 内饰族（两变体） */
export function buildTrimFamily(): AssetFamily {
  return {
    id: 'trim',
    name: '内饰族',
    variants: Object.keys(TRIM_SPECS).map((variant) => buildTrimVariant(variant, TRIM_SPECS[variant])),
  };
}

/** 氛围灯族（单变体，开关/强度走配置状态 ambient 字段） */
export function buildAmbientFamily(): AssetFamily {
  return {
    id: 'ambient',
    name: '氛围灯族',
    variants: [buildAmbientVariant()],
  };
}

/** 三资产族齐备（座椅/内饰/氛围灯），装配层一次取全 */
export function buildAllFamilies(): AssetFamily[] {
  return [buildSeatFamily(), buildTrimFamily(), buildAmbientFamily()];
}
