// Trees, shrubs, flowers and grass: instanced by district so that only what is in view is drawn.

const DISTRICT_SIZE = 105;
const GRASS_DISTRICT = 42;
const CUSTOMER_CLEARING = 7.5;
const GRASS_SIGHT = 100;
const GRASS_BLADES = 11;

/** A flared trunk with roots, shared by every broad tree and fir. */
function plantTrunk(tree, color, radius) {
  tree.tube(radius * 0.46, radius * 0.78, 3.4, color, { y: 1.7, sides: 8, smooth: true });
  tree.tube(radius * 0.74, radius * 1.5, 0.5, color, { y: 0.2, sides: 8, smooth: true });
}

const FLORA = {
  roundTree() {
    const tree = new MeshBuilder();
    plantTrunk(tree, '#7a4a3a', 0.4);
    tree.bar([0, 2, 0], [1.3, 3.5, 0.3], 0.13, '#7a4a3a');
    tree.bar([0, 1.8, 0], [-1.2, 3.3, -0.4], 0.11, '#7a4a3a');
    tree.foliage(1.75, 1.45, 1.75, '#4aa55c', { y: 4.5 });
    tree.foliage(1.25, 0.95, 1.25, '#58b35f', { x: 1.45, y: 4, z: 0.35, ry: 1 });
    tree.foliage(1.2, 0.92, 1.2, '#3f9660', { x: -1.35, y: 3.85, z: -0.4, ry: 2 });
    tree.foliage(1.2, 0.92, 1.2, '#74c766', { x: 0.2, y: 5.6, z: 0.2, ry: 4 });
    tree.foliage(0.7, 0.5, 0.7, '#8ad86e', { x: 0.75, y: 5.95, z: -0.55, ry: 5 });
    return tree;
  },
  mapleTree() {
    const tree = new MeshBuilder();
    plantTrunk(tree, '#6b3f40', 0.36);
    tree.bar([0, 1.7, 0], [-1.6, 3.3, -0.3], 0.12, '#6b3f40');
    tree.bar([0, 2, 0], [1.5, 3.6, 0.4], 0.11, '#6b3f40');
    tree.foliage(1.7, 0.95, 1.65, '#f07a3e', { y: 4.25 });
    tree.foliage(1.3, 0.62, 1.25, '#ff9d4a', { x: -1.75, y: 3.65, z: -0.3, ry: 1 });
    tree.foliage(1.2, 0.6, 1.2, '#e2564a', { x: 1.65, y: 4, z: 0.4, ry: 2 });
    tree.foliage(1.05, 0.55, 1.05, '#ec6a40', { x: 0.1, y: 3.6, z: 1.45, ry: 3 });
    tree.foliage(1.2, 0.68, 1.15, '#ffb455', { x: 0.1, y: 5.15, ry: 4 });
    return tree;
  },
  pine() {
    const tree = new MeshBuilder();
    plantTrunk(tree, '#5e3b3d', 0.32);
    ['#2b7566', '#328470', '#3b957b', '#48a687', '#60bd95'].forEach((color, tier) => {
      tree.bough(2.05 - tier * 0.36, 1.85 - tier * 0.12, color, { y: 1.55 + tier * 1.02, ry: tier * 0.9 });
    });
    return tree;
  },
  palm() {
    const tree = new MeshBuilder();
    const rings = 6;
    for (let ring = 0; ring < rings; ring += 1) {
      const t = ring / rings;
      tree.tube(0.24 - t * 0.07, 0.17 - t * 0.05, 1, ring % 2 ? '#a9774f' : '#9a6a44', { x: t * t * 1.25, y: 0.4 + ring * 0.92, sides: 7, rz: -t * 0.4, smooth: true, open: true });
    }
    for (let frond = 0; frond < 10; frond += 1) {
      const isUpper = frond > 6;
      const angle = isUpper ? frond * 1.57 + 0.4 : (frond / 7) * TAU;
      tree.frond(isUpper ? 2.3 : 3.1, ['#3fa874', '#52b87a', '#69c97e'][frond % 3], { x: 1.1, y: 5.55, ry: -angle, rz: isUpper ? 0.45 : 0.05 + (frond % 3) * 0.1 });
    }
    for (let nut = 0; nut < 4; nut += 1) tree.leaf(0.2, 0.22, 0.2, nut % 2 ? '#e08a3c' : '#c9743a', { x: 1.08 + Math.cos(nut * 1.6) * 0.24, y: 5.32, z: Math.sin(nut * 1.6) * 0.24 });
    return tree;
  },
  bush() {
    const bush = new MeshBuilder();
    bush.foliage(0.82, 0.6, 0.78, '#46a062', { y: 0.42 });
    bush.foliage(0.58, 0.46, 0.58, '#62ba66', { x: 0.62, y: 0.36, z: 0.2, ry: 1 });
    for (let bloom = 0; bloom < 5; bloom += 1) bush.leaf(0.12, 0.12, 0.12, bloom % 2 ? '#ffd9ec' : '#ff8fb4', { x: Math.cos(bloom * 1.1) * 0.6, y: 0.75 + (bloom % 3) * 0.1, z: Math.sin(bloom * 1.1) * 0.6 });
    return bush;
  },
  rock() {
    const rock = new MeshBuilder();
    rock.pebble(1.15, 0.85, 0.95, '#968ba8', { y: 0.35, ry: 0.4 });
    rock.pebble(0.62, 0.5, 0.6, '#aba0ba', { x: 0.9, y: 0.22, z: 0.35 });
    return rock;
  },
  flower() {
    const flower = new MeshBuilder();
    for (let stem = 0; stem < 3; stem += 1) {
      const x = Math.cos(stem * 2.1) * 0.2;
      const z = Math.sin(stem * 2.1) * 0.2;
      flower.tube(0.018, 0.028, 0.55, '#5fae5c', { sides: 3, open: true, x, y: 0.26, z });
      flower.leaf(0.13, 0.08, 0.13, '#ffffff', { x, y: 0.56, z });
      flower.leaf(0.055, 0.05, 0.055, '#ffcf4a', { x, y: 0.62, z });
    }
    return flower;
  },
};

