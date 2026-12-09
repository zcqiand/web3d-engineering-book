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