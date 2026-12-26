// The islanders: small animals who stroll the towns, the five customers and the gulls overhead.

const SPECIES = {
  cat: { eyes: 0.16 },
  rabbit: { eyes: 0.17 },
  goat: { eyes: 0.18 },
  redPanda: { eyes: 0.16 },
  capybara: { eyes: 0.2, nose: 0.61 },
  otter: { eyes: 0.17 },
  owl: { eyes: 0.165, nose: 0 },
  hedgehog: { eyes: 0.16, nose: 0.52 },
};

/** One upright little animal, about a metre tall, facing +z: a sculpted creature in a robe dyed to order. */
function createVillagerGeometry(species, coat, hat) {
  const { eyes, nose = 0.46 } = SPECIES[species];
  const body = new MeshBuilder().sculpt(species).sculpt('robe', coat).sculpt('sash', hat);
  for (const side of [-1, 1]) {
    body.bead(0.052, 0.072, 0.035, '#2f2036', { x: side * eyes, y: 1.2, z: 0.355 });
    body.leaf(0.02, 0.025, 0.015, '#ffffff', { x: side * eyes - 0.018, y: 1.23, z: 0.387 });
  }
  if (nose) body.bead(0.05, 0.036, 0.035, '#3a2340', { y: 1.115, z: nose });
  if (hat === '#e3b04f') body.tube(0.04, 0.62, 0.32, hat, { y: 1.56, sides: 12 });
  return body.toGeometry();
}

const STROLL_ROUTES = [
  { path: [[-190, 72], [-158, 79], [-124, 82]], count: 7 },
  { path: [[-124, 86.5], [-160, 86], [-180, 78]], count: 6 },
  { path: [[-54, 210], [-22, 213], [10, 215]], count: 6 },
  { path: [[-22, 220], [-22, 262]], count: 3 },
  { path: [[88, 55], [116, 55.5], [146, 52]], count: 3 },
  { path: [[166, -56], [160, -80], [174, -114]], count: 3 },
];

class Townsfolk {
  constructor(scene, collision, material) {
    this.collision = collision;
    this.strollers = [];
    const random = createRandom(4242);
    const coats = ['#3f7fae', '#d9583f', '#7a5aa8', '#4f9c6a', '#e8a13c', '#d9789c'];
    const kinds = Object.keys(SPECIES);
    const designs = Array.from({ length: 12 }, (_, index) => createVillagerGeometry(kinds[index % kinds.length], coats[index % coats.length], index % 4 === 1 ? '#e3b04f' : coats[(index + 2) % coats.length]));
    let next = 0;
    for (const { path, count } of STROLL_ROUTES) {
      for (let index = 0; index < count; index += 1) {
        const mesh = new THREE.Mesh(designs[next % designs.length], material);
        next += 1;
        mesh.castShadow = true;
        mesh.scale.setScalar(random.range(0.92, 1.18));
        scene.add(mesh);
        this.strollers.push({ mesh, path, progress: random.next(), direction: random.next() < 0.5 ? 1 : -1, speed: random.range(0.7, 1.3), lane: random.range(-1.5, 1.5), rest: 0, phase: random.range(0, 9) });
      }
    }
    this.gulls = this.createGulls(scene);
  }

  createGulls(scene) {
    return Array.from({ length: 9 }, (_, index) => {
      const gull = new THREE.Group();
      const body = new MeshBuilder().ball(0.16, 0.14, 0.42, '#fff6ea').tube(0.01, 0.05, 0.16, '#ffb84d', { z: 0.46, sides: 5, rx: Math.PI / 2 }).toMesh(Townsfolk.birdMaterial);
      const wings = [-1, 1].map((side) => {
        const wing = new MeshBuilder().box(0.95, 0.04, 0.3, '#fff6ea', { x: side * 0.5 }).box(0.3, 0.045, 0.22, '#5b5f86', { x: side * 1.05 }).toMesh(Townsfolk.birdMaterial);
        gull.add(wing);
        return wing;
      });
      gull.add(body);
      scene.add(gull);
      return { gull, wings, orbit: 26 + index * 5, height: 17 + (index % 4) * 5, phase: index * 1.9, centerX: index % 3 === 0 ? 40 : -30, centerZ: 246 };
    });
  }

  pointOnPath(path, t) {
    const scaled = clamp(t, 0, 0.9999) * (path.length - 1);
    const index = Math.floor(scaled);
    const [ax, az] = path[index];
    const [bx, bz] = path[index + 1];
    const length = Math.hypot(bx - ax, bz - az);
    return { x: lerp(ax, bx, scaled - index), z: lerp(az, bz, scaled - index), dirX: (bx - ax) / length, dirZ: (bz - az) / length, length: length * (path.length - 1) };
  }

  /** Islanders stroll, pause to look around and step politely out of the way of cart and pup. */
  update(time, dt, movers) {
    for (const walker of this.strollers) {
      const { mesh } = walker;
      const spot = this.pointOnPath(walker.path, walker.progress);
      walker.rest -= dt;
      const walking = walker.rest <= 0;
      if (walking) {
        walker.progress += (walker.direction * walker.speed * dt) / spot.length;
        if (walker.progress < 0 || walker.progress > 1) walker.direction *= -1;
        walker.progress = clamp(walker.progress, 0, 1);
        if (Math.random() < dt * 0.05) walker.rest = 2 + Math.random() * 4;
      }
      let x = spot.x - spot.dirZ * walker.lane;
      let z = spot.z + spot.dirX * walker.lane;
      for (const { position, room } of movers) {
        const awayX = x - position.x;
        const awayZ = z - position.z;
        const distance = Math.hypot(awayX, awayZ) || 0.01;
        const dodge = smoothstep(room, room * 0.4, distance) * room * 0.6;
        x += (awayX / distance) * dodge;
        z += (awayZ / distance) * dodge;
      }
      const hop = Math.abs(Math.sin(time * 5.2 * walker.speed + walker.phase));
      const bounce = walking ? hop * 0.13 : 0;
      mesh.position.set(x, this.collision.surfaceAt(x, z, mesh.position.y + 1) + bounce, z);
      mesh.rotation.y += angleDelta(mesh.rotation.y, Math.atan2(spot.dirX * walker.direction, spot.dirZ * walker.direction)) * Math.min(1, dt * 5);
      mesh.rotation.z = walking ? Math.sin(time * 5.2 * walker.speed + walker.phase) * 0.07 : Math.sin(time * 1.4 + walker.phase) * 0.03;
    }
    for (const { gull, wings, orbit, height, phase, centerX, centerZ } of this.gulls) {
      const angle = time * 0.16 + phase;
      gull.position.set(centerX + Math.cos(angle) * orbit, height + Math.sin(time * 0.5 + phase) * 2, centerZ + Math.sin(angle) * orbit * 0.7);
      gull.rotation.set(0, -angle, 0.25);
      const flap = Math.sin(time * 6 + phase) * 0.45 * smoothstep(-0.3, 0.5, Math.sin(time * 0.4 + phase));
      wings[0].rotation.z = -flap;
      wings[1].rotation.z = flap;
    }
  }
}

Townsfolk.birdMaterial = createToonMaterial();
