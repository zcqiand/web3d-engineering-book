/**
 * GLSL source for the edge-highlight scan effect.
 * Two stages, one data flow: uniforms enter globally, varyings carry
 * vertex-stage results to the fragment stage, the fragment stage outputs color.
 */

// Uniform set shared by both stages. Declared here once and kept in sync
// with the uniforms object built in scan-fx.ts (asserted in selftest).
export const glslUniformDeclarations = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform float uScanCenter;
uniform float uScanWidth;
uniform vec3  uBaseColor;
uniform vec3  uEdgeColor;
uniform vec3  uScanColor;
`;

// Vertex stage: transform the vertex and prepare the data the fragment stage
// needs. Four built-ins used here: modelMatrix, projectionMatrix, viewMatrix
// and cameraPosition (all provided by ShaderMaterial automatically).
export const scanVertexSource = /* glsl */ `
${glslUniformDeclarations}
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vWorldY;

void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldY = worldPos.y;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = cameraPosition - worldPos.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

// Fragment stage: fresnel edge term plus the advancing scan band.
// No texture sampling: every input is geometry-derived (normal, view
// direction, world height), so the effect works on any mesh as-is.
export const scanFragmentSource = /* glsl */ `
${glslUniformDeclarations}
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vWorldY;

void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(vViewDir);

  // Edge highlight: surfaces grazing the view light up (fresnel term).
  float fresnel = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.0);
  vec3 color = uBaseColor + fresnel * uEdgeColor;

  // Scan band: a horizontal ring centered at uScanCenter, softened by
  // smoothstep so the band has soft edges instead of a hard cut.
  float band = 1.0 - smoothstep(0.0, uScanWidth, abs(vWorldY - uScanCenter));

  // The band brightens as the scan advances (uProgress 0 to 1).
  float intensity = 0.7 + 0.3 * clamp(uProgress, 0.0, 1.0);
  color += uScanColor * band * intensity;

  // Gentle time pulse so the band breathes while uTime advances.
  float pulse = 0.85 + 0.15 * sin(uTime * 3.0);
  color *= mix(1.0, pulse, band);

  gl_FragColor = vec4(color, 1.0);
}
`;
