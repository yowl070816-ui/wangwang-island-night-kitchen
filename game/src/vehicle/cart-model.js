// The night kitchen on three wheels: saddle, stove, striped awnings, chimney and paper lanterns.

const CART_RED = '#e2503a';
const CART_CREAM = '#fff0d0';
const CART_TEAL = '#1f8f93';
const CART_STEEL = '#cfc6d8';
const CART_IRON = '#5a5470';

class CartModel {
  constructor() {
    this.material = createToonMaterial({ glow: true, rim: 0.28, cutaway: false });
    this.root = new THREE.Group();
    this.chassis = new THREE.Group();
    this.root.add(this.chassis);
    for (const part of [this.buildFrame(), this.buildKitchen(), this.buildCanopy(), this.buildStove(), this.buildFront()]) this.chassis.add(part.toMesh(this.material));
    this.wheels = [[0, 1.55, 0.42], [-0.95, -1.05, 0.46], [0.95, -1.05, 0.46]].map(([x, z, radius]) => this.addWheel(x, z, radius));
    this.fork = new THREE.Group();
    this.fork.position.set(0, 0.95, 1.4);
    this.fork.add(this.buildFork().toMesh(this.material));
    this.chassis.add(this.fork);
    this.swingers = [[-1.02, 2.42, 0.38], [1.02, 2.42, 0.38], [-1.02, 2.42, -1.98], [1.02, 2.42, -1.98]].map(([x, y, z]) => this.addLantern(x, y, z));
    this.swing = { x: new Spring(27, 1.5), z: new Spring(27, 1.5) };
    this.addSigns();
    this.addLights();
  }

  /** Bearers, leaf springs and the exhaust: what holds the kitchen above the axle. */
  buildFrame() {
    const frame = new MeshBuilder();
    frame.box(1.9, 0.18, 2.3, TIMBER_DARK, { y: 0.63, z: -0.85 });
    for (const side of [-1, 1]) {
      frame.bar([side * 0.42, 0.6, 0.3], [side * 0.3, 0.62, 1.42], 0.07, CART_IRON);
      for (let leaf = 0; leaf < 3; leaf += 1) frame.box(0.12, 0.035, 1.15 - leaf * 0.3, CART_IRON, { x: side * 0.7, y: 0.52 - leaf * 0.04, z: -1.05 });
      frame.bar([side * 0.6, 0.6, -1.95], [side * 0.6, 0.48, -2.14], 0.035, CART_IRON);
      frame.ball(0.09, 0.09, 0.05, '#ff5a4a', { x: side * 0.78, y: 0.95, z: -1.93, glow: 0.05 });
      frame.torus(0.1, 0.022, CART_STEEL, { x: side * 0.78, y: 0.95, z: -1.93, sides: 12 });
    }
    frame.tube(0.07, 0.07, 1.5, CART_STEEL, { x: 0.5, y: 0.4, z: -1.2, rx: Math.PI / 2, sides: 8 });
    frame.bar([-0.88, 0.48, -2.14], [0.88, 0.48, -2.14], 0.055, CART_STEEL);
    return frame;
  }

  buildKitchen() {
    const kitchen = new MeshBuilder();
    kitchen.box(1.86, 0.95, 2.1, CART_RED, { y: 1.15, z: -0.85, shade: 0.25 });
    kitchen.box(1.92, 0.1, 2.16, CART_CREAM, { y: 0.8, z: -0.85 });
    kitchen.box(2.16, 0.1, 2.3, '#d99a5b', { y: 1.67, z: -0.85 });
    kitchen.box(2.22, 0.06, 2.36, '#a96b3f', { y: 1.6, z: -0.85 });
    for (const side of [-1, 1]) {
      kitchen.torus(0.53, 0.1, CART_TEAL, { x: side * 0.98, y: 0.72, z: -1.05, ry: Math.PI / 2, arc: Math.PI, sides: 16, sz: 1.5 });
      kitchen.box(0.38, 0.06, 1.9, '#c98a50', { x: side * 1.14, y: 1.5, z: -0.85 });
      for (const z of [-1.6, -0.1]) kitchen.bar([side * 0.95, 1.2, z], [side * 1.28, 1.47, z], 0.03, CART_IRON);
      for (const [z, width] of [[-1.62, 0.42], [-0.12, 0.42]]) {
        kitchen.box(0.04, 0.42, width, '#f0694e', { x: side * 0.94, y: 1.2, z });
        kitchen.bead(0.045, 0.045, 0.045, '#ffd166', { x: side * 0.98, y: 1.28, z });
      }
      kitchen.box(0.05, 0.3, 0.5, '#fff6e2', { x: side * 0.95, y: 1.24, z: -0.88 });
      for (let line = 0; line < 3; line += 1) kitchen.box(0.06, 0.03, 0.34, '#7a2f2a', { x: side * 0.955, y: 1.32 - line * 0.08, z: -0.88 });
    }
    for (const x of [-0.92, 0.92]) for (const z of [0.12, -1.82]) kitchen.box(0.1, 1.3, 0.1, TIMBER, { x, y: 2.3, z });
    kitchen.box(1.7, 1, 0.06, '#ff7e2a', { y: 2.2, z: -1.8, glow: 0.1 });
    for (const y of [1.98, 2.42]) kitchen.box(1.72, 0.06, 0.1, TIMBER, { y, z: -1.82 });
    for (let bar = -2; bar <= 2; bar += 1) kitchen.box(0.06, 1, 0.1, TIMBER, { x: bar * 0.36, y: 2.2, z: -1.82 });
    return kitchen;
  }

