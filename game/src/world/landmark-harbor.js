// Lantern Harbor (渔港): piers, bobbing boats and a market hall crowned by a giant wooden fish.

const HARBOR_DECK = 2.35;

class HarborLandmark {
  constructor(kit) {
    this.kit = kit;
    this.boats = [];
    this.buildPier(-22, 220, 264, 2.6);
    this.buildPier(-46, 220, 246, 1.7);
    this.buildPier(6, 222, 250, 1.7);
    this.buildMarketHall(-22, 180.5);
    this.buildHouses();
    this.buildDryingRacks();
    this.buildBoat(-31, 250, 0.1, '#e2574c', 1.1);
    this.buildBoat(-13, 238, 3.0, '#2f8f9d', 1);
    this.buildBoat(-55, 236, 0.35, '#f0a63c', 0.9);
    this.buildBoat(15, 240, -0.2, '#5a6fd0', 1);
    this.buildBoat(-70, 300, 1.9, '#e2574c', 1.1);
    this.buildBoat(48, 318, 1.2, '#f0a63c', 1.2);
    this.buildBoat(-150, 268, 2.4, '#5a6fd0', 1.1);
    kit.props.addPile(-34, 218, 0.3);
    kit.props.addPile(-9, 217, -0.6);
    kit.props.addPile(-58, 214, 1.2);
    kit.addSign('渔港夜市', -22, 9.2, 187.5, 0, { width: 6.4, height: 1.7, background: '#fff0cf', ink: '#b63f32', glow: 0.7 });
    kit.finish();
  }

  buildPier(x, fromZ, toZ, halfWidth) {
    const { kit } = this;
    const { builder } = kit;
    const length = toZ - fromZ;
    builder.at(x, HARBOR_DECK, (fromZ + toZ) / 2);
    const planks = Math.round(length / 0.8);
    for (let index = 0; index < planks; index += 1) {
      builder.box(halfWidth * 2, 0.16, 0.7, index % 3 ? '#a86f4a' : '#bd8255', { y: -0.08, z: (index + 0.5) * 0.8 - length / 2, ry: ((index * 7) % 5) * 0.006 });
    }
    for (let z = -length / 2 + 2; z <= length / 2; z += 5.5) {
      for (const side of [-1, 1]) {
        builder.tube(0.2, 0.24, 7, TIMBER, { x: side * halfWidth, y: -2.6, z, sides: 7 });
        builder.tube(0.26, 0.26, 0.16, '#f0d8a8', { x: side * halfWidth, y: 0.92, z, sides: 7 });
      }
      if (Math.round(z * 2) % 2 === 0 || halfWidth > 2) kit.lanterns.hang(x + halfWidth, HARBOR_DECK + 1.55, (fromZ + toZ) / 2 + z, { size: 0.7, reach: 7 });
    }
    kit.collision.addPlatform(x, (fromZ + toZ) / 2, halfWidth, length / 2, 0, HARBOR_DECK);
    kit.collision.terrain.roads.addFootway({ x, z: fromZ - 3 }, { x, z: toZ - 1 });
  }

  /** The landmark itself: a two-tier hall with a nine-metre fish balanced above the roof. */
  buildMarketHall(x, z) {
    const { kit } = this;
    const y = kit.groundAt(x, z);
    kit.house({ x, z, yaw: 0, width: 13, depth: 9, floors: 2, roof: '#d4503c', curtain: '#e8743b' });
    kit.builder.at(x, y + 11.5, z);
    kit.builder.tube(0.3, 0.42, 7, TIMBER, { y: 0.8, sides: 8 });
    kit.builder.box(5, 0.35, 0.35, TIMBER, { y: 1.6 });
    kit.builder.at(x, y + 16.6, z, 0.18);
    kit.builder.ball(5.2, 2.15, 1.25, '#ff7a4d');
    kit.builder.ball(4.3, 1.45, 1.36, '#ffd9a6', { y: -0.72, x: 0.3 });
    for (const side of [-1, 1]) {
      kit.builder.ball(0.62, 0.62, 0.2, '#fff6e0', { x: 3.45, y: 0.45, z: side * 0.95, glow: 0.2 });
      kit.builder.ball(0.3, 0.32, 0.12, '#3a2340', { x: 3.6, y: 0.45, z: side * 1.12 });
      kit.builder.box(1.6, 0.14, 1.2, '#e8553a', { x: 0.7, y: -0.7, z: side * 1.6, rx: side * 0.5, rz: 0.4 });
    }
    kit.builder.tube(0.15, 2.1, 2.9, '#e8553a', { x: -5.7, sides: 4, rz: -Math.PI / 2, sz: 0.24 });
    kit.builder.tube(0.05, 1.5, 2.4, '#e8553a', { x: -0.6, y: 2.3, sides: 4, sz: 0.16, rz: 0.5 });
    for (let stripe = 0; stripe < 4; stripe += 1) kit.builder.torus(1.95 - stripe * 0.16, 0.11, '#fff0cf', { x: 1.4 - stripe * 1.25, ry: Math.PI / 2, sx: 0.62, sides: 24 });
    for (const [offset, height] of [[-6, 10.2], [-3, 9.7], [3, 9.7], [6, 10.2]]) kit.lanterns.hang(x + offset, y + height - 1.7, z + 5.6, { size: 1.15, tint: '#ff9d7a', reach: 10 });
  }

