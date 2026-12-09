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