  buildCanopy() {
    const canopy = new MeshBuilder();
    canopy.roof(2.6, 3, 0.75, CART_TEAL, { y: 2.86, z: -0.85, ridge: 0.62, flick: 0.22 });
    for (const side of [-1, 1]) {
      for (let stripe = 0; stripe < 8; stripe += 1) {
        const color = stripe % 2 ? CART_CREAM : '#ff8a45';
        const z = 0.16 - stripe * 0.288;
        canopy.box(0.74, 0.045, 0.29, color, { x: side * 1.32, y: 2.6, z, rz: -side * 0.5 });
        canopy.tube(0.144, 0.144, 0.04, color, { x: side * 1.64, y: 2.38, z, rz: Math.PI / 2, sides: 12 });
      }
      canopy.bar([side * 0.95, 1.95, -0.05], [side * 1.6, 2.44, -0.05], 0.025, CART_IRON);
      canopy.bar([side * 0.95, 1.95, -1.7], [side * 1.6, 2.44, -1.7], 0.025, CART_IRON);
    }
    canopy.tube(0.11, 0.14, 1.2, '#756a86', { x: 0.62, y: 3.5, z: -1.4, sides: 12, smooth: true });
    for (const y of [3.3, 3.75]) canopy.torus(0.125, 0.025, CART_STEEL, { x: 0.62, y, z: -1.4, rx: Math.PI / 2, sides: 12 });
    canopy.tube(0.04, 0.24, 0.16, TIMBER_DARK, { x: 0.62, y: 4.2, z: -1.4, sides: 12 });
    canopy.box(0.62, 0.36, 0.5, '#b9773f', { x: -0.5, y: 3.28, z: -0.1, ry: 0.2 });
    for (const y of [3.18, 3.36]) canopy.box(0.66, 0.07, 0.54, '#8a5236', { x: -0.5, y, z: -0.1, ry: 0.2 });
    const greens = [[-0.68, '#7fc25e'], [-0.5, '#ff8547'], [-0.34, '#ffd05a'], [-0.56, '#5da84e']];
    greens.forEach(([x, color], index) => canopy.bead(0.16, 0.15, 0.16, color, { x, y: 3.5 + (index === 3 ? 0.1 : 0), z: -0.1 + Math.sin(index * 2.2) * 0.13 }));
    canopy.box(0.14, 0.05, 1.7, CART_STEEL, { x: -0.86, y: 3.12, z: -0.85 });
    return canopy;
  }