  buildHouses() {
    const { kit } = this;
    kit.house({ x: -44, z: 181, yaw: 0.12, width: 8, depth: 7, roof: '#2f8f9d', curtain: '#d9583f', chimney: true });
    kit.house({ x: 2, z: 187, yaw: -0.12, width: 8.5, depth: 7, floors: 2, roof: '#46619e', curtain: '#f0a63c' });
    kit.house({ x: 18, z: 192, yaw: -0.15, width: 7, depth: 6.4, roof: '#d9583f', chimney: true });
    kit.house({ x: 22, z: 217, yaw: Math.PI - 0.1, width: 7.5, depth: 6.6, roof: '#2f8f9d', curtain: '#d9583f' });
    kit.house({ x: -66, z: 205, yaw: Math.PI - 0.35, width: 7.5, depth: 6.6, roof: '#e08a3c', chimney: true });
    kit.house({ x: -84, z: 168, yaw: -0.35, width: 7.4, depth: 6.4, roof: '#46619e', curtain: '#e8743b' });
    kit.addSign('海鲜', 2, 6.6, 191.6, -0.12, { width: 2.8, height: 1.4, background: '#2c5b86', ink: '#fff0cf' });
    kit.addSign('码头', -22, 4.2, 221.4, Math.PI, { width: 2.4, height: 1.2 });
    kit.builder.at(-22, HARBOR_DECK, 221);
    for (const side of [-1, 1]) kit.builder.tube(0.18, 0.22, 4.6, '#d9583f', { x: side * 2.6, y: 2.2, sides: 8 });
    kit.builder.box(6.6, 0.34, 0.5, '#d9583f', { y: 4.4 });
    kit.builder.box(7.4, 0.26, 0.7, TIMBER_DARK, { y: 4.75 });
  }

  /** Fish and lantern strings above the square. */
  buildDryingRacks() {
    const { kit } = this;
    const tints = ['#ffffff', '#ffb09a', '#ffe08a'];
    const masts = [[-60, 212], [-40, 214], [-4, 214], [16, 211], [-40, 190], [-3, 193]];
    for (const [x, z] of masts) {
      const y = kit.groundAt(x, z);
      kit.builder.at(x, y, z);
      kit.builder.tube(0.12, 0.2, 7.4, TIMBER, { y: 3.7, sides: 7 });
      kit.builder.pebble(0.24, 0.24, 0.24, '#ffd166', { y: 7.5 });
      kit.collision.addPost(x, z, 0.22, y + 7, { seeThrough: true });
    }
    const line = (a, b, count) => kit.lanterns.hangString([masts[a][0], 9.6, masts[a][1]], [masts[b][0], 9.6, masts[b][1]], count, { tints, sag: 1.5 });
    line(0, 1, 5);
    line(1, 2, 9);
    line(2, 3, 5);
    line(4, 1, 6);
    line(5, 2, 5);
    line(4, 5, 9);
    for (let index = 0; index < 7; index += 1) {
      kit.builder.at(-50 + index * 1.1, 2.6, 217);
      kit.builder.ball(0.34, 0.13, 0.08, index % 2 ? '#9fc6d8' : '#ffb39c', { y: 1.55, rz: Math.PI / 2 });
    }
    kit.builder.at(0, 0, 0);
    kit.builder.bar([-51, 4.75, 217], [-42.5, 4.75, 217], 0.05, TIMBER_DARK);
    for (const x of [-51, -42.5]) kit.builder.bar([x, 2.4, 217], [x, 4.9, 217], 0.09, TIMBER);
  }

  buildBoat(x, z, yaw, color, scale) {
    const hull = new MeshBuilder();
    const rows = 7;
    for (let row = 0; row < rows; row += 1) {
      const t = row / (rows - 1);
      const width = 2.5 * Math.sin(Math.PI * (0.16 + t * 0.76));
      hull.box(width, 1.15 + Math.pow(Math.abs(t - 0.45), 2) * 2.4, 1.12, color, { y: 0.35 + Math.pow(Math.abs(t - 0.45), 2) * 1.6, z: (t - 0.5) * 6.4 });
      hull.box(width + 0.16, 0.16, 1.14, '#ffe9c4', { y: 0.95 + Math.pow(Math.abs(t - 0.45), 2) * 2.8, z: (t - 0.5) * 6.4 });
    }
    hull.box(1.7, 1.5, 1.9, '#fff0d2', { y: 1.75, z: -1.2 });
    hull.box(1.74, 0.6, 1.3, WINDOW_GLOW, { y: 1.95, z: -1.1, glow: 0.2 });
    hull.box(2.1, 0.2, 2.4, '#3b4f8a', { y: 2.6, z: -1.2 });
    hull.tube(0.08, 0.12, 4.6, TIMBER, { y: 3, z: 0.6, sides: 6 });
    hull.bar([0, 4.9, 0.6], [0, 1.6, 3.3], 0.03, TIMBER_DARK);
    hull.ball(0.36, 0.4, 0.36, '#ffb14d', { y: 4.7, z: 0.95, glow: 0.15 });
    hull.ball(0.3, 0.34, 0.3, '#ffb14d', { y: 3, z: 2.4, glow: 0.25 });
    const mesh = hull.toMesh(this.kit.material);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = yaw;
    mesh.scale.setScalar(scale);
    this.kit.scene.add(mesh);
    this.boats.push({ mesh, phase: x * 0.7 });
  }

  update(time) {
    for (const { mesh, phase } of this.boats) {
      mesh.position.y = Math.sin(time * 0.9 + phase) * 0.16 - 0.1;
      mesh.rotation.z = Math.sin(time * 0.7 + phase) * 0.05;
      mesh.rotation.x = Math.sin(time * 0.55 + phase * 2) * 0.035;
    }
  }
}
