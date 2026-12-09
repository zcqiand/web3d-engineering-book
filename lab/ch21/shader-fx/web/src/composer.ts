/**
 * Post-processing chain assembly. Minimal chain, in fixed order:
 * RenderPass renders the scene first, then effect passes stack on top,
 * and OutputPass finishes the chain (tone mapping / color space).
 * Pure functional: scene/camera/renderer in, composer out.
 * The pass list itself is built by buildPasses(), a pure function that
 * needs no renderer, so the chain order is testable in plain Node.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type { Pass } from 'three/addons/postprocessing/Pass.js';

export interface ComposerChainOptions {
  /** Bloom strength for the glow pass. */
  bloomStrength?: number;
  /** Bloom radius. */
  bloomRadius?: number;
  /** Brightness threshold above which pixels start to glow. */
  bloomThreshold?: number;
}

export interface BuiltPasses {
  readonly passes: Pass[];
  /** Constructor names in chain order, for selftest assertions. */
  readonly names: string[];
}

/**
 * Pure pass builder: instantiate the chain passes in order, no renderer
 * involved. Order contract: RenderPass first, effect passes next,
 * OutputPass last.
 */
export function buildPasses(
  scene: THREE.Scene,
  camera: THREE.Camera,
  options: ComposerChainOptions = {},
): BuiltPasses {
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(1, 1),
    options.bloomStrength ?? 0.7,
    options.bloomRadius ?? 0.4,
    options.bloomThreshold ?? 0.55,
  );
  const outputPass = new OutputPass();
  return {
    passes: [renderPass, bloomPass, outputPass],
    names: ['RenderPass', 'UnrealBloomPass', 'OutputPass'],
  };
}

export interface ComposerChain {
  readonly composer: EffectComposer;
  readonly bloomPass: UnrealBloomPass;
  readonly names: string[];
  /** Resize the chain together with the renderer. */
  setSize(width: number, height: number): void;
  render(): void;
  dispose(): void;
}

export function createComposerChain(
  scene: THREE.Scene,
  camera: THREE.Camera,
  renderer: THREE.WebGLRenderer,
  options: ComposerChainOptions = {},
): ComposerChain {
  const composer = new EffectComposer(renderer);
  const { passes, names } = buildPasses(scene, camera, options);
  for (const pass of passes) composer.addPass(pass);
  const bloomPass = passes[1] as UnrealBloomPass;
  bloomPass.setSize(renderer.domElement.width, renderer.domElement.height);

  return {
    composer,
    bloomPass,
    names,
    setSize(width: number, height: number) {
      composer.setSize(width, height);
    },
    render() {
      composer.render();
    },
    dispose() {
      composer.dispose();
    },
  };
}