  /** Everything that makes supper: soup pot, steamer, bowls, sauces and hanging ladles. */
  buildStove() {
    const stove = new MeshBuilder();
    stove.tube(0.34, 0.25, 0.26, CART_IRON, { x: -0.42, y: 1.86, z: -0.45, sides: 16, smooth: true });
    stove.torus(0.34, 0.03, CART_STEEL, { x: -0.42, y: 1.99, z: -0.45, rx: Math.PI / 2, sides: 18 });
    stove.tube(0.31, 0.31, 0.03, '#ffb35c', { x: -0.42, y: 1.97, z: -0.45, sides: 16, glow: 0.1 });
    for (const side of [-1, 1]) stove.torus(0.07, 0.022, CART_STEEL, { x: -0.42 + side * 0.39, y: 1.92, z: -0.45, rx: Math.PI / 2, sides: 8 });
    for (let tier = 0; tier < 2; tier += 1) {
      stove.tube(0.36, 0.36, 0.14, tier ? '#e3b56b' : '#cf9a55', { x: 0.42, y: 1.79 + tier * 0.16, z: -0.95, sides: 18, smooth: true });
      stove.torus(0.36, 0.022, '#9a6a3a', { x: 0.42, y: 1.86 + tier * 0.16, z: -0.95, rx: Math.PI / 2, sides: 18 });
    }
    for (let dumpling = 0; dumpling < 6; dumpling += 1) {
      const ring = dumpling === 5 ? 0 : 0.21;
      stove.bead(0.1, 0.08, 0.1, '#fff4e2', { x: 0.42 + Math.cos(dumpling * 1.26) * ring, y: 2.05, z: -0.95 + Math.sin(dumpling * 1.26) * ring });
    }
    for (let bowl = 0; bowl < 3; bowl += 1) stove.tube(0.17, 0.09, 0.09, bowl % 2 ? CART_CREAM : '#8fd0e8', { x: -0.42, y: 1.77 + bowl * 0.055, z: -1.35, sides: 14, smooth: true });
    for (const [x, z, color] of [[0.05, -0.15, '#d9402f'], [0.2, -0.12, '#7a4a2a'], [0.35, -0.17, '#f0b43c']]) {
      stove.tube(0.05, 0.06, 0.2, color, { x, y: 1.82, z, sides: 9 });
      stove.tube(0.02, 0.04, 0.09, CART_CREAM, { x, y: 1.96, z, sides: 8 });
    }
    stove.bar([-0.9, 2.62, -0.2], [-0.9, 2.62, -1.6], 0.02, CART_STEEL);
    for (const [z, size] of [[-0.55, 0.1], [-0.85, 0.12], [-1.15, 0.09]]) {
      stove.bar([-0.88, 2.6, z], [-0.86, 2.24, z], 0.016, CART_STEEL);
      stove.bead(size, size * 0.6, size, CART_STEEL, { x: -0.85, y: 2.2, z });
    }
    return stove;
  }

  buildFront() {
    const front = new MeshBuilder();
    front.box(1, 0.1, 1.2, '#8a4a3c', { y: 0.68, z: 0.75 });
    for (let tread = 0; tread < 4; tread += 1) front.box(0.86, 0.03, 0.07, CART_CREAM, { y: 0.74, z: 0.82 + tread * 0.12 });
    front.box(0.7, 0.42, 0.66, CART_TEAL, { y: 0.92, z: 0.42, shade: 0.25 });
    front.tube(0.35, 0.35, 0.12, CART_TEAL, { y: 1.1, z: 0.42, sides: 14 });
    front.ball(0.41, 0.13, 0.39, '#8b4c3b', { y: 1.17, z: 0.42 });
    front.torus(0.37, 0.035, CART_CREAM, { y: 1.13, z: 0.42, rx: Math.PI / 2, sides: 18 });
    for (const [x, width, bend] of [[-0.36, 0.3, 0.45], [0, 0.46, 0], [0.36, 0.3, -0.45]]) {
      front.box(width, 0.78, 0.08, CART_RED, { x, y: 1.05, z: 1.3 - Math.abs(x) * 0.22, rx: -0.2, ry: -bend });
      front.box(width, 0.08, 0.1, CART_CREAM, { x, y: 1.43, z: 1.22 - Math.abs(x) * 0.22, rx: -0.2, ry: -bend });
      front.box(width, 0.1, 0.1, CART_CREAM, { x, y: 0.72, z: 1.37 - Math.abs(x) * 0.22, rx: -0.2, ry: -bend });
    }
    front.bead(0.1, 0.09, 0.04, '#ffd166', { y: 1.05, z: 1.37 });
    for (const toe of [-0.09, 0, 0.09]) front.bead(0.035, 0.045, 0.03, '#ffd166', { x: toe, y: 1.17 + (toe ? 0 : 0.025), z: 1.34 });
    return front;
  }

