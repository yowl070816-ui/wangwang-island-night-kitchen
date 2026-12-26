// Mirror Terraces (梯田): nine flooded rice steps that hold the sky, with a windmill on top.

const TERRACE_BASE = 8;
const STAIR_HALF_WIDTH = 2.3;

/** Edge of one terrace level in a given direction: wavy, but always inside the level below. */
function terraceRadius(level, angle) {
  const { radius, levels } = TERRACE_HILL;
  return radius * (1 - level / (levels + 0.7)) * (1 + 0.075 * Math.sin(angle * 3 + level * 0.28) + 0.04 * Math.sin(angle * 5 - level * 0.4));
}

/** Height of the sculpted hill, including the straight stair that climbs its north face. */
function terraceHeightAt(x, z) {
  const { levels, step, radius } = TERRACE_HILL;
  const dx = x - TERRACE_HILL.x;
  const dz = z - TERRACE_HILL.z;
  const distance = Math.hypot(dx, dz);
  if (distance > radius * 1.14) return -Infinity;
  if (Math.abs(dx) < STAIR_HALF_WIDTH && dz < 0) {
    const foot = terraceRadius(0, -Math.PI / 2) + 1.5;
    const head = terraceRadius(levels - 1, -Math.PI / 2) - 0.6;
    if (distance > foot) return -Infinity;
    return TERRACE_BASE + levels * step * clamp((foot - distance) / (foot - head), 0, 1);
  }
  const angle = Math.atan2(dz, dx);
  let level = 0;
  while (level < levels && distance < terraceRadius(level, angle)) level += 1;
  return level === 0 ? -Infinity : TERRACE_BASE + level * step;
}

class TerraceLandmark {
  constructor(kit, waterMaterial) {
    this.kit = kit;
    kit.collision.addRelief(terraceHeightAt);
    this.buildSteps(waterMaterial);
    this.buildStair();
    this.buildRice();
    this.buildWindmill();
    this.buildFarm();
    kit.finish();
  }

