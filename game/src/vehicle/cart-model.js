// The night kitchen on three wheels: saddle, stove, striped awnings, chimney and paper lanterns.

const CART_RED = '#e2503a';
const CART_CREAM = '#fff0d0';
const CART_TEAL = '#1f8f93';

class CartModel {
  constructor() {
    this.material = createToonMaterial({ glow: true, rim: 0.28, cutaway: false });
    this.root = new THREE.Group();
    this.chassis = new THREE.Group();
    this.root.add(this.chassis);
    this.chassis.add(this.buildKitchen().toMesh(this.material), this.buildFront().toMesh(this.material));
    this.wheels = [[0, 1.55, 0.42], [-0.95, -1.05, 0.46], [0.95, -1.05, 0.46]].map(([x, z, radius]) => this.addWheel(x, z, radius));
    this.fork = new THREE.Group();
    this.fork.position.set(0, 0.95, 1.4);
    this.fork.add(this.buildFork().toMesh(this.material));
    this.chassis.add(this.fork);
    this.swingers = [[-1.02, 2.42, 0.38], [1.02, 2.42, 0.38], [-1.02, 2.42, -1.98], [1.02, 2.42, -1.98]].map(([x, y, z]) => this.addLantern(x, y, z));
    this.addSigns();
    this.addLights();
  }

  buildKitchen() {
    const kitchen = new MeshBuilder();
    kitchen.box(1.9, 0.2, 3.5, TIMBER_DARK, { y: 0.62, z: -0.15 });
    kitchen.box(1.86, 0.95, 2.1, CART_RED, { y: 1.15, z: -0.85 });
    kitchen.box(1.92, 0.12, 2.16, CART_CREAM, { y: 0.88, z: -0.85 });
    kitchen.box(2.16, 0.12, 2.3, '#d99a5b', { y: 1.66, z: -0.85 });
    for (const x of [-0.92, 0.92]) for (const z of [0.12, -1.82]) kitchen.box(0.1, 1.3, 0.1, TIMBER, { x, y: 2.2, z });
    kitchen.box(1.7, 1, 0.08, '#ff7e2a', { y: 2.2, z: -1.8, glow: 0.1 });
    kitchen.box(1.72, 0.1, 0.12, TIMBER, { y: 2.2, z: -1.82 });
    for (let bar = -2; bar <= 2; bar += 1) kitchen.box(0.07, 1, 0.12, TIMBER, { x: bar * 0.36, y: 2.2, z: -1.82 });
    kitchen.roof(2.6, 3, 0.75, CART_TEAL, { y: 2.8, z: -0.85, ridge: 0.62, flick: 0.22 });
    for (const side of [-1, 1]) {
      for (let stripe = 0; stripe < 7; stripe += 1) {
        kitchen.box(0.72, 0.05, 0.33, stripe % 2 ? CART_CREAM : '#ff8a45', { x: side * 1.32, y: 2.6, z: 0.14 - stripe * 0.33, rz: -side * 0.5 });
        kitchen.box(0.05, 0.16, 0.33, stripe % 2 ? CART_CREAM : '#ff8a45', { x: side * 1.63, y: 2.36, z: 0.14 - stripe * 0.33 });
      }
      kitchen.box(0.36, 0.07, 1.9, '#c98a50', { x: side * 1.13, y: 1.5, z: -0.85 });
      kitchen.torus(0.5, 0.1, CART_TEAL, { x: side * 0.98, y: 0.75, z: -1.05, ry: Math.PI / 2, arc: Math.PI, sides: 14 });
      kitchen.ball(0.09, 0.09, 0.05, '#ff5a4a', { x: side * 0.75, y: 0.95, z: -1.93, glow: 0.05 });
    }
    kitchen.tube(0.34, 0.27, 0.26, '#5a5470', { x: -0.42, y: 1.85, z: -0.5, sides: 14 });
    kitchen.tube(0.31, 0.31, 0.05, '#ffb35c', { x: -0.42, y: 1.97, z: -0.5, sides: 14, glow: 0.1 });
    kitchen.tube(0.38, 0.38, 0.09, '#3e3a55', { x: 0.42, y: 1.77, z: -0.95, sides: 14 });
    for (let dumpling = 0; dumpling < 5; dumpling += 1) kitchen.ball(0.1, 0.07, 0.08, '#fff0d8', { x: 0.42 + Math.cos(dumpling * 1.26) * 0.2, y: 1.85, z: -0.95 + Math.sin(dumpling * 1.26) * 0.2 });
    kitchen.ball(0.17, 0.05, 0.17, CART_CREAM, { x: -0.3, y: 1.75, z: -1.35 });
    kitchen.ball(0.17, 0.05, 0.17, '#8fd0e8', { x: -0.3, y: 1.8, z: -1.35 });
    kitchen.tube(0.11, 0.14, 1.2, '#756a86', { x: 0.62, y: 3.5, z: -1.4, sides: 9 });
    kitchen.tube(0.2, 0.14, 0.16, TIMBER_DARK, { x: 0.62, y: 4.12, z: -1.4, sides: 9 });
    kitchen.box(0.6, 0.45, 0.5, '#b9773f', { x: -0.5, y: 3.3, z: -0.1, ry: 0.2 });
    kitchen.pebble(0.17, 0.17, 0.17, '#7fc25e', { x: -0.6, y: 3.6, z: -0.1 });
    kitchen.pebble(0.16, 0.16, 0.16, '#ff8547', { x: -0.38, y: 3.58, z: -0.05 });
    return kitchen;
  }

