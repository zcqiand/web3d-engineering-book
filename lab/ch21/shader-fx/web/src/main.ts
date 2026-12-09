import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeDemoStage } from './stage.ts';
import { attachScanFx } from './scan-fx.ts';
import { createComposerChain } from './composer.ts';

// Browser demo: scan effect sweeps bottom to top, loops, then rests.
// All wiring is the same three calls any scene needs:
// attachScanFx(target) -> handle, createComposerChain(scene, camera, renderer),
// handle.update(dt) each frame before rendering through the chain.

function main(): void {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101623);

  const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(3.2, 2.2, 3.6);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.getElementById('app')!.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.target.set(0, 1.1, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
  keyLight.position.set(3, 5, 2);
  scene.add(keyLight);

  const grid = new THREE.GridHelper(20, 20, 0x2c3a52, 0x1c2839);
  scene.add(grid);

  const stage = makeDemoStage();
  scene.add(stage);

  const scan = attachScanFx(stage, { autoAdvance: true });
  const chain = createComposerChain(scene, camera, renderer);

  const status = document.getElementById('status')!;
  const clock = new THREE.Clock();

  renderer.setAnimationLoop(() => {
    scan.update(clock.getDelta());
    status.textContent = `uProgress=${scan.uniforms.uProgress.value.toFixed(2)}`
      + `  uScanCenter=${scan.uniforms.uScanCenter.value.toFixed(2)}`;
    controls.update();
    chain.render();
  });

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    chain.setSize(innerWidth, innerHeight);
  });
}

main();
