// Banded toon shading shared by the whole island, plus the baked lantern light every surface receives.

/** Uniforms that many materials share; the day cycle and the game loop write them once per frame. */
const ISLAND_UNIFORMS = {
  uTime: { value: 0 },
  uNight: { value: 0 },
  uWind: { value: 1 },
  uParting: { value: new THREE.Vector4(0, 0, 0, 1) },
  uLanternMap: { value: null },
  uFieldMap: { value: null },
  uRimColor: { value: new THREE.Color('#ffb27a') },
};

/** Light ramp with two soft-edged steps: shade, half light, full light. */
function createToonRamp() {
  const size = 128;
  const data = new Uint8Array(size);
  for (let index = 0; index < size; index += 1) {
    const facing = (index / (size - 1)) * 2 - 1;
    data[index] = 255 * (0.42 * smoothstep(-0.06, 0.06, facing) + 0.58 * smoothstep(0.34, 0.46, facing));
  }
  const texture = new THREE.DataTexture(data, size, 1, THREE.RedFormat);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const TOON_RAMP = createToonRamp();
const CUTAWAY_REACH = 4.4;

const VERTEX_HEADER = /* glsl */ `
  uniform float uTime;
  uniform float uWind;
  uniform vec4 uParting;
  varying vec3 vIsland;
  #ifdef USE_GLOW
    attribute float glow;
    varying float vGlow;
  #endif
`;

const VERTEX_SWAY = /* glsl */ `
  #ifdef SWAY
    vec3 root = vec3(0.0);
    vec3 gust = vec3(0.86, 0.0, 0.5);
    #ifdef USE_INSTANCING
      root = instanceMatrix[3].xyz;
      gust = (gust * mat3(instanceMatrix)) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
    #endif
    float wave = sin(uTime * 1.6 - root.x * 0.09 - root.z * 0.06) + 0.45 * sin(uTime * 3.7 + root.x * 0.7 + root.z * 0.5);
    float bend = max(position.y, 0.0) * SWAY;
    transformed += gust * wave * bend * bend * uWind;
    #ifdef PARTS
      vec3 aside = root - uParting.xyz;
      float pressed = smoothstep(uParting.w, uParting.w * 0.45, length(aside.xz)) * step(abs(aside.y), 2.2);
      vec3 lean = vec3(aside.x, 0.0, aside.z) / (length(aside.xz) + 0.05);
      lean = (lean * mat3(instanceMatrix)) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
      transformed += lean * pressed * min(max(position.y, 0.0) * PARTS, 3.2);
      transformed.y *= 1.0 - 0.6 * pressed * step(0.8, PARTS);
    #endif
  #endif
`;

const VERTEX_WORLD = /* glsl */ `
  vec4 islandPosition = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    islandPosition = instanceMatrix * islandPosition;
  #endif
  vIsland = (modelMatrix * islandPosition).xyz;
  #ifdef USE_GLOW
    vGlow = glow;
    #ifdef USE_INSTANCING
      vGlow += step(0.01, glow) * fract(sin(dot(instanceMatrix[3].xz, vec2(12.9, 78.2))) * 437.5) * 0.4;
    #endif
  #endif
`;

const FRAGMENT_HEADER = /* glsl */ `
  uniform float uTime;
  uniform float uNight;
  uniform sampler2D uLanternMap;
  uniform sampler2D uFieldMap;
  uniform vec3 uRimColor;
  varying vec3 vIsland;
  #ifdef USE_GLOW
    varying float vGlow;
  #endif
  float cellHash(vec2 cell) { return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453); }
  float softNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(cellHash(i), cellHash(i + vec2(1.0, 0.0)), f.x), mix(cellHash(i + vec2(0.0, 1.0)), cellHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
`;

/** Paints roads, kerbs, wheel tracks and brushed grass onto the terrain from the baked distance field. */
const FRAGMENT_GROUND = /* glsl */ `
  #ifdef GROUND
    vec3 field = texture2D(uFieldMap, vIsland.xz / WORLD_SIZE + 0.5).rgb;
    float roadEdge = field.r * 12.0 - 4.0;
    float trailEdge = field.g * 12.0 - 4.0 + softNoise(vIsland.xz * 1.3) * 0.7 - 0.2;
    float brush = softNoise(vIsland.xz * 0.55) * 0.6 + softNoise(vIsland.xz * 2.7) * 0.4;
    diffuseColor.rgb *= 0.9 + 0.2 * step(0.52, brush);
    vec3 trailColor = mix(vec3(0.62, 0.40, 0.22), vec3(0.74, 0.52, 0.30), step(0.5, brush));
    diffuseColor.rgb = mix(diffuseColor.rgb, trailColor, 1.0 - smoothstep(-0.12, 0.12, trailEdge));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.7, 0.62), 1.0 - smoothstep(0.1, 1.3, roadEdge));
    vec3 paving = mix(vec3(0.46, 0.30, 0.22), vec3(0.53, 0.36, 0.25), step(0.5, softNoise(vIsland.xz * 0.9)));
    paving = mix(paving, vec3(0.62, 0.44, 0.30), smoothstep(-2.0, -2.5, roadEdge) * 0.5);
    float stones = step(0.16, fract(vIsland.x * 0.31 + vIsland.z * 0.27)) * step(0.3, softNoise(vIsland.xz * 3.1));
    vec3 kerb = mix(vec3(0.42, 0.31, 0.32), vec3(0.76, 0.64, 0.48), stones);
    paving = mix(paving, kerb, smoothstep(-0.55, -0.45, roadEdge));
    diffuseColor.rgb = mix(diffuseColor.rgb, paving, 1.0 - smoothstep(-0.06, 0.06, roadEdge));
  #endif
`;

const FRAGMENT_LIGHTS = /* glsl */ `
  #ifdef UNINKED
    normal = normalize(vNormal);
  #endif
  #ifdef CUTAWAY
    if (vViewPosition.z < CUTAWAY) discard;
  #endif
  vec2 lantern = texture2D(uLanternMap, vIsland.xz / WORLD_SIZE + 0.5).rg;
  float lanternHeight = vIsland.y - lantern.g * 100.0;
  float lanternLight = lantern.r * smoothstep(-5.0, -1.0, lanternHeight) * smoothstep(11.0, 3.0, lanternHeight) * uNight;
  lanternLight = lanternLight * 0.55 + 0.2 * smoothstep(0.3, 0.36, lanternLight) * uNight;
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.62, 0.36) * lanternLight * 0.86;
  #ifdef USE_GLOW
    float switched = smoothstep(vGlow - 0.1, vGlow, uNight) * step(0.01, vGlow);
    totalEmissiveRadiance += diffuseColor.rgb * switched * (1.25 + 0.12 * sin(uTime * 2.3 + vIsland.x * 3.0));
  #endif
`;

const FRAGMENT_RIM = /* glsl */ `
  #ifdef RIM
    float rim = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.6);
    outgoingLight += uRimColor * smoothstep(0.32, 0.62, rim) * RIM;
  #endif
  #include <opaque_fragment>
  #ifdef UNINKED
    gl_FragColor.a = 0.0;
  #endif
`;

/**
 * A toon material wired into the island's shared lighting.
 * `sway` bends vertices in the wind by height, `parts` makes instanced plants bow away from the traveller (1 flattens a tuft), `glow` reads per-vertex night windows,
 * `rim` outlines characters with sky light, `ground` paints the road field and
 * `inked: false` keeps the outline pass off fine things such as grass. Anything closer to the lens
 * than CUTAWAY_REACH is sliced away so posts and eaves never block the view, unless `cutaway` is off.
 */
function createToonMaterial({ sway = 0, parts = 0, glow = false, rim = 0, ground = false, inked = true, cutaway = true, ...parameters } = {}) {
  const material = new THREE.MeshToonMaterial({ gradientMap: TOON_RAMP, vertexColors: true, ...parameters });
  material.defines.WORLD_SIZE = WORLD_SIZE.toFixed(1);
  if (sway) material.defines.SWAY = sway.toFixed(4);
  if (parts) material.defines.PARTS = parts.toFixed(2);
  if (glow) material.defines.USE_GLOW = '';
  if (rim) material.defines.RIM = rim.toFixed(3);
  if (ground) material.defines.GROUND = '';
  if (!inked) material.defines.UNINKED = '';
  if (cutaway) material.defines.CUTAWAY = CUTAWAY_REACH.toFixed(1);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, ISLAND_UNIFORMS);
    shader.vertexShader = VERTEX_HEADER + shader.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX_SWAY}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERTEX_WORLD}`);
    shader.fragmentShader = FRAGMENT_HEADER + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENT_GROUND}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${FRAGMENT_LIGHTS}`)
      .replace('#include <opaque_fragment>', FRAGMENT_RIM);
  };
  return material;
}
