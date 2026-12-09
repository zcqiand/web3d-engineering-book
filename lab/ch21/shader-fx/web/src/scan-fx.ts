/**
 * Edge-highlight scan effect component.
 * Pure functional wiring: pass a target (mesh or group), get back a handle
 * with the mounted ShaderMaterial and update/dispose functions. The component
 * owns no scene state of its own, so any chapter can reuse it as-is.
 */
import * as THREE from 'three';
import { scanVertexSource, scanFragmentSource } from './shaders.ts';

export interface ScanFxOptions {
  /** Base surface color (before fresnel and scan terms). */
  baseColor?: number;
  /** Rim color added by the fresnel edge term. */
  edgeColor?: number;
  /** Scan band color. */
  scanColor?: number;
  /** Half-height of the scan band in world units. */
  scanWidth?: number;
  /** Initial scan progress, 0 (bottom) to 1 (top). */
  progress?: number;
  /** When true, update() advances progress automatically (loops back to 0). */
  autoAdvance?: boolean;
}

export interface ScanFxUniforms {
  uTime: THREE.IUniform<number>;
  uProgress: THREE.IUniform<number>;
  uScanCenter: THREE.IUniform<number>;
  uScanWidth: THREE.IUniform<number>;
  uBaseColor: THREE.IUniform<THREE.Color>;
  uEdgeColor: THREE.IUniform<THREE.Color>;
  uScanColor: THREE.IUniform<THREE.Color>;
}

export interface ScanFxHandle {
  readonly target: THREE.Object3D;
  readonly material: THREE.ShaderMaterial;
  readonly uniforms: ScanFxUniforms;
  /** Advance uTime (and uProgress when autoAdvance) by dt seconds. */
  update(dt: number): void;
  /** Set scan progress in [0, 1]; uScanCenter follows the mapped span. */
  setProgress(progress: number): void;
  /** Recompute the vertical scan span from the current bounding box. */
  refreshSpan(): void;
  /** Restore original materials and release the shader material. Idempotent. */
  dispose(): void;
}

interface OriginalEntry {
  object: THREE.Mesh;
  material: THREE.Material | THREE.Material[];
}

// One handle per target: attaching twice returns the same handle.
const registry = new WeakMap<THREE.Object3D, ScanFxHandle>();

function buildUniforms(options: Required<
  Pick<ScanFxOptions, 'baseColor' | 'edgeColor' | 'scanColor' | 'scanWidth' | 'progress'>
>): ScanFxUniforms {
  return {
    uTime: { value: 0 },
    uProgress: { value: options.progress },
    uScanCenter: { value: 0 },
    uScanWidth: { value: options.scanWidth },
    uBaseColor: { value: new THREE.Color(options.baseColor) },
    uEdgeColor: { value: new THREE.Color(options.edgeColor) },
    uScanColor: { value: new THREE.Color(options.scanColor) },
  };
}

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