  buildFront() {
    const front = new MeshBuilder();
    front.box(1.15, 0.24, 1.35, CART_RED, { y: 0.68, z: 0.75 });
    front.box(0.78, 0.38, 0.72, CART_TEAL, { y: 0.9, z: 0.42 });
    front.ball(0.42, 0.14, 0.4, '#8b4c3b', { y: 1.13, z: 0.42 });
    front.box(0.92, 0.74, 0.12, CART_RED, { y: 1.05, z: 1.28, rx: -0.2 });
    front.box(0.7, 0.12, 0.14, CART_CREAM, { y: 1.18, z: 1.33, rx: -0.2 });
    return front;
  }

  buildFork() {
    return new MeshBuilder()
      .bar([-0.17, 0.25, 0], [-0.17, -0.5, 0.17], 0.05, '#cfc6d8')
      .bar([0.17, 0.25, 0], [0.17, -0.5, 0.17], 0.05, '#cfc6d8')
      .bar([-0.52, 0.62, -0.3], [0.52, 0.62, -0.3], 0.045, '#5a5470')
      .bar([0, 0.62, -0.28], [0, 0.2, 0], 0.06, '#5a5470')
      .ball(0.08, 0.08, 0.1, INK, { x: -0.54, y: 0.62, z: -0.3 })
      .ball(0.08, 0.08, 0.1, INK, { x: 0.54, y: 0.62, z: -0.3 })
      .torus(0.5, 0.11, CART_TEAL, { y: -0.52, z: 0.15, ry: Math.PI / 2, arc: Math.PI, sides: 14 })
      .tube(0.2, 0.15, 0.2, '#e8dff0', { y: 0.34, z: 0.16, rx: Math.PI / 2, sides: 14 })
      .ball(0.17, 0.17, 0.05, '#fff0b8', { y: 0.34, z: 0.27, glow: 0.05 });
  }

  addWheel(x, z, radius) {
    const wheel = new MeshBuilder().torus(radius - 0.09, 0.1, '#352b45', { ry: Math.PI / 2, sides: 22 });
    wheel.tube(0.11, 0.11, 0.22, '#ffd166', { rz: Math.PI / 2, sides: 10 });
    for (let spoke = 0; spoke < 6; spoke += 1) {
      const angle = (spoke / 6) * TAU;
      wheel.bar([0, 0, 0], [0, Math.cos(angle) * (radius - 0.12), Math.sin(angle) * (radius - 0.12)], 0.03, CART_CREAM);
    }
    const pivot = new THREE.Group();
    pivot.position.set(x, radius, z);
    pivot.add(wheel.toMesh(this.material));
    this.root.add(pivot);
    return { pivot, spin: pivot.children[0], radius, x, z };
  }

  addLantern(x, y, z) {
    const mesh = new MeshBuilder()
      .bar([0, 0.02, 0], [0, -0.16, 0], 0.015, TIMBER_DARK)
      .ball(0.16, 0.19, 0.16, '#ff7628', { y: -0.34, glow: 0.05 })
      .tube(0.08, 0.09, 0.05, TIMBER_DARK, { y: -0.15, sides: 8 })
      .tube(0.09, 0.08, 0.05, TIMBER_DARK, { y: -0.53, sides: 8 })
      .toMesh(this.material);
    mesh.position.set(x, y, z);
    this.chassis.add(mesh);
    return mesh;
  }

  addSigns() {
    const face = { width: 1.25, height: 0.62, background: '#fff0cf', ink: '#c23b2b', glow: 0.55 };
    for (const side of [-1, 1]) {
      const board = createSign('汪汪', face);
      board.position.set(side * 1.02, 3.2, -0.85);
      board.rotation.set(0, (side * Math.PI) / 2, 0);
      this.chassis.add(board);
    }
    const back = createSign('夜宵', { ...face, width: 1.4, height: 0.66, background: '#c23b2b', ink: '#fff0cf' });
    back.position.set(0, 1.2, -1.92);
    back.rotation.y = Math.PI;
    this.chassis.add(back);
  }

  addLights() {
    this.headlight = new THREE.SpotLight('#ffe2a4', 0, 48, 0.55, 0.7, 1.3);
    this.headlight.position.set(0, 1.35, 1.7);
    this.headlight.target.position.set(0, -0.6, 12);
    this.glow = new THREE.PointLight('#ff9e4a', 0, 15, 1.5);
    this.glow.position.set(0, 2.5, -0.4);
    this.chassis.add(this.headlight, this.headlight.target, this.glow);
  }

  present(time, { steer, rolled, sway }) {
    const night = ISLAND_UNIFORMS.uNight.value;
    this.fork.rotation.y = steer * 0.55;
    this.wheels[0].pivot.rotation.y = steer * 0.55;
    for (const wheel of this.wheels) wheel.spin.rotation.x = rolled / wheel.radius;
    this.swingers.forEach((lantern, index) => {
      lantern.rotation.z = sway.x * 0.5 + Math.sin(time * 2.1 + index) * 0.06;
      lantern.rotation.x = sway.z * 0.5 + Math.cos(time * 1.8 + index) * 0.05;
    });
    this.headlight.intensity = 52 * night;
    this.glow.intensity = 2 + 6 * night;
  }
}
