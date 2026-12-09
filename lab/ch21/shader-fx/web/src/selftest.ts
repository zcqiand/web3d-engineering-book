/**
 * Shader-fx selftest - runs in plain Node, no browser or WebGL needed:
 *   npm run selftest   (output lands verbatim in selftest-result.txt)
 * Assertion contract (dispatch card item 3):
 *   - uProgress 0 to 1 drives the scan band with strictly monotonic movement
 *   - uniform/varying data flow consistency (measurable source-level proxy)
 *   - attach/detach idempotency
 *   - composer pass order (runtime, via the pure pass builder)
 */
import * as THREE from 'three';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { scanVertexSource, scanFragmentSource } from './shaders.ts';
import { attachScanFx } from './scan-fx.ts';
import { buildPasses } from './composer.ts';
import { makeDemoStage } from './stage.ts';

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

function extractGlobalNames(source: string, kind: 'uniform' | 'varying'): string[] {
  const re = new RegExp(`\\b${kind}\\s+\\w+\\s+(\\w+)\\s*;`, 'g');
  const names = new Set<string>();
  for (const m of source.matchAll(re)) names.add(m[1]!);
  return [...names].sort();
}

function usesName(source: string, name: string): boolean {
  return new RegExp(`\\b${name}\\b`).test(source.slice(source.indexOf('void main()')));
}

function main(): void {
  // ---- A1: texture-free guarantee (zero sampler2D / texture() in GLSL) ----
  const glslAll = scanVertexSource + scanFragmentSource;
  check('A1 GLSL zero sampler2D', !glslAll.includes('sampler2D'), 'no sampler2D in either stage');
  check('A1b GLSL zero texture() call', !/\btexture\s*\(/.test(glslAll), 'no texture() call');

  // ---- A2: varying data flow, vertex -> fragment consistency ----
  const vtxVary = extractGlobalNames(scanVertexSource, 'varying');
  const frgVary = extractGlobalNames(scanFragmentSource, 'varying');
  const sameVary = JSON.stringify(vtxVary) === JSON.stringify(frgVary);
  check('A2 varying declarations match across stages',
    sameVary, `varying=[${vtxVary.join(',')}]`);
  const frgBody = scanFragmentSource.slice(scanFragmentSource.indexOf('void main()'));
  const allUsed = frgVary.every((v) => new RegExp(`\\b${v}\\b`).test(frgBody));
  check('A2b fragment stage consumes every varying', allUsed,
    `used=[${frgVary.filter((v) => usesName(scanFragmentSource, v)).join(',')}]`);

  // ---- A3: uniform surface, GLSL declarations == component uniforms keys ----
  const glslUniforms = extractGlobalNames(scanVertexSource, 'uniform');
  const stage = makeDemoStage();
  const meshesBefore: THREE.Mesh[] = [];
  stage.traverse((n) => { if (n instanceof THREE.Mesh) meshesBefore.push(n); });
  const originalPerMesh = meshesBefore.map((m) => m.material);
  const fx = attachScanFx(stage);
  const componentUniforms = Object.keys(fx.uniforms).sort();
  check('A3 uniform set matches component',
    JSON.stringify(glslUniforms) === JSON.stringify(componentUniforms),
    `glsl=[${glslUniforms.join(',')}]`);

  // ---- A4: scan ring advances monotonically with uProgress 0 -> 1 ----
  const box = new THREE.Box3().setFromObject(stage);
  fx.setProgress(0);
  const center0 = fx.uniforms.uScanCenter.value;
  const progressValues: number[] = [];
  const centerValues: number[] = [];
  for (let i = 0; i <= 10; i += 1) {
    fx.setProgress(i / 10);
    fx.update(1 / 60);
    progressValues.push(fx.uniforms.uProgress.value);
    centerValues.push(fx.uniforms.uScanCenter.value);
  }
  const monotonic = (arr: number[]) => arr.every((v, i) => i === 0 || v > arr[i - 1]!);
  check('A4 uProgress advances monotonically', monotonic(progressValues),
    `first=${progressValues[0]} last=${progressValues[progressValues.length - 1]}`);
  check('A4b scan center moves monotonically', monotonic(centerValues),
    `y ${centerValues[0]!.toFixed(3)} -> ${centerValues[centerValues.length - 1]!.toFixed(3)}`);
  check('A4c span endpoints anchored to bounding box',
    Math.abs(center0 - box.min.y) < 1e-4
    && Math.abs(centerValues[centerValues.length - 1]! - box.max.y) < 1e-4,
    `min=${box.min.y.toFixed(3)} max=${box.max.y.toFixed(3)}`);
  fx.update(1);
  check('A4d uTime accumulates', fx.uniforms.uTime.value > 1,
    `uTime=${fx.uniforms.uTime.value.toFixed(3)}`);

  // ---- A5: every mesh under the target is mounted, one shared material ----
  const meshes: THREE.Mesh[] = [];
  stage.traverse((n) => { if (n instanceof THREE.Mesh) meshes.push(n); });
  const allMounted = meshes.every((m) => m.material === fx.material);
  check('A5 all meshes share the mounted ShaderMaterial',
    allMounted && fx.material instanceof THREE.ShaderMaterial, `meshes=${meshes.length}`);

  // ---- A6: attach idempotency and dispose restores originals ----
  const again = attachScanFx(stage);
  check('A6 double attach returns same handle', again === fx, 'same handle');
  fx.dispose();
  const restored = meshes.every((m, i) => m.material === originalPerMesh[i]);
  check('A6b dispose restores original materials', restored, 'materials restored');
  let doubleThrow = false;
  try { fx.dispose(); } catch { doubleThrow = true; }
  check('A6c double dispose is a no-op', !doubleThrow, 'no throw');
  const fx2 = attachScanFx(stage);
  check('A6d remount after dispose works', fx2 !== fx && fx2.material !== fx.material,
    'fresh handle and material');
  fx2.dispose();

  // ---- A7: composer pass order (runtime, pure builder, no WebGL) ----
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const built = buildPasses(scene, camera);
  check('A7 pass order RenderPass -> UnrealBloomPass -> OutputPass',
    JSON.stringify(built.names) === JSON.stringify(['RenderPass', 'UnrealBloomPass', 'OutputPass']),
    `order=[${built.names.join(',')}]`);
  check('A7b pass instances match declared order',
    built.passes[0] instanceof RenderPass
    && built.passes[1] instanceof UnrealBloomPass
    && built.passes[2] instanceof OutputPass,
    'instanceof chain verified');

  // ---- Summary ----
  console.log('----------------------------------------');
  console.log(`TOTAL ${passed + failed}  PASS ${passed}  FAIL ${failed}`);
  if (failed > 0) process.exitCode = 1;
}

main();
