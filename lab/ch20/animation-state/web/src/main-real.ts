import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AnimationStateMachine } from './state-machine.ts';

// 整合臂入口：真实 glTF 角色资产（robot-tier-a-animated.glb，idle 3.0s / walk 1.2s
// 双剪辑）接入状态机组件。与 main.ts（合成剪辑演示）并存，接线口径一致：
// glTFLoader 的 gltf.scene 与 gltf.animations → registerAll + switchTo + update。
// URL 参数 ?state=walk 在待机建立后触发一次默认过渡切换，供截图链取态。

function main(): void {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1a24);

  // 固定机位：无交互控件，两帧截图只差动画态。相机参数在资产加载后
  // 按包围盒自动取景（角色站姿全高入画、居中），两帧沿用同一组参数。
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 5000);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.getElementById('app')!.appendChild(renderer.domElement);

  // 中性光照：白光环境补底 + 双向定向光（主光暖位/补光冷位均去饱和），无彩色染色
  scene.add(new THREE.AmbientLight(0xffffff, 0.5));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
  keyLight.position.set(3, 5, 2);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xffffff, 0.6);
  fillLight.position.set(-3, 2, -2);
  scene.add(fillLight);

  const grid = new THREE.GridHelper(20, 20, 0x334455, 0x223344);
  scene.add(grid);

  // HUD 读数面板：当前态 / 过渡 / 混合权重 / 剪辑时长（沿 ch18 HUD 先例）。
  // 混合权重口径：过渡中读组件实时权重（两态交叉）；非过渡时只有当前态
  // 有混合影响（未播放动作的基础权重读数恒为 1，不代表混合影响，如实折算）。
  const hud = document.getElementById('hud')!;
  const setHud = (
    current: string | null,
    transitioning: boolean,
    transitionText: string,
    rawWeights: { idle: number; walk: number },
    durations: { idle?: number; walk?: number },
  ): void => {
    const influence = (name: 'idle' | 'walk'): number => {
      if (transitioning) return rawWeights[name];
      return current === name ? 1 : 0;
    };
    const rows: Array<[string, string]> = [
      ['当前态', current ?? '—'],
      ['过渡', transitionText],
      ['混合 idle', influence('idle').toFixed(3)],
      ['混合 walk', influence('walk').toFixed(3)],
      ['时长 idle', durations.idle !== undefined ? `${durations.idle.toFixed(1)}s` : '—'],
      ['时长 walk', durations.walk !== undefined ? `${durations.walk.toFixed(1)}s` : '—'],
    ];
    hud.innerHTML = rows
      .map(([k, v]) => `<div class="row"><span>${k}</span><b>${v}</b></div>`)
      .join('');
  };

  new GLTFLoader().load('./robot-tier-a-animated.glb', (gltf) => {
    // 自动取景：包围盒量出角色尺度与中心，相机落固定机位（全高入画、居中）。
    // 机位公式沿 ch18 截图链先例（offset=dist*(0.9,0.5,0.45)，dist 按 fov 张角算），
    // 该象限看向角色即正脸斜前方。
    const bbox = new THREE.Box3().setFromObject(gltf.scene);
    const size = bbox.getSize(new THREE.Vector3());
    const center = bbox.getCenter(new THREE.Vector3());
    const radius = size.length() / 2;
    const dist = (radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.05;
    camera.position.set(
      center.x + dist * 0.9,
      center.y + dist * 0.5,
      center.z + dist * 0.45,
    );
    camera.lookAt(center.x, center.y, center.z);

    scene.add(gltf.scene);

    // 组件接线：glTF animations 数组对位注册（剪辑名即状态名）
    const machine = new AnimationStateMachine(gltf.scene);
    const durations: { idle?: number; walk?: number } = {};
    const pairs: Array<[string, THREE.AnimationClip]> = [];
    for (const clip of gltf.animations) {
      if (clip.name === 'idle' || clip.name === 'walk') durations[clip.name] = clip.duration;
      pairs.push([clip.name, clip]);
    }
    machine.registerAll(pairs);
    machine.switchTo('idle', 0); // 初始待机

    (
      window as unknown as { __machine: AnimationStateMachine; __loaded: boolean }
    ).__machine = machine;
    (window as unknown as { __loaded: boolean }).__loaded = true;

    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      machine.update(clock.getDelta());
      const t = machine.transition;
      setHud(
        machine.current,
        machine.isTransitioning,
        machine.isTransitioning && t ? `${t.from}→${t.to} ${Math.round(t.progress * 100)}%` : '无',
        { idle: machine.getWeight('idle'), walk: machine.getWeight('walk') },
        durations,
      );
      renderer.render(scene, camera);
    });

    // URL 参数驱动：非 idle 态在待机建立后触发一次默认过渡切换
    const target = new URLSearchParams(location.search).get('state');
    if (target && target !== 'idle') {
      setTimeout(() => machine.switchTo(target), 600);
    }
  });
}

main();
