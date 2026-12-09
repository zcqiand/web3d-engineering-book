/**
 * Mount the scan effect onto every mesh under `target`.
 * Returns the existing handle if the target is already mounted.
 */
export function attachScanFx(target: THREE.Object3D, options: ScanFxOptions = {}): ScanFxHandle {
  const existing = registry.get(target);
  if (existing) return existing;

  const settings = {
    baseColor: options.baseColor ?? 0x10131c,
    edgeColor: options.edgeColor ?? 0x3ad6ff,
    scanColor: options.scanColor ?? 0x19f0a5,
    scanWidth: options.scanWidth ?? 0.12,
    progress: options.progress ?? 0,
  };

  const uniforms = buildUniforms(settings);
  const material = new THREE.ShaderMaterial({
    vertexShader: scanVertexSource,
    fragmentShader: scanFragmentSource,
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
  });

  const originals: OriginalEntry[] = [];
  target.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      originals.push({ object: node, material: node.material });
      node.material = material;
    }
  });

  const autoAdvance = options.autoAdvance ?? false;
  let progress = settings.progress;
  let disposed = false;

  const handle: ScanFxHandle = {
    target,
    material,
    uniforms,
    update(dt: number) {
      if (disposed) return;
      uniforms.uTime.value += dt;
      if (autoAdvance) {
        handle.setProgress((progress + dt * 0.25) % 1);
      }
    },
    setProgress(value: number) {
      if (disposed) return;
      progress = THREE.MathUtils.clamp(value, 0, 1);
      uniforms.uProgress.value = progress;
      const box = new THREE.Box3().setFromObject(target);
      const minY = Number.isFinite(box.min.y) ? box.min.y : 0;
      const maxY = Number.isFinite(box.max.y) ? box.max.y : minY + 1;
      uniforms.uScanCenter.value = THREE.MathUtils.lerp(minY, maxY, progress);
    },
    refreshSpan() {
      if (disposed) return;
      handle.setProgress(progress);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const entry of originals) entry.object.material = entry.material;
      material.dispose();
      registry.delete(target);
    },
  };

  handle.setProgress(progress);
  registry.set(target, handle);
  return handle;
}