/** A tuft of curved blades, dark at the root and bright at the tip; instance colour supplies the green. */
function createGrassGeometry() {
  const positions = [];
  const colors = [];
  const random = createRandom(4);
  for (let blade = 0; blade < GRASS_BLADES; blade += 1) {
    const angle = blade * 2.4;
    const root = 0.04 + blade * 0.035;
    const tall = random.range(0.3, 0.58);
    const lean = random.range(0.12, 0.34);
    const side = [-Math.sin(angle + 0.6) * 0.05, Math.cos(angle + 0.6) * 0.05];
    const point = (along, y, aside) => [Math.cos(angle) * (root + along) + side[0] * aside, y, Math.sin(angle) * (root + along) + side[1] * aside];
    const corners = [point(0, -0.05, -1), point(0, -0.05, 1), point(lean * 0.35, tall * 0.6, -0.8), point(lean * 0.35, tall * 0.6, 0.8), point(lean, tall, 0)];
    const light = [0.82, 0.82, 1.12, 1.12, 1.42];
    for (const corner of [0, 2, 1, 1, 2, 3, 2, 4, 3]) {
      positions.push(...corners[corner]);
      colors.push(light[corner], light[corner], light[corner] * 0.86);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(positions.map((_, index) => (index % 3 === 1 ? 1 : 0)), 3));
  return geometry;
}

class Vegetation {
  constructor(scene, collision, props) {
    this.scene = scene;
    this.collision = collision;
    this.props = props;
    this.terrain = collision.terrain;
    this.random = createRandom(20261224);
    this.grassPatches = [];
    this.plantTrees();
    this.plantGrass();
  }

  /** Free, dry, walkable-looking ground away from paths and buildings. */
  isPlantable(x, z, clearance) {
    const height = this.terrain.heightAt(x, z);
    if (height < 1.5 || this.terrain.pathDistance(x, z) < clearance) return false;
    if (Math.hypot(x - TERRACE_HILL.x, z - TERRACE_HILL.z) < 62) return false;
    if (Math.hypot(x - LOOKOUT.x, z - LOOKOUT.z) < 13) return false;
    if (ORDERS.some(({ customer }) => Math.hypot(x - customer.x, z - customer.z) < CUSTOMER_CLEARING)) return false;
    if (this.props.isNear(x, z, clearance + 0.9)) return false;
    const probe = { x, z };
    const push = this.collision.pushOut(probe, clearance, height);
    return push.x === 0 && push.z === 0;
  }

  chooseTree(x, z) {
    const height = this.terrain.heightAt(x, z);
    if (Math.hypot(x - 166, z + 72) < 52) return null;
    if (height < 3.4) return 'palm';
    const onsen = Math.hypot(x + 158, z - 82);
    if (onsen < 95 && this.random.next() < 0.75) return 'mapleTree';
    if (height > 21 || z < -165) return 'pine';
    return this.random.next() < 0.1 ? 'mapleTree' : 'roundTree';
  }

  plantTrees() {
    const lists = { roundTree: [], mapleTree: [], pine: [], palm: [], bush: [], rock: [] };
    const { random, terrain } = this;
    for (let attempt = 0; attempt < 15000; attempt += 1) {
      const x = random.range(-300, 300);
      const z = random.range(-300, 300);
      if (terrain.heightAt(x, z) < 1.5) continue;
      const density = 0.24 + 0.5 * fractalNoise(x * 0.016 + 70, z * 0.016, 2);
      if (random.next() > density) continue;
      const slope = terrain.slopeAt(x, z);
      const kind = random.next();
      if (kind < 0.46) {
        const type = this.chooseTree(x, z);
        if (!type || slope > 0.95 || !this.isPlantable(x, z, 2.7)) continue;
        const scale = random.range(0.85, 1.45);
        lists[type].push({ x, z, scale, tint: random.range(0.86, 1.12) });
        this.collision.addPost(x, z, 0.4 * scale, terrain.heightAt(x, z) + 4, { seeThrough: true });
      } else if (kind < 0.86) {
        if (slope < 0.9 && this.isPlantable(x, z, 0.9)) lists.bush.push({ x, z, scale: random.range(0.7, 1.35), tint: random.range(0.85, 1.12) });
      } else if (this.isPlantable(x, z, 1.4)) {
        const scale = random.range(0.6, slope > 0.6 ? 2.6 : 1.3);
        lists.rock.push({ x, z, scale, tint: random.range(0.86, 1.08) });
        if (scale > 0.9) this.collision.addPost(x, z, scale, terrain.heightAt(x, z) + scale, { seeThrough: true });
      }
    }
    this.plantSeaStacks(lists.rock);
    const material = createToonMaterial({ sway: 0.075 });
    const special = { rock: createToonMaterial(), bush: createToonMaterial({ sway: 0.075, parts: 0.5 }) };
    for (const [name, spots] of Object.entries(lists)) {
      const districts = this.plantDistricts(FLORA[name]().toGeometry(), special[name] ?? material, spots, DISTRICT_SIZE, true);
      if (name === 'bush') districts.forEach((district) => district.layers.set(1));
    }
  }

  /** Tall rocks standing in the surf, breaking up the horizon. */
  plantSeaStacks(rocks) {
    const { random } = this;
    for (let index = 0; index < 90; index += 1) {
      const angle = random.range(0, TAU);
      const distance = random.range(255, 335);
      const x = Math.cos(angle) * distance;
      const z = Math.sin(angle) * distance;
      const height = this.terrain.heightAt(x, z);
      if (height > 0.8 || height < -8 || (z > 200 && Math.abs(x + 22) < 80)) continue;
      const scale = random.range(1.5, 5.5);
      rocks.push({ x, z, scale, stretch: random.range(1, 2.2), tint: random.range(0.8, 1) });
      this.collision.addPost(x, z, scale, 8);
    }
  }

  plantDistricts(geometry, material, spots, size, castShadow) {
    const districts = new Map();
    for (const spot of spots) {
      const key = `${Math.floor(spot.x / size)},${Math.floor(spot.z / size)}`;
      if (!districts.has(key)) districts.set(key, []);
      districts.get(key).push(spot);
    }
    const matrix = new THREE.Matrix4();
    const scale = new THREE.Vector3();
    const color = new THREE.Color();
    return [...districts.values()].map((members) => {
      const mesh = new THREE.InstancedMesh(geometry, material, members.length);
      members.forEach((spot, index) => {
        matrix.makeRotationY(this.random.range(0, TAU)).scale(scale.set(spot.scale, spot.scale * (spot.stretch ?? 1), spot.scale));
        mesh.setMatrixAt(index, matrix.setPosition(spot.x, this.terrain.heightAt(spot.x, spot.z) - 0.06, spot.z));
        mesh.setColorAt(index, spot.color ? color.set(spot.color) : spot.isGrass ? this.terrain.colorAt(spot.x, spot.z, color).multiplyScalar(spot.tint) : color.setScalar(spot.tint));
      });
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.scene.add(mesh);
      return mesh;
    });
  }

  plantGrass() {
    const { random, terrain } = this;
    const grass = [];
    const flowers = [];
    const petals = ['#ffffff', '#ff9fc0', '#ffd36b', '#b7a4ff', '#ff8f66'];
    for (let attempt = 0; attempt < 190000; attempt += 1) {
      const x = random.range(-285, 285);
      const z = random.range(-285, 285);
      const height = terrain.heightAt(x, z);
      if (height < 2.3 || height > 72 || terrain.pathDistance(x, z) < 0.35 || terrain.slopeAt(x, z) > 0.75) continue;
      if (Math.hypot(x - TERRACE_HILL.x, z - TERRACE_HILL.z) < 59) continue;
      if (Math.abs(x - LOOKOUT.x) < LOOKOUT.halfWidth && Math.abs(z - LOOKOUT.z) < LOOKOUT.halfDepth) continue;
      const patch = valueNoise(x * 0.07, z * 0.07);
      if (patch < random.range(-0.45, -0.1)) continue;
      if (patch > 0.42 && random.next() < 0.22) flowers.push({ x, z, scale: random.range(0.9, 1.5), color: petals[Math.floor((valueNoise(x * 0.03, z * 0.03) * 0.5 + 0.5) * petals.length * 0.999)] });
      else grass.push({ x, z, scale: random.range(0.8, 1.5), tint: random.range(0.92, 1.1), isGrass: true });
    }
    const material = createToonMaterial({ sway: 0.62, parts: 0.9, inked: false });
    const leafy = createToonMaterial({ sway: 0.7, parts: 0.9, inked: false, side: THREE.DoubleSide });
    this.grassPatches = [
      ...this.plantDistricts(createGrassGeometry(), leafy, grass, GRASS_DISTRICT, false),
      ...this.plantDistricts(FLORA.flower().toGeometry(), material, flowers, GRASS_DISTRICT, false),
    ];
    this.grassPatches.forEach((patch) => patch.layers.set(1));
  }

  /** Grass far from the camera costs a lot and shows nothing, so it is simply switched off. */
  update(camera) {
    for (const patch of this.grassPatches) {
      const { center } = patch.boundingSphere;
      patch.visible = Math.hypot(center.x - camera.position.x, center.y - camera.position.y, center.z - camera.position.z) < GRASS_SIGHT;
    }
  }
}
