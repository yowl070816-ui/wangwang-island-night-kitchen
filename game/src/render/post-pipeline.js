// Film finish: ink outlines from depth, coloured haze, lantern bloom and one shared colour grade.

const FULLSCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BRIGHT_FRAGMENT = /* glsl */ `
  uniform sampler2D uSource;
  varying vec2 vUv;
  void main() {
    vec3 color = min(texture2D(uSource, vUv).rgb, vec3(6.0));
    float peak = max(color.r, max(color.g, color.b));
    gl_FragColor = vec4(color * smoothstep(0.92, 1.7, peak), 1.0);
  }
`;

const DOWNSAMPLE_FRAGMENT = /* glsl */ `
  uniform sampler2D uSource;
  uniform vec2 uTexel;
  varying vec2 vUv;
  void main() {
    vec3 sum = texture2D(uSource, vUv).rgb * 4.0;
    sum += texture2D(uSource, vUv + uTexel).rgb + texture2D(uSource, vUv - uTexel).rgb;
    sum += texture2D(uSource, vUv + vec2(uTexel.x, -uTexel.y)).rgb + texture2D(uSource, vUv - vec2(uTexel.x, -uTexel.y)).rgb;
    gl_FragColor = vec4(sum / 8.0, 1.0);
  }
`;

const UPSAMPLE_FRAGMENT = /* glsl */ `
  uniform sampler2D uSource;
  uniform vec2 uTexel;
  varying vec2 vUv;
  void main() {
    vec3 sum = vec3(0.0);
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      float weight = float((2 - abs(x)) * (2 - abs(y)));
      sum += texture2D(uSource, vUv + vec2(float(x), float(y)) * uTexel).rgb * weight;
    }
    gl_FragColor = vec4(sum / 16.0, 1.0);
  }
`;

const FINISH_FRAGMENT = /* glsl */ `
  uniform sampler2D uScene;
  uniform sampler2D uDepth;
  uniform sampler2D uBloom;
  uniform vec2 uTexel;
  uniform vec2 uClip;
  uniform vec3 uFogColor;
  uniform vec3 uFogGlow;
  uniform vec3 uSunDirection;
  uniform mat4 uViewToWorld;
  uniform vec2 uViewScale;
  uniform float uNight;
  uniform float uFade;
  varying vec2 vUv;

  float viewDepth(vec2 uv) {
    float z = texture2D(uDepth, uv).x * 2.0 - 1.0;
    return 2.0 * uClip.x * uClip.y / (uClip.y + uClip.x - z * (uClip.y - uClip.x));
  }

  float inkLine(float center) {
    vec2 stepSize = uTexel * mix(1.35, 0.8, smoothstep(20.0, 160.0, center));
    float left = viewDepth(vUv - vec2(stepSize.x, 0.0));
    float right = viewDepth(vUv + vec2(stepSize.x, 0.0));
    float down = viewDepth(vUv - vec2(0.0, stepSize.y));
    float up = viewDepth(vUv + vec2(0.0, stepSize.y));
    float bend = max(abs(left + right - 2.0 * center), abs(up + down - 2.0 * center)) / center;
    float ink = smoothstep(0.012, 0.045, bend);
    return ink * (1.0 - smoothstep(70.0, 330.0, center));
  }

  /** Zero on and right beside anything drawn without outlines. */
  float inkable(float here) {
    float left = texture2D(uScene, vUv - vec2(uTexel.x, 0.0)).a;
    float right = texture2D(uScene, vUv + vec2(uTexel.x, 0.0)).a;
    float down = texture2D(uScene, vUv - vec2(0.0, uTexel.y)).a;
    float up = texture2D(uScene, vUv + vec2(0.0, uTexel.y)).a;
    return min(1.0, min(here, min(min(left, right), min(down, up))));
  }

  vec3 compress(vec3 light) {
    return min(light, 0.42) + 0.58 * (1.0 - exp(-max(light - 0.42, 0.0) / 0.62));
  }

  /** At night highlights roll off by their strongest channel, so lanterns stay orange instead of turning yellow. */
  vec3 shoulder(vec3 color) {
    float peak = max(max(color.r, color.g), max(color.b, 0.001));
    vec3 sameHue = color * compress(vec3(peak)) / peak;
    return mix(compress(color), sameHue, mix(0.05, 0.75, uNight * uNight));
  }

  void main() {
    vec4 painted = texture2D(uScene, vUv);
    vec3 color = painted.rgb;
    float depth = viewDepth(vUv);
    vec3 ray = normalize(mat3(uViewToWorld) * vec3((vUv * 2.0 - 1.0) * uViewScale, -1.0));
    float isWorld = 1.0 - smoothstep(uClip.y * 0.9, uClip.y * 0.96, depth);

    color = mix(color, color * vec3(0.24, 0.15, 0.34), inkLine(depth) * 0.82 * isWorld * inkable(painted.a));
    float haze = (1.0 - exp(-pow(depth / 620.0, 1.35))) * isWorld;
    vec3 hazeColor = mix(uFogColor, uFogGlow, pow(max(dot(ray, uSunDirection), 0.0), 3.0) * 0.8);
    color = mix(color, hazeColor, haze * 0.86);

    color += texture2D(uBloom, vUv).rgb * mix(0.4, 0.62, uNight) * vec3(1.0, 0.86, 0.7);

    float luma = dot(color, vec3(0.3, 0.55, 0.15));
    color = mix(vec3(luma), color, 1.16);
    color = mix(color, color * vec3(0.93, 0.92, 1.14), (1.0 - smoothstep(0.0, 0.5, luma)) * 0.75);
    color = mix(color, color * vec3(1.07, 1.0, 0.9), smoothstep(0.45, 1.0, luma) * 0.7);
    color = shoulder(max(color, 0.0));
    vec2 centered = vUv - 0.5;
    color *= 1.0 - dot(centered, centered) * 0.42;
    color = pow(color, vec3(1.0 / 2.2));
    color += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    gl_FragColor = vec4(color * uFade, 1.0);
  }
`;