  buildSteps(waterMaterial) {
    const { builder } = this.kit;
    const { x, z, levels, step } = TERRACE_HILL;
    const segments = 72;
    const banks = [];
    const bankColors = [];
    const water = [];
    const soil = new THREE.Color();
    const pushFace = (color, ...points) => points.forEach((point) => {
      banks.push(...point);
      soil.set(color).toArray(bankColors, bankColors.length);
    });
    for (let level = 0; level < levels; level += 1) {
      const top = TERRACE_BASE + (level + 1) * step;
      for (let segment = 0; segment < segments; segment += 1) {
        const a = (segment / segments) * TAU;
        const b = ((segment + 1) / segments) * TAU;
        const point = (angle, radius, y) => [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
        const outerA = terraceRadius(level, a);
        const outerB = terraceRadius(level, b);
        const wall = (segment + level) % 3 ? '#86b65c' : '#a3b765';
        pushFace(wall, point(a, outerA + 0.3, top - step - 0.4), point(a, outerA, top), point(b, outerB + 0.3, top - step - 0.4));
        pushFace(wall, point(b, outerB + 0.3, top - step - 0.4), point(a, outerA, top), point(b, outerB, top));
        const rimColor = (segment + level * 2) % 2 ? '#8fd45c' : '#7cc753';
        const rim = 0.95;
        pushFace(rimColor, point(a, outerA, top), point(a, outerA - rim, top + 0.12), point(b, outerB, top));
        pushFace(rimColor, point(b, outerB, top), point(a, outerA - rim, top + 0.12), point(b, outerB - rim, top + 0.12));
        const innerA = level === levels - 1 ? 0 : terraceRadius(level + 1, a) - 0.4;
        const innerB = level === levels - 1 ? 0 : terraceRadius(level + 1, b) - 0.4;
        if (level === levels - 1) pushFace('#86cf58', point(a, outerA - rim, top + 0.1), [x, top + 0.1, z], point(b, outerB - rim, top + 0.1));
        else water.push(...point(a, outerA - rim, top + 0.02), ...point(a, innerA, top + 0.02), ...point(b, outerB - rim, top + 0.02), ...point(b, outerB - rim, top + 0.02), ...point(a, innerA, top + 0.02), ...point(b, innerB, top + 0.02));
      }
    }
    const bank = new THREE.BufferGeometry();
    bank.setAttribute('position', new THREE.Float32BufferAttribute(banks, 3));
    bank.setAttribute('color', new THREE.Float32BufferAttribute(bankColors, 3));
    bank.setAttribute('glow', new THREE.Float32BufferAttribute(new Float32Array(banks.length / 3), 1));
    bank.computeVertexNormals();
    const bankMesh = new THREE.Mesh(bank, this.kit.material);
    bankMesh.castShadow = true;
    bankMesh.receiveShadow = true;
    const pool = new THREE.BufferGeometry();
    pool.setAttribute('position', new THREE.Float32BufferAttribute(water, 3));
    this.kit.scene.add(bankMesh, new THREE.Mesh(pool, waterMaterial));
    builder.at(0, 0, 0);
  }

  buildStair() {
    const { kit } = this;
    const { x, z, levels, step } = TERRACE_HILL;
    const foot = terraceRadius(0, -Math.PI / 2) + 1.5;
    const head = terraceRadius(levels - 1, -Math.PI / 2) - 0.6;
    const treads = 38;
    for (let tread = 0; tread < treads; tread += 1) {
      const t = (tread + 0.5) / treads;
      kit.builder.at(x, TERRACE_BASE + t * levels * step, z - lerp(foot, head, t));
      kit.builder.box(STAIR_HALF_WIDTH * 2, 1.5, (foot - head) / treads + 0.06, tread % 2 ? '#d8c2a8' : '#c9ae97', { y: -0.72 });
      if (tread % 6 !== 3) continue;
      for (const side of [-1, 1]) {
        kit.builder.box(0.42, 1.1, 0.42, STONE, { x: side * (STAIR_HALF_WIDTH + 0.4), y: 0.4 });
        kit.lanterns.hang(x + side * (STAIR_HALF_WIDTH + 0.4), TERRACE_BASE + t * levels * step + 1.35, z - lerp(foot, head, t), { size: 0.62, reach: 7 });
      }
    }
  }

  /** Tufts of young rice in loose rows, one instanced mesh. */
  buildRice() {
    const tuft = new MeshBuilder();
    for (let blade = 0; blade < 5; blade += 1) {
      const angle = (blade / 5) * TAU;
      tuft.tube(0.012, 0.055, 0.85, blade % 2 ? '#b4e35e' : '#8bd14f', { sides: 3, x: Math.cos(angle) * 0.1, z: Math.sin(angle) * 0.1, y: 0.38, rx: Math.sin(angle) * 0.35, rz: -Math.cos(angle) * 0.35 });
    }
    const spots = [];
    const random = createRandom(77);
    for (let level = 0; level < TERRACE_HILL.levels - 1; level += 1) {
      const rows = 2;
      for (let row = 0; row < rows; row += 1) {
        const count = Math.round(terraceRadius(level, 0) * 4.2);
        for (let index = 0; index < count; index += 1) {
          const angle = (index / count) * TAU + random.range(-0.01, 0.01);
          const outer = terraceRadius(level, angle) - 1.35;
          const inner = terraceRadius(level + 1, angle) + 0.7;
          const radius = lerp(outer, inner, row / (rows - 1));
          const px = Math.cos(angle) * radius;
          if ((Math.abs(px) < STAIR_HALF_WIDTH + 1 && Math.sin(angle) < 0) || valueNoise(angle * 6, level * 3.3 + row * 9) < -0.05) continue;
          spots.push([TERRACE_HILL.x + px, TERRACE_BASE + (level + 1) * TERRACE_HILL.step, TERRACE_HILL.z + Math.sin(angle) * radius, random.range(0.6, 0.95)]);
        }
      }
    }
    const mesh = new THREE.InstancedMesh(tuft.toGeometry(), createToonMaterial({ sway: 0.55 }), spots.length);
    const matrix = new THREE.Matrix4();
    spots.forEach(([x, y, z, scale], index) => mesh.setMatrixAt(index, matrix.makeRotationY(index).scale(new THREE.Vector3(scale, scale, scale)).setPosition(x, y, z)));
    mesh.frustumCulled = false;
    this.kit.scene.add(mesh);
  }

  buildWindmill() {
    const { kit } = this;
    const { x, z, levels, step } = TERRACE_HILL;
    const y = TERRACE_BASE + levels * step;
    kit.builder.at(x, y, z + 2.2);
    kit.builder.tube(2, 3, 1.2, STONE, { y: 0.5, sides: 8 });
    kit.builder.tube(1.5, 2.5, 9, '#fbeacb', { y: 5.4, sides: 8, shade: 0.2 });
    for (const height of [2.6, 5.6, 8.6]) kit.builder.tube(2.36 - height * 0.095, 2.42 - height * 0.095, 0.3, TIMBER, { y: height + 0.2, sides: 8 });
    kit.builder.box(1.3, 2, 0.4, '#ffb65c', { y: 1.9, z: -2.3, glow: 0.15 });
    kit.builder.box(0.9, 1, 0.4, WINDOW_GLOW, { y: 6.4, z: -1.85, glow: 0.25 });
    kit.builder.tube(0.1, 2.5, 3, '#d9583f', { y: 11.3, sides: 8 });
    kit.builder.ball(0.35, 0.35, 0.35, '#ffd166', { y: 12.9 });
    kit.collision.addPost(x, z + 2.2, 2.7, y + 12);
    const sails = new MeshBuilder();
    sails.tube(0.35, 0.35, 1.6, TIMBER_DARK, { rx: Math.PI / 2, z: 0.6, sides: 8 });
    for (let sail = 0; sail < 4; sail += 1) {
      const angle = (sail / 4) * TAU;
      const along = (distance, aside) => [Math.cos(angle) * distance - Math.sin(angle) * aside, Math.sin(angle) * distance + Math.cos(angle) * aside, 0];
      sails.bar([0, 0, 0], along(8.4, 0), 0.13, TIMBER);
      const [px, py] = along(5, 0.95);
      sails.box(5.9, 1.7, 0.05, sail % 2 ? '#fff0d2' : '#ff9a62', { x: px, y: py, rz: angle });
      for (const aside of [0.12, 0.95, 1.78]) sails.bar([...along(2, aside).slice(0, 2), 0.05], [...along(8, aside).slice(0, 2), 0.05], 0.05, TIMBER);
      for (let rung = 0; rung <= 6; rung += 1) sails.bar([...along(2 + rung, 0.1).slice(0, 2), 0.05], [...along(2 + rung, 1.8).slice(0, 2), 0.05], 0.05, TIMBER);
      const [tipX, tipY] = along(8.5, 0);
      sails.ball(0.38, 0.38, 0.38, '#ffc766', { x: tipX, y: tipY, glow: 0.2 });
    }
    this.sails = sails.toMesh(kit.material);
    this.sails.position.set(x, y + 9.4, z + 0.1);
    this.sails.rotation.y = Math.PI;
    kit.scene.add(this.sails);
  }

  buildFarm() {
    const { kit } = this;
    kit.house({ x: 96, z: 42, yaw: 0, width: 8.5, depth: 7, roof: '#8f6b3e', curtain: '#5e9c4a', chimney: true });
    kit.house({ x: 138, z: 40, yaw: 0.05, width: 8, depth: 6.8, roof: '#8f6b3e', curtain: '#e8743b', chimney: true });
    kit.house({ x: 154, z: 74, yaw: -2.6, width: 7, depth: 6.2, roof: '#5f8a4a', curtain: '#d9583f' });
    kit.addSign('梯田', 116, 11.9, 60.2, Math.PI, { width: 3, height: 1.4, background: '#4d7f3e', ink: '#fff3cf' });
    kit.builder.at(116, 8, 60.5);
    for (const side of [-1, 1]) kit.builder.tube(0.16, 0.2, 5, TIMBER, { x: side * 2, y: 2.3, sides: 7 });
    kit.builder.box(5.4, 0.3, 0.5, TIMBER, { y: 4.85 });
    for (const [x, z, yaw] of [[84, 70, 0.6], [150, 96, -1.1], [74, 128, 1.6]]) this.buildScarecrow(x, z, yaw);
    kit.fence([[82, 48], [82, 36], [104, 33]]);
    kit.props.addPile(106, 46, 0.2);
  }

  buildScarecrow(x, z, yaw) {
    const { kit } = this;
    kit.builder.at(x, kit.collision.surfaceAt(x, z), z, yaw);
    kit.builder.tube(0.08, 0.1, 2.4, TIMBER, { y: 1.1, sides: 6 });
    kit.builder.box(2, 0.14, 0.14, TIMBER, { y: 1.65 });
    kit.builder.tube(0.3, 0.6, 1.1, '#4a78c2', { y: 1.35, sides: 8 });
    kit.builder.ball(0.36, 0.36, 0.36, '#f4d79a', { y: 2.25 });
    kit.builder.tube(0.05, 0.75, 0.5, '#e3b04f', { y: 2.65, sides: 9 });
  }

  update(time) {
    this.sails.rotation.z = time * 0.35;
  }
}
