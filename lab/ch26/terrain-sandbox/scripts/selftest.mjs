/**
 * ch26 terrain-sandbox selftest —— 纯 Node 运行，无浏览器无 WebGL：
 *   node scripts/selftest.mjs
 * 断言组（按接口契约产出第 2 项；纯逻辑可断言的先断言，装配集成断言归装配侧，沿 ch24 判例①契约）：
 *   A 组：heightfield 噪声场确定性（同 seed 逐位一致）+ 地形网格期望值     [地形/散布模块]
 *   B 组：terrain-colors 分带着色（各带颜色值确定 + 全顶点色落带内）       [地形/散布模块]
 *   C 组：scatter-rules 散布规则（违规数=0 + 计数可复现 + 约束筛在起作用） [地形/散布模块]
 *   D 组：prototypes 面数红线 + scatter-catalog.json 元数据逐项对账        [地形/散布模块]
 *   E 组：instanced-scatter 实例化渲染接入（两族各一网格 + 释放边界）      [地形/散布模块]
 *   F 组：装配集成断言（demo 场景装配全链、性能读数面）                    [装配侧，本件零产出]
 * 本文件为 .mjs 纯 JS（Node 只对 .ts 入口做类型剥离），TS 语法零出现。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as THREE from 'three';
import {
  createHeightfield,
  DEFAULT_TERRAIN_CONFIG,
  WORLD_SIZE,
  SEGMENTS,
} from '../src/terrain/heightfield.ts';
import { ELEVATION_BANDS, bandIndexAt, bandColorAt } from '../src/terrain/terrain-colors.ts';
import {
  mulberry32,
  makeTreeRules,
  makeRockRules,
  scatterPoints,
  countViolations,
  pointSlopeDeg,
} from '../src/scatter/scatter-rules.ts';
import { buildAllPrototypes } from '../src/assets/prototypes.ts';
import { createScatterField } from '../src/scatter/instanced-scatter.ts';

const here = dirname(fileURLToPath(import.meta.url));

let passed = 0;
let failed = 0;

function check(label, condition, detail) {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${label}  (${detail})`);
  } else {
    failed += 1;
    console.log(`FAIL  ${label}  (${detail})`);
  }
}

// ============ A 组：heightfield 噪声场确定性 + 地形网格期望值 ============
{
  const hf1 = createHeightfield(DEFAULT_TERRAIN_CONFIG);
  const hf2 = createHeightfield(DEFAULT_TERRAIN_CONFIG);
  const rng = mulberry32(42);
  let identical = true;
  for (let i = 0; i < 300; i += 1) {
    const x = (rng() * 2 - 1) * (WORLD_SIZE / 2);
    const z = (rng() * 2 - 1) * (WORLD_SIZE / 2);
    if (hf1.sample(x, z) !== hf2.sample(x, z)) {
      identical = false;
      break;
    }
  }
  check('A1 same seed bitwise identical', identical, '300 probes all ===');

  const otherConfig = { ...DEFAULT_TERRAIN_CONFIG, seed: DEFAULT_TERRAIN_CONFIG.seed + 1 };
  const hf3 = createHeightfield(otherConfig);
  let differs = false;
  for (let i = 0; i < 50 && !differs; i += 1) {
    const x = i * 2.1;
    if (hf1.sample(x, 0) !== hf3.sample(x, 0)) differs = true;
  }
  check('A2 different seed differs', differs, 'seed+1 field diverges');

  const expectedVertices = (SEGMENTS + 1) * (SEGMENTS + 1);
  const geometry = hf1.geometry;
  check('A3 terrain vertex count = expected', geometry.attributes.position.count === expectedVertices,
    `vertices=${geometry.attributes.position.count} expected=${expectedVertices}`);
  const expectedTriangles = SEGMENTS * SEGMENTS * 2;
  check('A4 terrain triangle count = expected', geometry.index !== null && geometry.index.count / 3 === expectedTriangles,
    `triangles=${geometry.index ? geometry.index.count / 3 : 0} expected=${expectedTriangles}`);

  let inRange = true;
  const rng2 = mulberry32(7);
  for (let i = 0; i < 300; i += 1) {
    const h = hf1.sample((rng2() * 2 - 1) * (WORLD_SIZE / 2), (rng2() * 2 - 1) * (WORLD_SIZE / 2));
    if (!(h >= 0 && h <= DEFAULT_TERRAIN_CONFIG.heightScale)) {
      inRange = false;
      break;
    }
  }
  check('A5 sample within [0, heightScale]', inRange, `range=[0,${DEFAULT_TERRAIN_CONFIG.heightScale}]`);

  const colorAttr = geometry.attributes.color;
  check('A6 shading attribute attached', colorAttr !== undefined && colorAttr.count === expectedVertices,
    `color count=${colorAttr ? colorAttr.count : 'missing'}`);
  check('A7 normals computed', geometry.attributes.normal !== undefined, 'normal attr present');

  let disposed = false;
  geometry.addEventListener('dispose', () => { disposed = true; });
  hf1.dispose();
  check('A8 dispose releases geometry', disposed, 'dispose event fired');
  hf2.dispose();
  hf3.dispose();
}

// ============ B 组：terrain-colors 分带着色 ============
{
  check('B1 band table shape', ELEVATION_BANDS.length === 4
    && ELEVATION_BANDS[0].stopFrom === 0
    && ELEVATION_BANDS.every((band, i) => i === 0 || band.stopFrom === ELEVATION_BANDS[i - 1].stopTo)
    && ELEVATION_BANDS[ELEVATION_BANDS.length - 1].stopTo === 1,
  `bands=${ELEVATION_BANDS.length} stops contiguous 0→1`);
  const distinct = new Set(ELEVATION_BANDS.map((band) => band.color)).size;
  check('B1b band colors distinct', distinct === ELEVATION_BANDS.length, `distinct=${distinct}`);

  const probes = [[0, 0], [0.3, 0], [0.4, 1], [0.7, 2], [0.9, 3], [1, 3], [-0.5, 0], [2, 3]];
  const idxOk = probes.every(([t, expected]) => bandIndexAt(t) === expected);
  check('B2 bandIndexAt exact', idxOk, probes.map(([t, e]) => `${t}→${e}`).join(' '));

  const colorOk = ELEVATION_BANDS.every((band, i) => {
    const ref = new THREE.Color(band.color);
    const [r, g, b] = bandColorAt(i);
    return r === ref.r && g === ref.g && b === ref.b;
  });
  check('B3 band colors deterministic', colorOk,
    ELEVATION_BANDS.map((band) => `0x${band.color.toString(16)}`).join(','));

  // 全顶点色逐顶点落带内：顶点色存于 Float32 属性，调色板先过同一 Float32 量化再比对
  const hf = createHeightfield(DEFAULT_TERRAIN_CONFIG);
  const colorAttr = hf.geometry.attributes.color;
  const quantize = (v) => new Float32Array([v])[0];
  const palette = new Set(ELEVATION_BANDS.map((band) => {
    const c = new THREE.Color(band.color);
    return `${quantize(c.r)},${quantize(c.g)},${quantize(c.b)}`;
  }));
  let allInPalette = true;
  for (let i = 0; i < colorAttr.count; i += 1) {
    const key = `${colorAttr.getX(i)},${colorAttr.getY(i)},${colorAttr.getZ(i)}`;
    if (!palette.has(key)) {
      allInPalette = false;
      break;
    }
  }
  check('B4 all vertex colors within bands', allInPalette,
    `vertices=${colorAttr.count} palette=${palette.size}`);
  hf.dispose();
}

// ============ C 组：scatter-rules 散布规则 ============
{
  const hf = createHeightfield(DEFAULT_TERRAIN_CONFIG);
  const treeRules = makeTreeRules(DEFAULT_TERRAIN_CONFIG);
  const rockRules = makeRockRules(DEFAULT_TERRAIN_CONFIG);
  const tree1 = scatterPoints(hf, treeRules, DEFAULT_TERRAIN_CONFIG.seed);
  const tree2 = scatterPoints(hf, treeRules, DEFAULT_TERRAIN_CONFIG.seed);
  check('C1 same seed reproducible', JSON.stringify(tree1) === JSON.stringify(tree2),
    `points=${tree1.points.length} rerun identical`);

  check('C2 tree violations = 0', countViolations(hf, treeRules, tree1.points) === 0,
    `trees=${tree1.points.length} violations=0`);
  const rock1 = scatterPoints(hf, rockRules, DEFAULT_TERRAIN_CONFIG.seed + 77);
  check('C2b rock violations = 0', countViolations(hf, rockRules, rock1.points) === 0,
    `rocks=${rock1.points.length} violations=0`);

  const expectedTrees = Math.round(DEFAULT_TERRAIN_CONFIG.treeDensity * 1000);
  check('C3 tree target reached', tree1.points.length === expectedTrees,
    `trees=${tree1.points.length} expected=${expectedTrees}`);
  check('C3b rock target reached', rock1.points.length === rockRules.targetCount,
    `rocks=${rock1.points.length} expected=${rockRules.targetCount}`);

  check('C4 constraints actively filtering', tree1.rejected > 0 && rock1.rejected > 0,
    `rejected trees=${tree1.rejected} rocks=${rock1.rejected}`);

  const treeOtherSeed = scatterPoints(hf, treeRules, DEFAULT_TERRAIN_CONFIG.seed + 1);
  check('C5 different seed different layout', JSON.stringify(treeOtherSeed) !== JSON.stringify(tree1),
    'seed+1 layout diverges');

  // 合成陡坡场：sample 线性 x*5 → 坡度 78.7°，违规计数在陡点位必须非零
  const steep = { sample: (x) => x * 5 };
  const slopeSelf = pointSlopeDeg(steep, 0, 0);
  const steepPoint = { x: 10, z: 0, y: 50, rotationY: 0, scale: 1, slopeDeg: slopeSelf };
  const steepRules = { ...treeRules, minSpacing: 1000 };
  const steepViolations = countViolations(steep, steepRules, [steepPoint]);
  check('C6 steep point flagged', slopeSelf > 78 && steepViolations >= 1,
    `slope=${slopeSelf.toFixed(1)}deg flagged=${steepViolations}`);
  hf.dispose();
}

// ============ D 组：prototypes 红线 + catalog 元数据对账 ============
{
  const catalog = JSON.parse(readFileSync(join(here, '../src/assets/scatter-catalog.json'), 'utf8'));
  const protos = buildAllPrototypes();
  const entries = [['tree', protos.tree], ['rock', protos.rock]];

  const overLimit = entries.filter(([, proto]) => proto.stats.triangles >= 30000);
  check('D1 prototypes within ch11 red line', overLimit.length === 0,
    entries.map(([name, proto]) => `${name}=${proto.stats.triangles}`).join(' ') + ' triangles, limit 30000');

  let mismatched = 0;
  const details = [];
  let rows = 0;
  for (const [key, proto] of entries) {
    const entry = catalog.families.find((item) => item.id === key);
    const row = entry ? entry.variants[0] : undefined;
    rows += 1;
    if (!entry || entry.variantCount !== 1 || !row
      || row.vertices !== proto.stats.vertices || row.triangles !== proto.stats.triangles) {
      mismatched += 1;
      details.push(`${key}: catalog(${row ? row.vertices : '?'}/${row ? row.triangles : '?'}) vs measured(${proto.stats.vertices}/${proto.stats.triangles})`);
    }
  }
  check('D2 catalog matches measured', mismatched === 0,
    mismatched === 0 ? `all ${rows} family rows identical` : details.join('; '));

  const sane = entries.every(([, proto]) => Number.isInteger(proto.stats.vertices)
    && Number.isInteger(proto.stats.triangles) && proto.stats.vertices > 0 && proto.stats.triangles > 0);
  check('D3 stats positive integers', sane,
    entries.map(([name, proto]) => `${name}:${proto.stats.vertices}v/${proto.stats.triangles}t`).join(' '));

  const counter = { texture: 0, material: 0, geometry: 0 };
  protos.tree.texture.addEventListener('dispose', () => { counter.texture += 1; });
  protos.tree.material.addEventListener('dispose', () => { counter.material += 1; });
  protos.tree.geometry.addEventListener('dispose', () => { counter.geometry += 1; });
  protos.tree.dispose();
  check('D4 dispose releases all three', counter.texture === 1 && counter.material === 1 && counter.geometry === 1,
    `tex=${counter.texture} mat=${counter.material} geo=${counter.geometry}`);
  protos.rock.dispose();
}

// ============ E 组：instanced-scatter 实例化渲染接入 ============
{
  const hf = createHeightfield(DEFAULT_TERRAIN_CONFIG);
  const protos = buildAllPrototypes();
  const field = createScatterField(hf, DEFAULT_TERRAIN_CONFIG, protos.tree, protos.rock);

  check('E1 family meshes are InstancedMesh', field.trees instanceof THREE.InstancedMesh
    && field.rocks instanceof THREE.InstancedMesh, 'both families ok');
  check('E2 counts conserved', field.trees.count === field.counts.trees
    && field.rocks.count === field.counts.rocks
    && field.trees.instanceMatrix.array.length === field.counts.trees * 16
    && field.rocks.instanceMatrix.array.length === field.counts.rocks * 16,
    `trees=${field.counts.trees} rocks=${field.counts.rocks}`);
  check('E3 field violations = 0', field.violations === 0, `violations=${field.violations}`);
  check('E4 shared geometry not cloned', field.trees.geometry === protos.tree.geometry
    && field.rocks.geometry === protos.rock.geometry, 'same references');
  check('E5 two distinct family meshes', field.trees !== field.rocks
    && protos.tree.geometry !== protos.rock.geometry, 'families independent');

  let treeDisposed = false;
  let rockDisposed = false;
  let protoGeoDisposed = false;
  field.trees.addEventListener('dispose', () => { treeDisposed = true; });
  field.rocks.addEventListener('dispose', () => { rockDisposed = true; });
  protos.tree.geometry.addEventListener('dispose', () => { protoGeoDisposed = true; });
  field.dispose();
  check('E6 field dispose releases instance meshes', treeDisposed && rockDisposed,
    `trees=${treeDisposed} rocks=${rockDisposed}`);
  check('E7 prototypes survive field dispose', protoGeoDisposed === false,
    'shared assets owned by assets layer, untouched');
  hf.dispose();
}

// ============ 汇总与环境注 ============
console.log('----------------------------------------');
const threePackage = JSON.parse(readFileSync(join(here, '../node_modules/three/package.json'), 'utf8'));
console.log(`ENV  node=${process.version} platform=${process.platform} ${process.arch}`);
console.log(`ENV  three installed=${threePackage.version}`);
console.log(`TOTAL ${passed + failed}  PASS ${passed}  FAIL ${failed}`);
if (failed > 0 || threePackage.version !== '0.187.0') {
  process.exitCode = 2;
}
