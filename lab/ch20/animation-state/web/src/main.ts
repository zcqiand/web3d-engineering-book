import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { AnimationStateMachine } from './state-machine.ts';
import { makeIdleClip, makeWalkClip, makeActorRoot } from './clips.ts';

// 浏览器演示入口：合成剪辑先顶上，真实 glTF 角色资产由实测臂一交付后在整合臂合流。
// 换真实资产时，把 makeActorRoot()/make*Clip() 换成 glTFLoader 的
// gltf.scene 与 gltf.animations，其余接线不变——这就是组件「接上就能用」的口径。

function main(): void {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1a24);

  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(2, 1.6, 3);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.getElementById('app')!.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  scene.add(new THREE.AmbientLight(0xffffff, 0.4));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
  keyLight.position.set(3, 5, 2);
  scene.add(keyLight);

  const grid = new THREE.GridHelper(20, 20, 0x334455, 0x223344);
  scene.add(grid);

  const actorRoot = makeActorRoot();
  scene.add(actorRoot);

  // 组件接线：注册两态 + 按钮切换 + 每帧 update
  const machine = new AnimationStateMachine(actorRoot);
  machine.registerAll([
    ['idle', makeIdleClip()],
    ['walk', makeWalkClip()],
  ]);
  machine.switchTo('idle', 0);

  const status = document.getElementById('status')!;
  const bind = (id: string, state: string) => {
    document.getElementById(id)!.addEventListener('click', () => machine.switchTo(state));
  };
  bind('btn-idle', 'idle');
  bind('btn-walk', 'walk');

  const clock = new THREE.Clock();

  renderer.setAnimationLoop(() => {
    machine.update(clock.getDelta());
    const info = machine.transition;
    status.textContent = machine.current
      + (info ? ` <- ${info.from} (${Math.round(info.progress * 100)}%)` : '');
    controls.update();
    renderer.render(scene, camera);
  });

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
}

main();
