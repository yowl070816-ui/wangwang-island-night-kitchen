// One evening on the island: colour and light keyframes from golden dusk to a violet-blue night.

const EVENING_KEYS = [
  {
    at: 0, top: '#5f78dc', middle: '#f3a27c', horizon: '#ffd894', sunGlow: '#ff9d4d', cloudLight: '#ffe2b8', cloudShade: '#e08d92',
    light: '#ffc58c', lightPower: 3.5, sky: '#a9b4ff', ground: '#c98a78', ambient: 1.75, water: '#38c9bf', deep: '#1f79a8',
    fog: '#e9a88e', rim: '#ffb27a', stars: 0, night: 0, height: 0.36,
  },
  {
    at: 0.3, top: '#4650b4', middle: '#d9709a', horizon: '#ffb06f', sunGlow: '#ff7a45', cloudLight: '#ffb48c', cloudShade: '#a35a9a',
    light: '#ffa87a', lightPower: 3.1, sky: '#9aa4ff', ground: '#a9789c', ambient: 2.05, water: '#2fb4ba', deep: '#28589c',
    fog: '#c5789c', rim: '#ff9f70', stars: 0.25, night: 0.62, height: 0.17,
  },
  {
    at: 0.52, top: '#2a2f86', middle: '#8a4fa6', horizon: '#ee7f86', sunGlow: '#d9486a', cloudLight: '#c06aa8', cloudShade: '#5b3f92',
    light: '#a58cff', lightPower: 1.2, sky: '#8a96ff', ground: '#7a609f', ambient: 2.05, water: '#2794ab', deep: '#27408c',
    fog: '#7c5aa6', rim: '#d490ff', stars: 0.7, night: 0.95, height: 0.05,
  },
  {
    at: 1, top: '#141a56', middle: '#2f3c96', horizon: '#6a6cc4', sunGlow: '#3b3f9a', cloudLight: '#5662bd', cloudShade: '#2b3280',
    light: '#a9beff', lightPower: 1.9, sky: '#6f82ee', ground: '#4b4688', ambient: 1.6, water: '#2a93b0', deep: '#1c3580',
    fog: '#434c9e', rim: '#9fb4ff', stars: 1, night: 1, height: -0.1,
  },
];

const EVENING_SECONDS = 560;
const SUN_BEARING = { x: -0.93, z: 0.37 };

class DayCycle {
  constructor(scene, sky) {
    this.time = 0;
    this.sky = sky;
    this.fogColor = new THREE.Color();
    this.waterColor = new THREE.Color();
    this.deepColor = new THREE.Color();
    this.light = new THREE.DirectionalLight('#ffffff', 3);
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(2048, 2048);
    this.light.shadow.bias = -0.0006;
    this.light.shadow.normalBias = 0.12;
    this.light.shadow.radius = 2.5;
    this.ambient = new THREE.HemisphereLight('#ffffff', '#ffffff', 1.5);
    this.shade = new THREE.Color();
    this.lightDirection = new THREE.Vector3();
    scene.add(this.light, this.light.target, this.ambient);
  }

  /** Lets the evening pass; `floor` keeps the sky at least as late as the story needs. */
  advance(dt, floor) {
    this.time = clamp(this.time + dt / EVENING_SECONDS, 0, 1);
    if (this.time < floor) this.time = Math.min(floor, this.time + dt * 0.012);
  }

  apply(focus, shadowReach) {
    const next = EVENING_KEYS.findIndex((key) => key.at >= this.time);
    const to = EVENING_KEYS[Math.max(next, 1)];
    const from = EVENING_KEYS[Math.max(next, 1) - 1];
    const t = clamp((this.time - from.at) / (to.at - from.at), 0, 1);
    const mix = (key, target) => target.set(from[key]).lerp(this.shade.set(to[key]), t);
    const blend = (key) => lerp(from[key], to[key], t);
    const { uniforms } = this.sky;
    mix('top', uniforms.uTop.value);
    mix('middle', uniforms.uMiddle.value);
    mix('horizon', uniforms.uHorizon.value);
    mix('sunGlow', uniforms.uSunGlow.value);
    mix('cloudLight', uniforms.uCloudLight.value);
    mix('cloudShade', uniforms.uCloudShade.value);
    uniforms.uStars.value = blend('stars');
    uniforms.uSunDirection.value.set(SUN_BEARING.x, blend('height'), SUN_BEARING.z).normalize();
    mix('fog', this.fogColor);
    mix('water', this.waterColor);
    mix('deep', this.deepColor);
    mix('rim', ISLAND_UNIFORMS.uRimColor.value);
    ISLAND_UNIFORMS.uNight.value = blend('night');

    mix('light', this.light.color);
    mix('sky', this.ambient.color);
    mix('ground', this.ambient.groundColor);
    this.ambient.intensity = blend('ambient');
    const moonlit = this.time > 0.5;
    const handover = smoothstep(0, 0.07, Math.abs(this.time - 0.5));
    this.light.intensity = blend('lightPower') * lerp(0.12, 1, handover);
    if (moonlit) this.lightDirection.set(0.34, 0.86, 0.48);
    else this.lightDirection.set(SUN_BEARING.x, Math.max(0.34, blend('height') + 0.26), SUN_BEARING.z);
    this.aimShadow(focus, shadowReach);
  }

  /** Keeps the shadow map centred on the action, snapped to its own texels so edges never crawl. */
  aimShadow(focus, reach) {
    const { shadow, target, position } = this.light;
    const texel = (reach * 2) / shadow.mapSize.x;
    target.position.set(Math.round(focus.x / texel) * texel, focus.y, Math.round(focus.z / texel) * texel);
    position.copy(this.lightDirection).normalize().multiplyScalar(260).add(target.position);
    if (shadow.camera.right === reach) return;
    Object.assign(shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 10, far: 560 });
    shadow.camera.updateProjectionMatrix();
  }
}
