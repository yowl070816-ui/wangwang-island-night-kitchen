// Cloudtop Light (灯塔): the striped tower on the summit and the lookout over the whole island.

const LIGHTHOUSE_HEIGHT = 31;
const LOOKOUT = { x: 6, z: -65.5, halfWidth: 4.6, halfDepth: 3.6 };

function createBeamMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uPower: { value: 0 } },
    vertexShader: /* glsl */ `
      varying float vAlong;
      varying vec3 vNormalView;
      varying vec3 vEye;
      void main() {
        vAlong = uv.y;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vEye = -view.xyz;
        vNormalView = normalMatrix * normal;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPower;
      varying float vAlong;
      varying vec3 vNormalView;
      varying vec3 vEye;
      void main() {
        float soft = pow(abs(dot(normalize(vNormalView), normalize(vEye))), 1.6);
        gl_FragColor = vec4(vec3(1.0, 0.84, 0.52) * uPower * soft * pow(vAlong, 2.2) * 0.75, 1.0);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

class LighthouseLandmark {
  constructor(kit) {
    this.kit = kit;
    this.power = 0;
    this.lit = false;
    this.summit = kit.groundAt(SUMMIT.x, SUMMIT.z);
    this.buildTower(SUMMIT.x, SUMMIT.z - 4);
    this.buildLookout();
    kit.house({ x: 33, z: -103, yaw: -0.9, width: 8, depth: 6.6, roof: '#2c7f8c', curtain: '#e8743b', chimney: true });
    kit.props.addPile(24, -112, 0.5);
    kit.finish();
  }

  buildTower(x, z) {
    const { kit, summit } = this;
    const { builder } = kit;
    const radiusAt = (y) => lerp(4.6, 2.7, Math.pow(y / LIGHTHOUSE_HEIGHT, 0.8));
    builder.at(x, summit, z);
    builder.tube(5.8, 6.6, 1.6, STONE, { y: 0.5, sides: 12 });
    const bands = 8;
    for (let band = 0; band < bands; band += 1) {
      const low = (band / bands) * LIGHTHOUSE_HEIGHT;
      const high = ((band + 1) / bands) * LIGHTHOUSE_HEIGHT;
      builder.tube(radiusAt(high), radiusAt(low), high - low, band % 2 ? '#f0624a' : '#fff3dc', { y: 1 + (low + high) / 2, sides: 16, smooth: true });
    }
    for (let window = 0; window < 5; window += 1) {
      const y = 5.5 + window * 5.4;
      const angle = 1.3 + window * 0.9;
      const radius = radiusAt(y);
      builder.box(1.1, 1.7, 0.5, WINDOW_GLOW, { x: Math.sin(angle) * radius, y, z: Math.cos(angle) * radius, ry: angle, glow: 0.2 + window * 0.08 });
      builder.box(1.5, 0.25, 0.7, TIMBER_DARK, { x: Math.sin(angle) * radius, y: y - 1, z: Math.cos(angle) * radius, ry: angle });
    }
    builder.box(2.2, 3.2, 0.7, '#7a3f3a', { y: 2.4, z: 4.5 });
    builder.box(1.6, 2.6, 0.8, '#ffb65c', { y: 2.2, z: 4.55, glow: 0.15 });
    const top = LIGHTHOUSE_HEIGHT + 1;
    builder.tube(4.3, 3.2, 1.1, '#3b4a86', { y: top + 0.3, sides: 16 });
    for (let post = 0; post < 16; post += 1) {
      const angle = (post / 16) * TAU;
      builder.box(0.14, 1.3, 0.14, '#fff3dc', { x: Math.cos(angle) * 4.1, y: top + 1.4, z: Math.sin(angle) * 4.1 });
    }
    builder.torus(4.1, 0.1, '#fff3dc', { y: top + 2, rx: Math.PI / 2, sides: 32 });
    for (let post = 0; post < 8; post += 1) {
      const angle = (post / 8) * TAU;
      builder.box(0.2, 4, 0.2, '#3b4a86', { x: Math.cos(angle) * 2.35, y: top + 2.8, z: Math.sin(angle) * 2.35 });
    }
    builder.tube(0.3, 3.3, 2.6, '#2c7f8c', { y: top + 6, sides: 12 });
    builder.tube(0.12, 0.12, 2.4, TIMBER_DARK, { y: top + 8.2, sides: 6 });
    builder.ball(0.72, 0.62, 0.22, '#ffd166', { y: top + 9.6 });
    for (let toe = 0; toe < 4; toe += 1) builder.ball(0.25, 0.3, 0.18, '#ffd166', { x: -0.75 + toe * 0.5, y: top + 10.35 + (toe % 3 ? 0.22 : 0) });
    kit.collision.addPost(x, z, 6.1, summit + 60);

    this.lampMaterial = new THREE.MeshBasicMaterial({ color: '#8a7a6a' });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.7, 16, 12), this.lampMaterial);
    lamp.position.set(x, summit + top + 2.9, z);
    this.beam = new THREE.Group();
    this.beam.position.copy(lamp.position);
    this.beamMaterial = createBeamMaterial();
    const cone = new THREE.CylinderGeometry(1.3, 17, 240, 24, 1, true).translate(0, -120, 0).rotateX(-Math.PI / 2 + 0.07);
    for (const side of [0, Math.PI]) {
      const ray = new THREE.Mesh(cone, this.beamMaterial);
      ray.rotation.y = side;
      this.beam.add(ray);
    }
    this.beam.visible = false;
    kit.scene.add(lamp, this.beam);
  }

  /** A timber deck reaching over the southern edge: every road and landmark lies below it. */
  buildLookout() {
    const { kit, summit } = this;
    const { x, z, halfWidth, halfDepth } = LOOKOUT;
    const y = summit + 0.35;
    kit.builder.at(x, y, z);
    for (let plank = 0; plank < halfDepth * 2.5; plank += 1) kit.builder.box(halfWidth * 2, 0.24, 0.76, plank % 3 ? '#a8714e' : '#bd8255', { y: -0.12, z: (plank + 0.5) * 0.8 - halfDepth });
    for (const px of [-halfWidth + 0.4, 0, halfWidth - 0.4]) {
      kit.builder.tube(0.26, 0.3, 16, TIMBER, { x: px, y: -8.1, z: halfDepth - 0.6, sides: 7 });
      kit.builder.bar([px, -7, -halfDepth + 1], [px, -0.4, halfDepth - 0.8], 0.18, TIMBER);
    }
    const rail = (from, to) => {
      kit.builder.bar([from[0], 1.05, from[1]], [to[0], 1.05, to[1]], 0.09, '#d9503f');
      kit.builder.bar([from[0], 0.55, from[1]], [to[0], 0.55, to[1]], 0.06, '#d9503f');
      const posts = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 2.5);
      for (let post = 0; post <= posts; post += 1) kit.builder.box(0.2, 1.25, 0.2, TIMBER, { x: lerp(from[0], to[0], post / posts), y: 0.6, z: lerp(from[1], to[1], post / posts) });
    };
    const w = halfWidth - 0.2;
    const d = halfDepth - 0.2;
    rail([-w, d], [w, d]);
    rail([-w, -1], [-w, d]);
    rail([w, -1], [w, d]);
    kit.builder.tube(0.05, 0.09, 1.3, TIMBER_DARK, { x: 2.6, y: 0.65, z: d - 0.7, sides: 6 });
    kit.builder.tube(0.17, 0.12, 1.2, '#2c7f8c', { x: 2.6, y: 1.42, z: d - 0.5, rx: Math.PI / 2 - 0.15, sides: 10 });
    kit.builder.tube(0.21, 0.21, 0.12, '#ffd166', { x: 2.6, y: 1.33, z: d + 0.08, rx: Math.PI / 2 - 0.15, sides: 10 });
    for (const px of [-w, w]) kit.lanterns.hang(x + px, y + 1.75, z + d, { size: 0.9, reach: 9 });
    kit.collision.addPlatform(x, z, halfWidth, halfDepth, 0, y);
    kit.collision.addBlock(x, z + halfDepth, halfWidth, 0.25, 0, y + 1.1);
    for (const side of [-1, 1]) kit.collision.addBlock(x + side * halfWidth, z + halfDepth / 2, 0.25, halfDepth / 2 + 0.5, 0, y + 1.1);
  }

  ignite() {
    this.lit = true;
  }

  update(time, dt) {
    this.power = damp(this.power, this.lit ? 1 : 0, 0.8, dt);
    this.beam.visible = this.power > 0.01;
    this.beam.rotation.y = time * 0.32;
    this.beamMaterial.uniforms.uPower.value = this.power;
    this.lampMaterial.color.setRGB(0.25 + this.power * 5, 0.2 + this.power * 4, 0.18 + this.power * 2.3);
  }
}
