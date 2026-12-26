// Bao, the pup chef: cream fur, one caramel ear, a teal apron and a lantern on a bamboo rod.

const FUR = '#f8dcac';
const CARAMEL = '#c9763f';
const APRON = '#1f9a94';
const SCARF = '#f2553d';
const INK = '#33203c';

class PupModel {
  constructor() {
    this.material = createToonMaterial({ glow: true, rim: 0.35, cutaway: false });
    this.root = new THREE.Group();
    this.body = this.part(this.root, this.buildBody(), 0, 0, 0);
    this.head = this.part(this.body, this.buildHead(), 0, 0.92, 0.02);
    this.ears = [-1, 1].map((side) => this.part(this.head, this.buildEar(side), side * 0.33, 0.5, 0));
    this.arms = [-1, 1].map((side) => this.part(this.body, this.buildArm(), side * 0.29, 0.8, 0.02));
    this.legs = [-1, 1].map((side) => this.part(this.root, this.buildLeg(), side * 0.16, 0.34, 0));
    this.tail = this.part(this.body, this.buildTail(), 0, 0.5, -0.27);
    this.lantern = this.part(this.body, this.buildLantern(), -0.12, 0.75, -0.26);
    this.light = new THREE.PointLight('#ff9d4c', 0, 13, 1.3);
    this.light.position.set(-0.6, 3.2, -0.8);
    this.body.add(this.light);
    this.stride = 0;
    this.squash = 0;
  }

  part(parent, builder, x, y, z) {
    const mesh = builder.toMesh(this.material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  buildBody() {
    return new MeshBuilder()
      .tube(0.23, 0.33, 0.56, FUR, { y: 0.56, sides: 14, smooth: true })
      .ball(0.33, 0.2, 0.3, FUR, { y: 0.34 })
      .ball(0.29, 0.34, 0.14, APRON, { y: 0.52, z: 0.2 })
      .box(0.24, 0.13, 0.05, '#fff2d5', { y: 0.46, z: 0.335, rx: -0.1 })
      .torus(0.31, 0.035, '#157a78', { y: 0.55, rx: Math.PI / 2 })
      .torus(0.21, 0.085, SCARF, { y: 0.84, rx: Math.PI / 2 })
      .box(0.15, 0.3, 0.05, SCARF, { x: 0.1, y: 0.7, z: 0.27, rz: 0.25, rx: -0.15 });
  }

  buildHead() {
    const head = new MeshBuilder()
      .ball(0.44, 0.4, 0.4, FUR, { y: 0.33 })
      .ball(0.25, 0.26, 0.2, CARAMEL, { x: 0.2, y: 0.42, z: 0.2 })
      .ball(0.21, 0.155, 0.19, '#fff6e6', { y: 0.22, z: 0.36 })
      .ball(0.075, 0.055, 0.05, INK, { y: 0.29, z: 0.54 })
      .box(0.11, 0.05, 0.05, '#ff8a86', { y: 0.13, z: 0.5, rx: 0.4 })
      .torus(0.415, 0.05, '#fff6e6', { y: 0.5, rx: Math.PI / 2 - 0.12, sides: 26 })
      .ball(0.06, 0.06, 0.04, SCARF, { y: 0.55, z: 0.42 })
      .box(0.08, 0.26, 0.04, '#fff6e6', { x: -0.05, y: 0.44, z: -0.44, rz: 0.35 })
      .box(0.08, 0.24, 0.04, '#fff6e6', { x: 0.08, y: 0.43, z: -0.44, rz: -0.35 });
    for (const side of [-1, 1]) {
      head.ball(0.058, 0.085, 0.04, INK, { x: side * 0.175, y: 0.36, z: 0.375 });
      head.ball(0.02, 0.026, 0.015, '#ffffff', { x: side * 0.16, y: 0.395, z: 0.413 });
      head.ball(0.075, 0.042, 0.03, '#ffa58c', { x: side * 0.29, y: 0.235, z: 0.3 });
    }
    return head;
  }

  buildEar(side) {
    return new MeshBuilder().ball(0.12, 0.23, 0.09, side > 0 ? CARAMEL : FUR, { x: side * 0.07, y: -0.12, rz: side * 0.35 });
  }

  buildArm() {
    return new MeshBuilder().ball(0.085, 0.2, 0.09, FUR, { y: -0.16 }).ball(0.095, 0.085, 0.1, '#fff6e6', { y: -0.34, z: 0.02 });
  }

  buildLeg() {
    return new MeshBuilder().ball(0.105, 0.2, 0.115, FUR, { y: -0.14 }).ball(0.12, 0.08, 0.17, '#fff6e6', { y: -0.27, z: 0.05 });
  }

  buildTail() {
    return new MeshBuilder()
      .ball(0.1, 0.12, 0.12, FUR, { z: -0.07 })
      .ball(0.11, 0.13, 0.11, FUR, { y: 0.13, z: -0.15 })
      .ball(0.1, 0.1, 0.1, CARAMEL, { y: 0.26, z: -0.08 })
      .ball(0.07, 0.07, 0.07, '#fff6e6', { y: 0.29, z: 0.01 });
  }

  buildLantern() {
    return new MeshBuilder()
      .bar([0.1, -0.35, 0], [-0.12, 1.05, -0.12], 0.026, '#7fae5a')
      .bar([-0.12, 1.05, -0.12], [-0.24, 1.15, -0.42], 0.022, '#7fae5a')
      .ball(0.15, 0.17, 0.15, '#ff7628', { x: -0.24, y: 0.92, z: -0.42, glow: 0.05 })
      .tube(0.07, 0.08, 0.05, TIMBER_DARK, { x: -0.24, y: 1.09, z: -0.42, sides: 8 })
      .tube(0.08, 0.07, 0.05, TIMBER_DARK, { x: -0.24, y: 0.75, z: -0.42, sides: 8 });
  }

  /** `speed` in m/s drives the gait; `mode` is walk, air, drive or cheer. */
  animate(time, dt, speed, mode) {
    this.stride += dt * (4 + speed * 1.35);
    const swing = mode === 'walk' ? clamp(speed / 4.5, 0, 1) : 0;
    const step = Math.sin(this.stride) * swing;
    this.squash = damp(this.squash, 0, 9, dt);
    const breath = Math.sin(time * 2.4) * 0.012;
    this.root.scale.set(1 + this.squash * 0.5, 1 - this.squash + breath, 1 + this.squash * 0.5);
    this.body.position.y = Math.abs(Math.cos(this.stride)) * swing * 0.085;
    this.body.rotation.set(swing * speed * 0.016, 0, step * 0.06);
    this.head.rotation.set(-swing * 0.05, Math.sin(time * 0.7) * 0.12 * (1 - swing), Math.sin(time * 1.1) * 0.05);
    this.ears.forEach((ear, index) => {
      const side = index ? 1 : -1;
      const lift = mode === 'air' ? 1.1 : Math.abs(Math.sin(this.stride)) * swing * 0.45 + (mode === 'drive' ? 0.35 + Math.sin(time * 13) * 0.08 : 0);
      ear.rotation.z = side * lift;
    });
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
