/**
 * ch26 terrain-sandbox smoke —— 装配集成断言（F 组，装配侧产出，ch24 判例①契约：
 * 集成检查入自测链）。纯 Node 运行，无浏览器无 WebGL：
 *   node scripts/smoke.mjs
 * 断言面（按验收口径五项 + 装配侧纪律两项）：
 *   F1  场景内地形网格在册（引用同一几何 + 顶点数期望值）
 *   F2  两族 InstancedMesh 在册，计数与登记件一致（mesh.count=field.counts=规则目标数）
 *   F3  巡检路径折线顶点数 = waypoints 数，路径点逐点贴地（sample+抬高常量）
 *   F4  相机接入生效（配置覆写到位 + frameObject 后目标点在生效相机视锥内）
 *   F5  HUD 三项读数可取（实例数/Draw Call 数/帧率 词面在装配层与挂载页在册 + 实例读数可取）
 *   F6  装配链 dispose 全链（路径两样/两族网格/地形材质/地形几何逐一释放）
 *   F7  main.ts 装配接线静态在册（三模块入场景 + ?mode=dispose 拆解口，浏览器面无头不可执行，
 *       以接线在册性断言兜底，沿 ch25 S4f 制式）
 * 本文件为 .mjs 纯 JS（Node 只对 .ts 入口做类型剥离），TS 语法零出现。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as THREE from 'three';
import { createHeightfield, DEFAULT_TERRAIN_CONFIG, SEGMENTS } from '../src/terrain/heightfield.ts';
import { makeTreeRules, makeRockRules } from '../src/scatter/scatter-rules.ts';
import { buildAllPrototypes } from '../src/assets/prototypes.ts';
import { createScatterField } from '../src/scatter/instanced-scatter.ts';
import { createPatrolPath, DEFAULT_PATROL_WAYPOINTS, PATH_LIFT } from '../src/path/patrol-path.ts';
import { CameraRig } from '../src/scene/camera-rig.ts';
import { DEFAULT_TUNING } from '../src/scene/controls-setup.ts';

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

// ============ 装配链搭建（与 main.ts 同一接缝，无头复刻） ============
const hf = createHeightfield(DEFAULT_TERRAIN_CONFIG);
const terrainMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
const terrain = new THREE.Mesh(hf.geometry, terrainMaterial);
terrain.name = 'terrain';
const scene = new THREE.Scene();
scene.add(terrain);

const protos = buildAllPrototypes();
const field = createScatterField(hf, DEFAULT_TERRAIN_CONFIG, protos.tree, protos.rock);
scene.add(field.trees, field.rocks);

const patrolPath = createPatrolPath(hf, DEFAULT_PATROL_WAYPOINTS);
scene.add(patrolPath.line);

// ============ F1 场景内地形网格在册 ============
{
  const inScene = scene.children.some(
    (child) => child.name === 'terrain' && child === terrain && child.geometry === hf.geometry,
  );
  const expectedVertices = (SEGMENTS + 1) * (SEGMENTS + 1);
  check('F1 terrain mesh in scene', inScene && hf.geometry.attributes.position.count === expectedVertices,
    `inScene=${inScene} vertices=${hf.geometry.attributes.position.count} expected=${expectedVertices}`);
}

// ============ F2 两族 InstancedMesh 计数与登记件一致 ============
{
  const treeTarget = makeTreeRules(DEFAULT_TERRAIN_CONFIG).targetCount;
  const rockTarget = makeRockRules(DEFAULT_TERRAIN_CONFIG).targetCount;
  const inScene = scene.children.includes(field.trees) && scene.children.includes(field.rocks);
  const countsMatch = field.trees.count === field.counts.trees && field.counts.trees === treeTarget
    && field.rocks.count === field.counts.rocks && field.counts.rocks === rockTarget;
  check('F2 family instance counts match registry', inScene && countsMatch,
    `trees=${field.trees.count}/${treeTarget} rocks=${field.rocks.count}/${rockTarget} inScene=${inScene}`);
}

// ============ F3 巡检路径折线顶点数 = waypoints 数 + 逐点贴地 ============
{
  const waypoints = DEFAULT_PATROL_WAYPOINTS;
  const positionAttr = patrolPath.line.geometry.attributes.position;
  const vertexCountOk = patrolPath.line instanceof THREE.Line
    && positionAttr.count === waypoints.length
    && patrolPath.points.length === waypoints.length;
  let grounded = true;
  for (let i = 0; i < waypoints.length; i += 1) {
    const waypoint = waypoints[i];
    const expectedY = hf.sample(waypoint.x, waypoint.z) + PATH_LIFT;
    const point = patrolPath.points[i];
    if (point.x !== waypoint.x || point.z !== waypoint.z || point.y !== expectedY) {
      grounded = false;
      break;
    }
  }
  check('F3 patrol line vertices = waypoints, grounded',
    vertexCountOk && grounded,
    `vertices=${positionAttr.count} waypoints=${waypoints.length} lift=${PATH_LIFT} grounded=${grounded}`);
}

// ============ F4 相机接入生效（配置覆写 + frameObject 后目标在视锥内） ============
{
  // 无头交互面 stub：OrbitControls connect 只用到事件监听/ownerDocument/touchAction 面
  const stubDom = {
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    style: {},
    ownerDocument: { addEventListener() {}, removeEventListener() {} },
  };
  const rig = new CameraRig(
    stubDom,
    { fov: 55, near: 0.1, far: 400, aspect: 960 / 600 },
    DEFAULT_TUNING,
  );
  // 沙盘尺度配置覆写（与 main.ts 同参数面）
  rig.controls.minDistance = 20;
  rig.controls.maxDistance = 260;
  rig.perspective.position.set(90, 70, 90);
  rig.frameObject(terrain);
  const overridesOk = rig.perspective.fov === 55
    && rig.controls.minDistance === 20
    && rig.controls.maxDistance === 260;

  // 视锥断言：帧循环外手工刷矩阵后，取景目标点必须落在生效相机视锥内
  const camera = rig.activeCamera;
  camera.updateMatrixWorld(true);
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  const projectionMatrix = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const frustum = new THREE.Frustum().setFromProjectionMatrix(projectionMatrix);
  // 注：断言面=验收口径「目标在视锥内」。地形盒四角不纳入断言——ch7 取景算法按
  // 最大维度×留白系数反算距离且保留初始俯视方向，陡俯视时机位侧近角可越出垂直半张角，
  // 属算法保证面之外，非接线缺陷（实测近侧地角俯角 32° > 垂直半张角 27.5°）。
  const targetInside = frustum.containsPoint(rig.controls.target);

  check('F4a camera rig overrides applied', overridesOk,
    `fov=${rig.perspective.fov} min=${rig.controls.minDistance} max=${rig.controls.maxDistance}`);
  check('F4b frameObject target inside frustum', targetInside,
    `target=(${rig.controls.target.x.toFixed(1)},${rig.controls.target.y.toFixed(1)},${rig.controls.target.z.toFixed(1)}) inside=${targetInside}`);
}

// ============ F5 HUD 三项读数可取（词面在册 + 实例读数可取） ============
{
  const mainText = readFileSync(join(here, '../src/scene/main.ts'), 'utf8');
  const pageText = readFileSync(join(here, '../web/index.html'), 'utf8');
  const faces = ['实例数', 'Draw Call 数', '帧率'];
  const inMain = faces.every((face) => mainText.includes(face));
  const inPage = faces.every((face) => pageText.includes(face));
  const instanceReadout = field.counts.trees + field.counts.rocks;
  const publishShape = ['instances', 'drawCalls', 'fps'].every((key) => mainText.includes(key));
  check('F5 HUD three readouts available', inMain && inPage && publishShape && instanceReadout === 1100,
    `faces in main=${inMain} in page=${inPage} instances=${instanceReadout}`);
}

// ============ F6 装配链 dispose 全链 ============
{
  const counter = { pathGeometry: 0, pathMaterial: 0, trees: 0, rocks: 0, terrainMaterial: 0, terrainGeometry: 0 };
  patrolPath.line.geometry.addEventListener('dispose', () => { counter.pathGeometry += 1; });
  patrolPath.line.material.addEventListener('dispose', () => { counter.pathMaterial += 1; });
  field.trees.addEventListener('dispose', () => { counter.trees += 1; });
  field.rocks.addEventListener('dispose', () => { counter.rocks += 1; });
  terrainMaterial.addEventListener('dispose', () => { counter.terrainMaterial += 1; });
  hf.geometry.addEventListener('dispose', () => { counter.terrainGeometry += 1; });

  patrolPath.dispose();
  field.dispose();
  protos.tree.dispose();
  protos.rock.dispose();
  terrainMaterial.dispose();
  hf.dispose();
  scene.clear();

  const allReleased = Object.values(counter).every((hits) => hits === 1);
  check('F6 assembly teardown releases all', allReleased,
    `path(g/m)=${counter.pathGeometry}/${counter.pathMaterial} families=${counter.trees}/${counter.rocks} terrain(m/g)=${counter.terrainMaterial}/${counter.terrainGeometry}`);
}

// ============ F7 main.ts 装配接线静态在册（浏览器面无头兜底，沿 ch25 S4f 制式） ============
{
  const mainText = readFileSync(join(here, '../src/scene/main.ts'), 'utf8');
  const need = [
    'scene.add(terrain)',
    'scene.add(field.trees, field.rocks)',
    'scene.add(patrolPath.line)',
    "mode === 'dispose'",
    'teardownAndReport',
  ];
  const missing = need.filter((needle) => !mainText.includes(needle));
  check('F7 main.ts assembly wiring present', missing.length === 0,
    missing.length === 0 ? 'terrain/scatter/path wiring + dispose mode ok' : `missing: ${missing.join(', ')}`);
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
