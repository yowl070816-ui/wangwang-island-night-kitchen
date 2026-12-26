// Bao, the pup chef: cream fur, one caramel ear, a teal apron and a lantern on a bamboo rod.

const INK = '#33203c';

class PupModel {
  constructor() {
    this.material = createToonMaterial({ glow: true, rim: 0.35, cutaway: false });
    this.root = new THREE.Group();
    this.body = this.part(this.root, new MeshBuilder().sculpt('pupBody'), 0, 0, 0);
    this.head = this.part(this.body, this.buildHead(), 0, 0.92, 0.02);
    this.ears = [-1, 1].map((side) => this.part(this.head, new MeshBuilder().sculpt(side > 0 ? 'pupEarLeft' : 'pupEarRight'), side * 0.33, 0.5, 0));
    this.arms = [-1, 1].map((side) => this.part(this.body, new MeshBuilder().sculpt('pupArm'), side * 0.29, 0.8, 0.02));
    this.legs = [-1, 1].map((side) => this.part(this.root, new MeshBuilder().sculpt('pupLeg'), side * 0.16, 0.34, 0));
    this.tail = this.part(this.body, new MeshBuilder().sculpt('pupTail'), 0, 0.5, -0.27);
    this.lantern = this.part(this.body, this.buildLantern(), -0.12, 0.75, -0.26);
    this.light = new THREE.PointLight('#ff9d4c', 0, 13, 1.3);
    this.light.position.set(-0.6, 3.2, -0.8);
    this.body.add(this.light);
    this.earLift = new Spring(120, 7);
    this.earSwing = new Spring(90, 6);
    this.tailLift = new Spring(60, 5);
    this.stride = 0;
    this.squash = 0;
  }

  part(parent, builder, x, y, z) {
    const mesh = builder.toMesh(this.material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  /** Small glossy features stay separate from the sculpted head so that their edges are crisp. */
  buildHead() {
    const head = new MeshBuilder()
      .sculpt('pupHead')
      .ball(0.075, 0.055, 0.05, INK, { y: 0.29, z: 0.52 })
      .ball(0.022, 0.018, 0.012, '#ffffff', { x: -0.025, y: 0.315, z: 0.563 })
      .torus(0.045, 0.011, INK, { x: -0.045, y: 0.205, z: 0.525, arc: Math.PI, rz: Math.PI, sides: 8 })
      .torus(0.045, 0.011, INK, { x: 0.045, y: 0.205, z: 0.525, arc: Math.PI, rz: Math.PI, sides: 8 })
      .ball(0.05, 0.06, 0.03, '#ff8a86', { y: 0.125, z: 0.475, rx: -0.3 });
    for (const side of [-1, 1]) {
      head.ball(0.062, 0.088, 0.04, INK, { x: side * 0.175, y: 0.375, z: 0.365 });
      head.ball(0.024, 0.03, 0.015, '#ffffff', { x: side * 0.175 - 0.018, y: 0.41, z: 0.4 });
      head.bead(0.012, 0.014, 0.01, '#ffe2c2', { x: side * 0.175 + 0.02, y: 0.345, z: 0.403 });
    }
    return head;
  }

  buildLantern() {
    return new MeshBuilder()
      .bar([0.1, -0.35, 0], [-0.12, 1.05, -0.12], 0.026, '#7fae5a')
      .bar([-0.12, 1.05, -0.12], [-0.24, 1.15, -0.42], 0.022, '#7fae5a')
      .ball(0.15, 0.17, 0.15, '#ff7628', { x: -0.24, y: 0.92, z: -0.42, glow: 0.05 })
      .tube(0.07, 0.08, 0.05, TIMBER_DARK, { x: -0.24, y: 1.09, z: -0.42, sides: 8 })
      .tube(0.08, 0.07, 0.05, TIMBER_DARK, { x: -0.24, y: 0.75, z: -0.42, sides: 8 });
  }

  /** `speed` drives the gait, `climb` (m/s upward) tosses ears and tail; `mode` is walk, air, drive or cheer. */
  animate(time, dt, { speed, climb, mode }) {
    this.stride += dt * (4 + speed * 1.35);
    const swing = mode === 'walk' ? clamp(speed / 4.5, 0, 1) : 0;
    const step = Math.sin(this.stride) * swing;
    this.squash = damp(this.squash, 0, 9, dt);
    const breath = Math.sin(time * 2.4) * 0.012;
    this.root.scale.set(1 + this.squash * 0.5, 1 - this.squash + breath, 1 + this.squash * 0.5);
    this.body.position.y = Math.abs(Math.cos(this.stride)) * swing * 0.085;
    this.body.rotation.set(swing * speed * 0.016, 0, step * 0.06);
    this.head.rotation.set(-swing * 0.05, Math.sin(time * 0.7) * 0.12 * (1 - swing), Math.sin(time * 1.1) * 0.05);
    const bob = Math.sin(this.stride * 2) * swing * speed * 0.055;
    const wind = mode === 'drive' ? 0.3 + Math.sin(time * 13) * 0.07 : 0;
    this.earLift.step(clamp(-climb * 0.16, -0.25, 1.5) + bob + wind, dt).limit(-0.35, 1.6);
    this.earSwing.step(-speed * 0.05 - wind, dt);
    this.tailLift.step(clamp(-climb * 0.12, -0.6, 0.9), dt);
    this.ears.forEach((ear, index) => {
      ear.rotation.z = (index ? 1 : -1) * this.earLift.value;
      ear.rotation.x = -this.earSwing.value * 0.6;
    });
    this.tail.rotation.x = -this.tailLift.value;
    this.tail.rotation.y = Math.sin(time * (mode === 'cheer' ? 19 : 8)) * (mode === 'cheer' ? 0.75 : 0.38);
    this.legs.forEach((leg, index) => {
      const side = index ? 1 : -1;
      leg.rotation.x = mode === 'drive' ? -1.35 : mode === 'air' ? side * 0.6 : step * side * 0.95;
    });
    this.arms.forEach((arm, index) => {
      const side = index ? 1 : -1;
      if (mode === 'drive') arm.rotation.set(-1.25, 0, -side * 0.2);
      else if (mode === 'cheer') arm.rotation.set(-2.7 + Math.sin(time * 12) * 0.25, 0, side * 0.35);
      else if (mode === 'air') arm.rotation.set(-0.6, 0, side * 1.4);
      else arm.rotation.set(-step * side * 0.9, 0, side * 0.2);
    });
    this.light.intensity = ISLAND_UNIFORMS.uNight.value * 3.6;
  }
}