const BLOOM_LEVELS = 5;

class PostPipeline {
  constructor(renderer) {
    this.renderer = renderer;
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.screen.frustumCulled = false;
    this.camera = new THREE.Camera();
    this.fade = 0;
    this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.levels = Array.from({ length: BLOOM_LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.bright = this.createPass(BRIGHT_FRAGMENT, { uSource: { value: null } });
    this.downsample = this.createPass(DOWNSAMPLE_FRAGMENT, { uSource: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.upsample = this.createPass(UPSAMPLE_FRAGMENT, { uSource: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.upsample.blending = THREE.AdditiveBlending;
    this.upsample.transparent = true;
    this.finish = this.createPass(FINISH_FRAGMENT, {
      uScene: { value: this.scene.texture },
      uDepth: { value: this.scene.depthTexture },
      uBloom: { value: this.levels[0].texture },
      uTexel: { value: new THREE.Vector2() },
      uClip: { value: new THREE.Vector2() },
      uFogColor: { value: new THREE.Color() },
      uFogGlow: { value: new THREE.Color() },
      uSunDirection: { value: new THREE.Vector3() },
      uViewToWorld: { value: new THREE.Matrix4() },
      uViewScale: { value: new THREE.Vector2() },
      uNight: ISLAND_UNIFORMS.uNight,
      uFade: { value: 1 },
    });
  }

  createPass(fragmentShader, uniforms) {
    return new THREE.ShaderMaterial({ vertexShader: FULLSCREEN_VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  }

  resize(width, height) {
    this.scene.setSize(width, height);
    this.finish.uniforms.uTexel.value.set(1 / width, 1 / height);
    this.levels.forEach((level, index) => level.setSize(Math.max(2, width >> (index + 1)), Math.max(2, height >> (index + 1))));
  }

  draw(material, target) {
    this.screen.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.screen, this.camera);
  }

  /** Halves the bright parts down a pyramid, then adds them back up for a wide, soft glow. */
  renderBloom() {
    this.bright.uniforms.uSource.value = this.scene.texture;
    this.draw(this.bright, this.levels[0]);
    for (let index = 1; index < BLOOM_LEVELS; index += 1) {
      const source = this.levels[index - 1];
      this.downsample.uniforms.uSource.value = source.texture;
      this.downsample.uniforms.uTexel.value.set(1 / source.width, 1 / source.height);
      this.draw(this.downsample, this.levels[index]);
    }
    for (let index = BLOOM_LEVELS - 1; index > 0; index -= 1) {
      const source = this.levels[index];
      this.upsample.uniforms.uSource.value = source.texture;
      this.upsample.uniforms.uTexel.value.set(1 / source.width, 1 / source.height);
      this.draw(this.upsample, this.levels[index - 1]);
    }
  }

  render(scene, camera, dayCycle) {
    const { renderer } = this;
    const { uniforms } = this.finish;
    renderer.setRenderTarget(this.scene);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.autoClear = false;
    this.renderBloom();
    const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    uniforms.uClip.value.set(camera.near, camera.far);
    uniforms.uViewScale.value.set(tangent * camera.aspect, tangent);
    uniforms.uViewToWorld.value.copy(camera.matrixWorld);
    uniforms.uFogColor.value.copy(dayCycle.fogColor);
    uniforms.uFogGlow.value.copy(dayCycle.sky.uniforms.uHorizon.value);
    uniforms.uSunDirection.value.copy(dayCycle.sky.uniforms.uSunDirection.value);
    uniforms.uFade.value = this.fade;
    this.draw(this.finish, null);
    renderer.autoClear = true;
  }
}
