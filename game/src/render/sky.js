// The painted sky: gradient, setting sun, moon, stars and layered paper clouds.

const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uMiddle;
  uniform vec3 uHorizon;
  uniform vec3 uSunGlow;
  uniform vec3 uCloudLight;
  uniform vec3 uCloudShade;
  uniform vec3 uSunDirection;
  uniform vec3 uMoonDirection;
  uniform float uStars;
  uniform float uTime;
  varying vec3 vDirection;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float billow(vec2 p) {
    float sum = 0.0;
    float amplitude = 0.55;
    for (int octave = 0; octave < 4; octave++) {
      sum += amplitude * noise(p);
      p = p * 2.1 + 7.3;
      amplitude *= 0.48;
    }
    return sum;
  }

  void main() {
    vec3 direction = normalize(vDirection);
    float height = max(direction.y, 0.0);
    float towardSun = max(dot(direction, uSunDirection), 0.0);
    vec3 color = mix(uHorizon, uMiddle, smoothstep(0.0, 0.2, height));
    color = mix(color, uTop, smoothstep(0.14, 0.66, height));
    color += uSunGlow * (pow(towardSun, 5.0) * 0.42 + pow(towardSun, 48.0) * 0.6);
    color += uSunGlow * 5.0 * smoothstep(0.9991, 0.99935, towardSun);

    vec2 starCell = vec2(atan(direction.z, direction.x) * 95.0, direction.y * 130.0);
    float star = hash(floor(starCell));
    float glint = smoothstep(0.42, 0.0, length(fract(starCell) - 0.5)) * step(0.972, star);
    color += vec3(0.9, 0.92, 1.0) * glint * uStars * (0.7 + 0.5 * sin(uTime * 2.0 + star * 900.0)) * smoothstep(0.03, 0.3, height);

    float moon = dot(direction, uMoonDirection);
    float crescent = smoothstep(0.9982, 0.99845, moon) * (1.0 - smoothstep(0.9979, 0.9982, dot(direction, normalize(uMoonDirection + vec3(0.034, 0.018, 0.0)))));
    color += (vec3(1.0, 0.93, 0.74) * 2.4 * crescent + vec3(0.42, 0.46, 0.86) * pow(max(moon, 0.0), 90.0) * 0.45) * uStars;

    vec2 drift = direction.xz / (height + 0.16);
    float cloud = billow(drift * vec2(0.62, 1.25) + vec2(uTime * 0.006, 0.0));
    float body = smoothstep(0.53, 0.56, cloud);
    float lit = smoothstep(0.6, 0.63, cloud);
    vec3 cloudColor = mix(uCloudLight, uCloudShade, lit);
    cloudColor += uSunGlow * pow(towardSun, 3.0) * 0.55 * (1.0 - lit);
    color = mix(color, cloudColor, body * 0.86 * smoothstep(0.015, 0.12, height) * smoothstep(0.95, 0.4, height));
    gl_FragColor = vec4(color, 1.0);
  }
`;

class Sky {
  constructor() {
    this.uniforms = {
      uTop: { value: new THREE.Color() },
      uMiddle: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uSunGlow: { value: new THREE.Color() },
      uCloudLight: { value: new THREE.Color() },
      uCloudShade: { value: new THREE.Color() },
      uSunDirection: { value: new THREE.Vector3() },
      uMoonDirection: { value: new THREE.Vector3(0.42, 0.44, 0.8).normalize() },
      uStars: { value: 0 },
      uTime: ISLAND_UNIFORMS.uTime,
    };
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        varying vec3 vDirection;
        void main() {
          vDirection = position;
          vec4 placed = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
          gl_Position = placed.xyww;
        }
      `,
      fragmentShader: SKY_FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }
}
