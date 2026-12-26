// Whisper Bamboo (竹林): a swaying grove, a stone guardian dog and a paper moon above the canopy.

class BambooLandmark {
  constructor(kit) {
    this.kit = kit;
    this.center = landmarkById('bamboo');
    this.buildMoonTower(184, -78);
    this.buildGuardian(142, -72);
    this.buildMoonGate(169, -50, 0.35);
    this.buildMoonGate(173, -112, -0.5);
    this.buildGrove();
    this.buildPathLights();
    kit.house({ x: 152, z: -96, yaw: 1.2, width: 7, depth: 6, roof: '#3f8f6a', curtain: '#e8743b', chimney: true });
    kit.finish();
  }

  /** A watchtower of lashed poles carrying a paper moon that can be seen from the harbour. */
  buildMoonTower(x, z) {
    const { kit } = this;
    const y = kit.groundAt(x, z);
    const { builder } = kit;
    const height = 23;
    builder.at(x, y, z, 0.4);
    for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) builder.bar([px * 2.6, -0.5, pz * 2.6], [px * 1.3, height, pz * 1.3], 0.2, '#7fae5a');
    for (let level = 1; level < 6; level += 1) {
      const reach = 2.6 - level * 0.22;
      for (const [ax, az, bx, bz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
        builder.bar([ax * reach, level * 3.9, az * reach], [bx * reach, level * 3.9, bz * reach], 0.13, '#94c069');
        builder.bar([ax * reach, level * 3.9, az * reach], [bx * (reach + 0.2), level * 3.9 - 3.4, bz * (reach + 0.2)], 0.08, '#6f9c50');
      }
    }
    builder.box(4, 0.3, 4, TIMBER, { y: height - 3.2 });
    builder.roof(5.4, 5.4, 2, '#2f8f74', { y: height, ridge: 0.1, flick: 0.6 });
    builder.torus(3.7, 0.24, TIMBER_DARK, { y: height + 6, sides: 40 });
    builder.bar([0, height + 1.6, 0], [0, height + 2.5, 0], 0.22, TIMBER_DARK);
    builder.ball(3.5, 3.5, 0.7, '#ffdf9a', { y: height + 6, glow: 0.12 });
    builder.ball(0.8, 0.8, 0.74, '#f2bd72', { x: 1.1, y: height + 7, glow: 0.12 });
    builder.ball(0.5, 0.5, 0.74, '#f2bd72', { x: -1.3, y: height + 5, glow: 0.12 });
    kit.lanterns.hang(x, y + 5, z, { size: 1.6, reach: 26, power: 0.9 });
    kit.collision.addPost(x, z, 3, y + height);
  }

  /** A seated stone dog with a red scarf, watching the path. */
  buildGuardian(x, z) {
    const { kit } = this;
    const y = kit.groundAt(x, z);
    const { builder } = kit;
    builder.at(x, y, z, Math.PI / 2, 1.35);
    builder.box(4.6, 1.2, 4.8, '#857a98', { y: 0.4 });
    builder.box(3.9, 0.5, 4.1, '#a498b4', { y: 1.2 });
    builder.ball(1.45, 1.75, 1.5, '#b9adc6', { y: 2.9, z: -0.35 });
    builder.ball(1.05, 1.3, 0.95, '#c9bed4', { y: 3.6, z: 0.35 });
    builder.ball(1.3, 1.15, 1.15, '#c9bed4', { y: 5.3, z: 0.55 });
    builder.ball(0.62, 0.48, 0.6, '#d8cfe0', { y: 5, z: 1.55 });
    builder.ball(0.2, 0.15, 0.14, '#5b4a68', { y: 5.25, z: 2.1 });
    for (const side of [-1, 1]) {
      builder.tube(0.05, 0.48, 1.1, '#b9adc6', { x: side * 0.8, y: 6.5, z: 0.45, sides: 6, rz: -side * 0.2 });
      builder.ball(0.42, 1.2, 0.48, '#c9bed4', { x: side * 0.62, y: 2.5, z: 1 });
      builder.ball(0.48, 0.28, 0.6, '#d8cfe0', { x: side * 0.64, y: 1.6, z: 1.3 });
      builder.box(0.42, 0.09, 0.1, '#5b4a68', { x: side * 0.5, y: 5.55, z: 1.6, rz: side * 0.15 });
    }
    builder.torus(1.02, 0.3, '#e8503f', { y: 4.45, z: 0.42, rx: Math.PI / 2 + 0.2 });
    builder.box(0.75, 1.3, 0.14, '#e8503f', { x: 0.35, y: 3.7, z: 1.4, rz: 0.16 });
    for (const side of [-1, 1]) kit.lanterns.hang(x + 4.4, y + 1.6, z + side * 2.6, { size: 1, reach: 10 });
    kit.collision.addBlock(x, z, 3.2, 3.2, 0, y + 8);
  }

