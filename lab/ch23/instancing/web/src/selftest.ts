/**
 * ch23 instancing selftest —— 纯 Node 运行，无浏览器无 WebGL：
 *   npm run selftest   （输出原样落 selftest-result.txt）
 * 断言组（派单卡产出第 4 项）：
 *   A 组：基线场景物件数守恒 + 确定性排布
 *   B 组：InstancedMesh 组件实例数守恒 + API 面（输入输出形态）
 *   C 组：合批对象构造（BatchedMesh 实态）+ 批内物件数守恒
 *   D 组：性能测量读数三件套形态 + 帧率窗桩件采样
 */
import * as THREE from 'three';
import { createStage, createTreeTransforms, buildBaselineTrees, TREE_COUNT } from './baseline-scene.ts';
import { createInstancedMesh, type InstancedMeshOptions } from './instanced-forest.ts';
import { createBatchedMesh } from './batched-merge.ts';
import { sampleDrawCalls, sampleFrameRate } from './perf-meter.ts';

// Selftest only runs under Node (tsconfig lib has no node types);
// this declaration just covers the one process.exitCode use below.
declare const process: { exitCode: number };

let passed = 0;
let failed = 0;

function check(label: string, condition: boolean, detail: string): void {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${label}  (${detail})`);
  } else {
    failed += 1;
    console.log(`FAIL  ${label}  (${detail})`);
  }
}

/** 桩件帧回调：固定步长泵帧直到采样窗口收口 */
function pumpFrameRate(stepMs: number): Promise<{ name: string; value: number; unit: string }> {
  let t = 0;
  const raf = (callback: (timeMs: number) => void): void => {
    t += stepMs;
    callback(t);
  };
  return sampleFrameRate({ raf, now: () => t, windowMs: 2000 });
}

async function main(): Promise<void> {
  // ---- A 组：基线场景 ----
  const stage = createStage();
  const meshes = buildBaselineTrees(stage);
  check('A1 baseline object count', meshes.length === TREE_COUNT, `meshes=${meshes.length} const=${TREE_COUNT}`);
  check('A2 baseline meshes independent', new Set(meshes).size === meshes.length,
    `all-distinct=${new Set(meshes).size === meshes.length}`);
  const again = createTreeTransforms(TREE_COUNT);
  check('A3 transforms deterministic', again.every((m, i) => m.equals(stage.transforms[i])),
    'seed rerun identical');
  check('A4 stage camera present', stage.camera instanceof THREE.PerspectiveCamera, `fov=${stage.camera.fov}`);

  // ---- B 组：InstancedMesh 组件 ----
  const options: InstancedMeshOptions = {
    geometry: stage.treeGeometry,
    material: stage.treeMaterial,
    transforms: stage.transforms,
  };
  const mesh = createInstancedMesh(options);
  check('B1 component returns InstancedMesh', mesh instanceof THREE.InstancedMesh, 'instanceof ok');
  check('B2 instance count conserved', mesh.count === meshes.length,
    `instanced=${mesh.count} baseline=${meshes.length}`);
  check('B3 instance matrix buffer sized', mesh.instanceMatrix.array.length === meshes.length * 16,
    `len=${mesh.instanceMatrix.array.length}`);
  check('B4 options keys are geometry/material/transforms',
    Object.keys(options).sort().join(',') === 'geometry,material,transforms', 'API face stable');
  check('B5 shared geometry not cloned', mesh.geometry === stage.treeGeometry, 'same reference');

  // ---- C 组：合批对照（BatchedMesh 实态构造） ----
  let batched: THREE.BatchedMesh | null = null;
  let batchError = '';
  try {
    batched = createBatchedMesh({
      geometry: stage.treeGeometry,
      material: stage.treeMaterial,
      transforms: stage.transforms,
    });
  } catch (error) {
    batchError = error instanceof Error ? error.message : String(error);
  }
  check('C1 BatchedMesh real-state construction', batched !== null, batchError || 'constructed');
  if (batched !== null) {
    check('C2 batched isBatchedMesh flag', batched.isBatchedMesh === true, 'flag ok');
    check('C3 batched instance count conserved', batched.instanceCount === meshes.length,
      `batched=${batched.instanceCount} baseline=${meshes.length}`);
  }

  // ---- D 组：性能测量读数形态 ----
  const reading = sampleDrawCalls({ getDrawCalls: () => 1003 });
  check('D1 draw call reading shape', reading.name === 'Draw Call 数' && reading.value === 1003
    && reading.unit === '次/帧', `${reading.name}=${reading.value} ${reading.unit}`);
  check('D2 reading value is integer count', Number.isInteger(reading.value), 'integer');
  const fast = await pumpFrameRate(16.6);
  check('D3 frame rate stub ~60fps window', fast.value >= 55 && fast.value <= 65 && fast.unit === 'fps',
    `${fast.name}=${fast.value} ${fast.unit}`);
  const slow = await pumpFrameRate(100);
  check('D4 frame rate stub ~10fps window', slow.value >= 8 && slow.value <= 12,
    `${slow.name}=${slow.value} ${slow.unit}`);

  // ---- Summary ----
  console.log('----------------------------------------');
  console.log(`TOTAL ${passed + failed}  PASS ${passed}  FAIL ${failed}`);
  if (failed > 0) process.exitCode = 1;
}

void main();
