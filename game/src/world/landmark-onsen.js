// Yuzu Springs (温泉镇): a lantern street, a towering bathhouse and pools that steam all night.

const SPRING_POOLS = [
  { x: -183, z: 101, radius: 5.2 },
  { x: -172, z: 114, radius: 4.4 },
  { x: -139, z: 113, radius: 4 },
];

class OnsenLandmark {
  constructor(kit, waterMaterial) {
    this.kit = kit;
    this.steamVents = [];
    this.buildBathhouse(-159, 101);
    this.buildStreet();
    this.buildGate(-119, 84, -Math.PI / 2 + 0.05);
    this.buildGate(-194, 67.5, Math.PI / 2 - 0.42);
    SPRING_POOLS.forEach((pool) => this.buildPool(pool, waterMaterial));
    kit.finish();
  }

  /** Four shrinking storeys, a bell loft and two steaming stacks: the town's silhouette. */
  buildBathhouse(x, z) {
    const { kit } = this;
    const y = kit.groundAt(x, z);
    kit.house({ x, z, yaw: Math.PI, width: 16, depth: 11, floors: 3, roof: '#2c7f8c', curtain: '#e0503e', wall: '#ffe2bd' });
    kit.builder.at(x, y + 11.6, z);
    kit.builder.box(7.4, 3.6, 5.4, '#ffe2bd', { y: 2 });
    for (const side of [-1, 1]) {
      kit.builder.box(6, 1.7, 0.14, WINDOW_GLOW, { y: 2.2, z: side * 2.72, glow: 0.3 });
      kit.builder.box(0.14, 1.7, 3.8, WINDOW_GLOW, { x: side * 3.72, y: 2.2, glow: 0.3 });
      for (let bar = -3; bar <= 3; bar += 1) kit.builder.box(0.14, 1.8, 0.22, TIMBER_DARK, { x: bar, y: 2.2, z: side * 2.74 });
      kit.builder.box(7.8, 0.24, 0.24, '#d9503f', { y: 0.75, z: side * 3.1 });
    }
    kit.builder.roof(10.4, 8.2, 3.6, '#d9503f', { y: 3.8, ridge: 0.42, flick: 0.9 });
    kit.builder.ball(0.5, 0.7, 0.5, '#ffd166', { y: 8 });
    for (const side of [-1, 1]) {
      kit.builder.at(x + side * 10.6, y, z + 3);
      kit.builder.tube(0.75, 1.15, 16, '#8b5f63', { y: 8, sides: 10 });
      for (const height of [5, 10, 15.4]) kit.builder.tube(1.12, 1.12, 0.45, '#e9c9a4', { y: height, sides: 10 });
      kit.chimneys.push({ x: x + side * 10.6, y: y + 16.4, z: z + 3, size: 2 });
      kit.collision.addPost(x + side * 10.6, z + 3, 1.2, y + 16);
    }
    kit.addSign('温泉', x, y + 5.9, z - 6.9, Math.PI, { width: 4.4, height: 2.1, background: '#c8402f', ink: '#fff0cf', glow: 0.75 });
    for (let index = -3; index <= 3; index += 1) if (index !== 0) kit.lanterns.hang(x + index * 2.2, y + 3.05, z - 6.7, { size: 0.95, tint: index % 2 ? '#ff9d86' : '#ffffff', reach: 9 });
    for (let index = -2; index <= 2; index += 1) kit.lanterns.hang(x + index * 2.6, y + 7.1, z - 6.2, { size: 0.8, reach: 9 });
  }

