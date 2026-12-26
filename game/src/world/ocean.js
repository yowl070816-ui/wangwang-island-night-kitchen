// The sea: mirrored lanterns and mountains, teal shallows, rolling foam and a path of light.

const OCEAN_FRAGMENT = /* glsl */ `
  uniform sampler2D uMirror;
  uniform sampler2D uFieldMap;
  uniform vec3 uShallow;
  uniform vec3 uDeep;
  uniform vec3 uHorizon;
  uniform vec3 uGlitter;
  uniform vec3 uLightDirection;
  uniform float uTime;
  uniform float uNight;
  varying vec3 vWorld;
  varying vec4 vMirror;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    vec2 p = vWorld.xz;
    float distanceToEye = length(cameraPosition - vWorld);
    float calm = 1.0 / (1.0 + distanceToEye * 0.012);
    float swellA = noise(p * 0.23 + vec2(uTime * 0.55, uTime * 0.2)) - 0.5;
    float swellB = noise(p * vec2(0.61, 0.5) - vec2(uTime * 0.42, uTime * 0.6)) - 0.5;
    vec2 ripple = vec2(swellA + swellB * 0.6, swellB - swellA * 0.4);
    vec3 normal = normalize(vec3(ripple.x * 0.34, 1.0, ripple.y * 0.34));
    vec3 view = normalize(cameraPosition - vWorld);

    vec2 inside = smoothstep(vec2(0.5), vec2(0.47), abs(p / WORLD_SIZE));
    float seabed = mix(-10.0, texture2D(uFieldMap, p / WORLD_SIZE + 0.5).b * 14.0 - 10.0, inside.x * inside.y);
    float depth = max(-seabed, 0.0);
    vec3 body = mix(uShallow * 1.25, uShallow, smoothstep(0.0, 1.6, depth));
    body = mix(body, uDeep, smoothstep(1.4, 7.5, depth));
    body *= 0.93 + 0.14 * step(0.08, swellA + swellB * 0.5);

    vec2 mirrorUv = vMirror.xy / vMirror.w + ripple * vec2(0.05, 0.11) * (0.35 + calm);
    vec3 mirrored = texture2D(uMirror, clamp(mirrorUv, 0.002, 0.998)).rgb;
    float fresnel = 0.16 + 0.68 * pow(1.0 - max(dot(view, normal), 0.0), 3.0);
    vec3 color = mix(body, mirrored, fresnel);
    color = mix(color, uHorizon, smoothstep(420.0, 1300.0, distanceToEye) * 0.85);

    vec3 halfway = normalize(uLightDirection + view);
    float sparkle = pow(max(dot(normalize(vec3(ripple.x * 0.9, 1.0, ripple.y * 0.9)), halfway), 0.0), 90.0);
    color += uGlitter * smoothstep(0.22, 0.4, sparkle * (0.55 + noise(p * 1.7 + uTime))) * 1.1;

    float shoreNoise = noise(p * 0.35) * 0.9 + noise(p * 1.4 + uTime * 0.2) * 0.45;
    float roll = fract(depth * 0.52 + uTime * 0.13 + shoreNoise * 0.4);
    float foam = smoothstep(0.82, 0.88, roll) * (1.0 - smoothstep(0.98, 1.0, roll)) * smoothstep(3.0, 0.5, depth);
    foam = max(foam, smoothstep(0.42, 0.26, depth + shoreNoise * 0.22 + sin(uTime * 0.9) * 0.08));
    color = mix(color, mix(vec3(1.0, 0.95, 0.88), vec3(0.62, 0.78, 1.0), uNight), foam * 0.85);
    gl_FragColor = vec4(color, 1.0);
  }
`;

class Ocean {
  constructor(fieldTexture) {
    this.mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.mirrorCamera = new THREE.PerspectiveCamera();
    this.mirrorEnabled = true;
    this.uniforms = {
      uMirror: { value: this.mirror.texture },
      uMirrorMatrix: { value: new THREE.Matrix4() },
      uFieldMap: { value: fieldTexture },
      uShallow: { value: new THREE.Color() },
      uDeep: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uGlitter: { value: new THREE.Color() },
      uLightDirection: { value: new THREE.Vector3() },
      uTime: ISLAND_UNIFORMS.uTime,
      uNight: ISLAND_UNIFORMS.uNight,
    };
    const material = new THREE.ShaderMaterial({
      defines: { WORLD_SIZE: WORLD_SIZE.toFixed(1) },
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        uniform mat4 uMirrorMatrix;
        varying vec3 vWorld;
        varying vec4 vMirror;
        void main() {
          vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
          vMirror = uMirrorMatrix * vec4(vWorld, 1.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }
      `,
      fragmentShader: OCEAN_FRAGMENT,
    });
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(1500, 64).rotateX(-Math.PI / 2), material);
    this.mesh.frustumCulled = false;
  }

  resize(width, height) {
    this.mirror.setSize(Math.max(2, Math.round(width * 0.45)), Math.max(2, Math.round(height * 0.45)));
  }

  syncLight(dayCycle) {
    this.uniforms.uShallow.value.copy(dayCycle.waterColor);
    this.uniforms.uDeep.value.copy(dayCycle.deepColor);
    this.uniforms.uHorizon.value.copy(dayCycle.sky.uniforms.uHorizon.value).lerp(dayCycle.fogColor, 0.35);
    this.uniforms.uGlitter.value.copy(dayCycle.light.color);
    const moonlit = dayCycle.time > 0.5;
    const { uSunDirection, uMoonDirection } = dayCycle.sky.uniforms;
    this.uniforms.uLightDirection.value.copy(moonlit ? uMoonDirection.value : uSunDirection.value);
  }

  /** Renders the island upside down through the water plane, clipped at the waterline. */
  renderMirror(renderer, scene, camera) {
    this.mesh.position.set(camera.position.x, 0, camera.position.z);
    this.mesh.updateMatrixWorld();
    if (!this.mirrorEnabled) return;
    const { mirrorCamera } = this;
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const upward = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    mirrorCamera.position.set(camera.position.x, -camera.position.y, camera.position.z);
    mirrorCamera.up.set(upward.x, -upward.y, upward.z);
    mirrorCamera.lookAt(camera.position.x + forward.x, -(camera.position.y + forward.y), camera.position.z + forward.z);
    mirrorCamera.near = camera.near;
    mirrorCamera.far = camera.far;
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
    mirrorCamera.updateMatrixWorld();
    this.uniforms.uMirrorMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(mirrorCamera.projectionMatrix).multiply(mirrorCamera.matrixWorldInverse);
    this.clipBelowWater(mirrorCamera);
    this.mesh.visible = false;
    renderer.setRenderTarget(this.mirror);
    renderer.clear();
    renderer.render(scene, mirrorCamera);
    this.mesh.visible = true;
  }

  /** Bends the near plane onto the water surface (oblique projection), so nothing underwater shows. */
  clipBelowWater(mirrorCamera) {
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0).applyMatrix4(mirrorCamera.matrixWorldInverse);
    const clip = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const matrix = mirrorCamera.projectionMatrix.elements;
    const corner = new THREE.Vector4((Math.sign(clip.x) + matrix[8]) / matrix[0], (Math.sign(clip.y) + matrix[9]) / matrix[5], -1, (1 + matrix[10]) / matrix[14]);
    clip.multiplyScalar(2 / clip.dot(corner));
    matrix[2] = clip.x;
    matrix[6] = clip.y;
    matrix[10] = clip.z + 1;
    matrix[14] = clip.w;
    mirrorCamera.projectionMatrixInverse.copy(mirrorCamera.projectionMatrix).invert();
  }
}
