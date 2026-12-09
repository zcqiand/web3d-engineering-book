import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// 可维护红线：常量提名，改转速/亮度只动这里
const SPIN_SPEED_X = 0.4; // 自转角速度（弧度/秒）——x 轴慢转，体现立体感
const SPIN_SPEED_Y = 0.7; // y 轴快转，主视觉轴
const KEY_LIGHT_INTENSITY = 2.2;
const AMBIENT_INTENSITY = 0.35;

function createRenderer(): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  // API 基线：0.187.0 用 outputColorSpace，旧 outputEncoding 已移除
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return renderer;
}

function createCamera(): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(2.5, 2, 4);
  return camera;
}

// 场景主体：一个自转的线框二十面体
function createSubject(): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ color: 0x4488cc, wireframe: true, flatShading: true })
  );
  return mesh;
}

// 光照：一盏主方向光塑形 + 环境光抬暗部，避免纯黑背面
function createLights(): THREE.Light[] {
  const keyLight = new THREE.DirectionalLight(0xffffff, KEY_LIGHT_INTENSITY);
  keyLight.position.set(4, 6, 3);
  const ambient = new THREE.AmbientLight(0xffffff, AMBIENT_INTENSITY);
  return [keyLight, ambient];
}

function main(): void {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1a24);

  const camera = createCamera();
  const renderer = createRenderer();
  document.getElementById('app')!.appendChild(renderer.domElement);

  // 阻尼开启后每帧必须 update()，否则拖拽惯性不生效
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  const mesh = createSubject();
  scene.add(mesh);
  for (const light of createLights()) scene.add(light);

  const clock = new THREE.Clock();

  renderer.setAnimationLoop(() => {
    const elapsed = clock.getElapsedTime();
    mesh.rotation.x = elapsed * SPIN_SPEED_X;
    mesh.rotation.y = elapsed * SPIN_SPEED_Y;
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