  buildStreet() {
    const { kit } = this;
    kit.house({ x: -182, z: 60, yaw: 0.42, width: 8, depth: 7, floors: 2, roof: '#d9503f', curtain: '#2f6f8f' });
    kit.house({ x: -168, z: 67, yaw: 0.12, width: 8, depth: 6.6, roof: '#46619e', curtain: '#e8743b', chimney: true });
    kit.house({ x: -138, z: 70, yaw: 0, width: 9, depth: 7, floors: 2, roof: '#d9503f', curtain: '#7a4a9a' });
    kit.house({ x: -126, z: 71, yaw: -0.06, width: 7, depth: 6.4, roof: '#2c7f8c', chimney: true });
    kit.house({ x: -134, z: 97, yaw: Math.PI, width: 8.4, depth: 6.8, floors: 2, roof: '#46619e', curtain: '#d9503f' });
    kit.house({ x: -191, z: 86, yaw: Math.PI - 0.4, width: 7.4, depth: 6.4, roof: '#e08a3c', curtain: '#2f6f8f', chimney: true });
    kit.addSign('面', -138, 14, 74.4, 0, { width: 1.8, height: 1.8, background: '#fff0cf', ink: '#c8402f', glow: 0.7 });
    kit.addSign('茶', -134, 14, 93, Math.PI, { width: 1.8, height: 1.8, background: '#2f6f5f', ink: '#fff0cf', glow: 0.7 });
    kit.addSign('旅馆', -178.4, 14, 64.2, 0.42, { width: 2.8, height: 1.5, background: '#c8402f', ink: '#fff0cf', glow: 0.7 });
    const tints = ['#ffffff', '#ff9d86', '#ffe08a'];
    for (let x = -196; x <= -124; x += 9) {
      const middle = x < -160 ? 82 + (x + 160) * 0.42 : 82.5;
      for (const side of [-1, 1]) {
        const z = middle + side * 6.6;
        const y = kit.groundAt(x, z);
        kit.builder.at(x, y, z);
        kit.builder.tube(0.1, 0.16, 6.4, '#c8402f', { y: 3.2, sides: 7 });
        kit.builder.ball(0.2, 0.2, 0.2, '#ffd166', { y: 6.5 });
        kit.collision.addPost(x, z, 0.2, y + 6, { seeThrough: true });
      }
      const y = kit.groundAt(x, middle) + 6.5;
      kit.lanterns.hangString([x, y, middle - 6.6], [x, y, middle + 6.6], 7, { tints, sag: 1.1, reach: 7.5 });
      if (x < -124) kit.lanterns.hangString([x, y, middle + 6.6], [x + 9, y, middle - 6.6], 7, { tints: ['#ffd9a0', '#ffffff'], sag: 1.3, size: 0.5, reach: 5 });
    }
    kit.props.addPile(-148, 75.5, 0.4);
    kit.props.addPile(-126, 92.5, -0.5);
  }

  buildGate(x, z, yaw) {
    const { kit } = this;
    const y = kit.groundAt(x, z);
    kit.builder.at(x, y, z, yaw);
    for (const side of [-1, 1]) {
      kit.builder.tube(0.34, 0.42, 7.6, '#d9503f', { x: side * 5, y: 3.6, sides: 9 });
      kit.builder.tube(0.62, 0.7, 0.9, TIMBER_DARK, { x: side * 5, y: 0.3, sides: 9 });
      const [postX, postZ] = kit.place(x, z, yaw, side * 5, 0);
      kit.collision.addPost(postX, postZ, 0.5, y + 7);
      const [lanternX, lanternZ] = kit.place(x, z, yaw, side * 3.4, 0.3);
      kit.lanterns.hang(lanternX, y + 5.4, lanternZ, { size: 1.5, tint: '#ff9d86', reach: 11 });
    }
    kit.builder.roof(13.4, 2.6, 1.5, '#2c7f8c', { y: 7.5, ridge: 0.8, flick: 0.6 });
    kit.builder.box(10.4, 0.5, 0.5, '#d9503f', { y: 6.5 });
    for (const facing of [0, Math.PI]) {
      const [signX, signZ] = kit.place(x, z, yaw, 0, facing ? -0.42 : 0.42);
      kit.addSign('温泉镇', signX, y + 6.4, signZ, yaw + facing, { width: 4, height: 1.5, background: '#fff0cf', ink: '#c8402f', glow: 0.6 });
    }
  }

  buildPool({ x, z, radius }, waterMaterial) {
    const { kit } = this;
    const y = kit.groundAt(x, z);
    const stones = Math.round(radius * 4.4);
    kit.builder.at(x, y, z);
    for (let index = 0; index < stones; index += 1) {
      const angle = (index / stones) * TAU;
      const size = 0.62 + 0.32 * Math.abs(Math.sin(index * 5.3));
      kit.builder.pebble(size, size * 0.72, size, index % 2 ? '#8f86a6' : '#a79dbb', { x: Math.cos(angle) * radius, y: 0.24, z: Math.sin(angle) * radius, ry: index });
    }
    const surface = new THREE.Mesh(new THREE.CircleGeometry(radius, 30).rotateX(-Math.PI / 2), waterMaterial);
    surface.position.set(x, y + 0.42, z);
    kit.scene.add(surface);
    for (let vent = 0; vent < 3; vent += 1) this.steamVents.push({ x: x + Math.cos(vent * 2.1) * radius * 0.45, y: y + 0.5, z: z + Math.sin(vent * 2.1) * radius * 0.45, size: 1.5 });
    for (const side of [0.6, 2.7, 4.6]) kit.lanterns.hang(x + Math.cos(side) * (radius + 1), y + 0.85, z + Math.sin(side) * (radius + 1), { size: 0.8, reach: 8 });
    kit.collision.addPost(x, z, radius - 0.3, y + 0.9, { seeThrough: true });
  }

  update() {}
}