  buildMoonGate(x, z, yaw) {
    const { kit } = this;
    const y = kit.groundAt(x, z);
    kit.builder.at(x, y + 3.1, z, yaw);
    kit.builder.torus(3.9, 0.42, '#f5e6cf', { sides: 36 });
    kit.builder.torus(4.45, 0.22, '#3f8f6a', { sides: 36 });
    for (const side of [-1, 1]) {
      kit.builder.box(1.2, 2.6, 1.2, STONE, { x: side * 4.3, y: -2.1 });
      const [lanternX, lanternZ] = kit.place(x, z, yaw, side * 4.3, 0);
      kit.lanterns.hang(lanternX, y + 3, lanternZ, { size: 1.05, reach: 10 });
      kit.collision.addPost(lanternX, lanternZ, 0.8, y + 3);
    }
  }

  buildGrove() {
    const culm = new MeshBuilder();
    const height = 14;
    for (let joint = 0; joint < 7; joint += 1) {
      culm.tube(0.13, 0.15, 1.9, joint % 2 ? '#6fbf5b' : '#83cc62', { y: 1 + joint * 2, sides: 6, open: true });
      culm.tube(0.13, 0.21, 0.14, '#d6e89a', { y: joint * 2 + 0.03, sides: 6, open: true });
    }
    for (let spray = 0; spray < 14; spray += 1) {
      const angle = spray * 2.4;
      const reach = 0.75 + (spray % 3) * 0.4;
      culm.leaf(1.15, 0.15, 0.42, ['#4fbf7a', '#7ed36a', '#3aa877'][spray % 3], { x: Math.cos(angle) * reach, z: Math.sin(angle) * reach, y: height - 6.8 + spray * 0.58, ry: -angle, rz: -0.3 - (spray % 4) * 0.12 });
    }
    const random = createRandom(311);
    const spots = [];
    for (let attempt = 0; attempt < 2600 && spots.length < 620; attempt += 1) {
      const angle = random.range(0, TAU);
      const distance = Math.sqrt(random.next()) * 47;
      const x = this.center.x + Math.cos(angle) * distance;
      const z = this.center.z + Math.sin(angle) * distance;
      const { terrain } = this.kit.collision;
      if (terrain.pathDistance(x, z) < 1.7 || terrain.slopeAt(x, z) > 0.8 || random.next() < smoothstep(30, 47, distance) * 0.8) continue;
      if (Math.hypot(x - 144, z + 72) < 7.5 || Math.hypot(x - 184, z + 78) < 5 || Math.hypot(x - 152, z + 96) < 7 || Math.hypot(x - 164, z + 66) < 5) continue;
      if (spots.some((spot) => Math.hypot(spot[0] - x, spot[1] - z) < 1.15)) continue;
      spots.push([x, z, random.range(0.78, 1.28)]);
      this.kit.collision.addPost(x, z, 0.2, 40, { seeThrough: true, yields: true });
    }
    const mesh = new THREE.InstancedMesh(culm.toGeometry(), createToonMaterial({ sway: 0.055, parts: 0.42 }), spots.length);
    const matrix = new THREE.Matrix4();
    const scale = new THREE.Vector3();
    spots.forEach(([x, z, size], index) => {
      mesh.setMatrixAt(index, matrix.makeRotationY(index * 1.7).scale(scale.set(1.15, size, 1.15)).setPosition(x, this.kit.groundAt(x, z) - 0.1, z));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    this.kit.scene.add(mesh);
  }

  buildPathLights() {
    const { terrain } = this.kit.collision;
    const way = terrain.roads.lines.find((line) => line.road.id === 'Bamboo Way');
    way.nodes.forEach((node, index) => {
      if (index % 3 !== 1 || index === way.nodes.length - 1) return;
      const next = way.nodes[index + 1];
      const length = Math.hypot(next.x - node.x, next.z - node.z);
      const side = index % 2 ? 1 : -1;
      const x = node.x - ((next.z - node.z) / length) * side * 3.4;
      const z = node.z + ((next.x - node.x) / length) * side * 3.4;
      const y = this.kit.groundAt(x, z);
      this.kit.builder.at(x, y, z);
      this.kit.builder.box(0.5, 0.9, 0.5, STONE, { y: 0.35 });
      this.kit.builder.box(0.8, 0.16, 0.8, '#7b7090', { y: 1.62 });
      this.kit.lanterns.hang(x, y + 1.15, z, { size: 0.7, reach: 7.5 });
    });
  }

  update() {}
}