  buildFork() {
    const fork = new MeshBuilder();
    for (const side of [-1, 1]) {
      fork.bar([side * 0.17, 0.25, 0], [side * 0.17, -0.5, 0.17], 0.05, CART_STEEL);
      fork.bar([side * 0.17, 0.02, 0.055], [side * 0.17, -0.3, 0.125], 0.075, CART_IRON);
      fork.bar([0, 0.6, -0.22], [side * 0.52, 0.64, -0.34], 0.035, CART_IRON);
      fork.bar([side * 0.4, 0.63, -0.31], [side * 0.6, 0.65, -0.36], 0.055, INK);
      fork.bar([side * 0.36, 0.64, -0.3], [side * 0.46, 0.92, -0.24], 0.018, CART_STEEL);
      fork.ball(0.12, 0.085, 0.03, CART_STEEL, { x: side * 0.48, y: 0.97, z: -0.23 });
    }
    return fork
      .bar([0, 0.62, -0.24], [0, 0.2, 0], 0.06, CART_IRON)
      .torus(0.5, 0.09, CART_TEAL, { y: -0.52, z: 0.15, ry: Math.PI / 2, arc: Math.PI, sides: 16, sz: 1.4 })
      .tube(0.21, 0.14, 0.2, CART_STEEL, { y: 0.34, z: 0.16, rx: Math.PI / 2, sides: 16, smooth: true })
      .torus(0.2, 0.03, '#ffd166', { y: 0.34, z: 0.27, sides: 18 })
      .ball(0.18, 0.18, 0.06, '#fff0b8', { y: 0.34, z: 0.26, glow: 0.05 })
      .bead(0.07, 0.06, 0.07, '#ffd166', { x: 0.2, y: 0.7, z: -0.2 });
  }

  addWheel(x, z, radius) {
    const wheel = new MeshBuilder().torus(radius - 0.1, 0.1, '#352b45', { ry: Math.PI / 2, sides: 24, sz: 1.25 });
    wheel.torus(radius - 0.17, 0.025, CART_STEEL, { ry: Math.PI / 2, sides: 20 });
    for (let lug = 0; lug < 14; lug += 1) wheel.box(0.2, 0.05, 0.06, '#241c33', { y: Math.cos((lug / 14) * TAU) * (radius - 0.015), z: Math.sin((lug / 14) * TAU) * (radius - 0.015), rx: (lug / 14) * TAU });
    wheel.tube(0.1, 0.1, 0.24, '#ffd166', { rz: Math.PI / 2, sides: 12 });
    for (let spoke = 0; spoke < 8; spoke += 1) {
      const angle = (spoke / 8) * TAU;
      wheel.bar([spoke % 2 ? 0.06 : -0.06, 0, 0], [0, Math.cos(angle) * (radius - 0.16), Math.sin(angle) * (radius - 0.16)], 0.02, CART_CREAM);
    }
    const pivot = new THREE.Group();
    pivot.position.set(x, radius, z);
    pivot.add(wheel.toMesh(this.material));
    this.root.add(pivot);
    return { pivot, spin: pivot.children[0], radius, x, z, travel: 0 };
  }

  addLantern(x, y, z) {
    const lantern = new MeshBuilder()
      .bar([0, 0.02, 0], [0, -0.16, 0], 0.015, TIMBER_DARK)
      .ball(0.16, 0.19, 0.16, '#ff7628', { y: -0.34, glow: 0.05 })
      .tube(0.08, 0.09, 0.05, TIMBER_DARK, { y: -0.15, sides: 8 })
      .tube(0.09, 0.08, 0.05, TIMBER_DARK, { y: -0.53, sides: 8 })
      .bar([0, -0.54, 0], [0, -0.72, 0], 0.022, '#d9402f');
    for (const height of [-0.26, -0.42]) lantern.torus(0.148, 0.008, '#b8481c', { y: height, rx: Math.PI / 2, sides: 14 });
    const mesh = lantern.toMesh(this.material);
    mesh.position.set(x, y, z);
    this.chassis.add(mesh);
    return mesh;
  }

  addSigns() {
    const face = { width: 1.25, height: 0.62, background: '#fff0cf', ink: '#c23b2b', glow: 0.55 };
    for (const side of [-1, 1]) {
      const board = createSign('汪汪', face);
      board.position.set(side * 1.02, 3.26, -0.85);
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

  /** Lanterns hang like pendulums: they overshoot when the cart leans, brakes or bumps. */
  present(time, dt, { steer, rolled, swing }) {
    const night = ISLAND_UNIFORMS.uNight.value;
    this.fork.rotation.y = steer * 0.55;
    this.wheels[0].pivot.rotation.y = steer * 0.55;
    for (const wheel of this.wheels) {
      wheel.pivot.position.y = wheel.radius + wheel.travel;
      wheel.spin.rotation.x = rolled / wheel.radius;
    }
    this.swing.x.step(swing.x, dt).limit(-0.9, 0.9);
    this.swing.z.step(swing.z, dt).limit(-0.9, 0.9);
    this.swingers.forEach((lantern, index) => {
      lantern.rotation.z = this.swing.x.value + Math.sin(time * 2.1 + index) * 0.05;
      lantern.rotation.x = this.swing.z.value + Math.cos(time * 1.8 + index) * 0.04;
    });
    this.headlight.intensity = 52 * night;
    this.glow.intensity = 2 + 6 * night;
  }
}
