// Assembles the whole island and keeps its living parts moving.

class Island {
  constructor(scene, sky) {
    this.scene = scene;
    this.terrain = new Terrain();
    this.roads = this.terrain.roads;
    this.collision = new CollisionWorld(this.terrain);
    this.lanterns = new LanternField();
    this.fieldTexture = this.terrain.buildFieldTexture();
    ISLAND_UNIFORMS.uFieldMap.value = this.fieldTexture;
    this.material = createToonMaterial({ glow: true });
    this.props = new LooseProps(this.collision);
    const kit = new BuildingKit({ scene, collision: this.collision, lanterns: this.lanterns, props: this.props, material: this.material });
    const springWater = createStillWaterMaterial(sky, '#58d6cf', 0.55);
    const paddyWater = createStillWaterMaterial(sky, '#4fae9a', 1);
    this.lighthouse = new LighthouseLandmark(kit);
    this.landmarks = [new HarborLandmark(kit), new TerraceLandmark(kit, paddyWater), new BambooLandmark(kit), new OnsenLandmark(kit, springWater), this.lighthouse];
    this.lightRoads(kit);
    this.scatterCottages(kit);
    this.raiseSignposts(kit);
    this.stackCargo();
    kit.finish();
    this.props.finish(scene, createToonMaterial({ cutaway: false }));
    this.vegetation = new Vegetation(scene, this.collision, this.props);
    this.ocean = new Ocean(this.fieldTexture);
    this.townsfolk = new Townsfolk(scene, this.collision, createToonMaterial({ rim: 0.35 }));
    const vents = this.landmarks.flatMap((landmark) => landmark.steamVents ?? []);
    this.smoke = new SmokeColumns([...kit.chimneys, ...vents]);
    this.fireflies = new Fireflies(this.collision);
    ISLAND_UNIFORMS.uLanternMap.value = this.lanterns.bakeLightMap(this.terrain);
    scene.add(sky.mesh, this.terrain.buildMesh(createToonMaterial({ ground: true, cutaway: false })), this.ocean.mesh, this.smoke.points, this.fireflies.points, this.lanterns.buildMesh(this.material));
  }

  /** Free spots along the edge of a road, on alternating sides, each facing the road. */
  listVerges({ road, nodes }, { first, spacing, margin }) {
    const verges = [];
    for (let index = first; index < nodes.length - 2; index += spacing) {
      const node = nodes[index];
      const next = nodes[index + 1];
      const length = Math.hypot(next.x - node.x, next.z - node.z);
      const side = Math.floor(index / spacing) % 2 ? 1 : -1;
      const offset = road.width / 2 + margin;
      const x = node.x - ((next.z - node.z) / length) * side * offset;
      const z = node.z + ((next.x - node.x) / length) * side * offset;
      const isCrossing = this.roads.lines.some((line) => line.road !== road && line.nodes.some((other) => Math.hypot(other.x - x, other.z - z) < line.road.width / 2 + 1));
      if (!isCrossing && this.terrain.heightAt(x, z) >= 1) verges.push({ x, z, yaw: Math.atan2(node.x - x, node.z - z) });
    }
    return verges;
  }

  /** Lamps along every road, close enough to read the route from a mountain. */
  lightRoads(kit) {
    for (const line of this.roads.lines) {
      if (line.road.id === 'Bamboo Way') continue;
      for (const { x, z, yaw } of this.listVerges(line, { first: 3, spacing: line.road.kind === 'trail' ? 9 : 7, margin: 0.75 })) {
        if (Math.hypot(x + 158, z - 80) > 38) kit.lampPost(x, z, yaw);
      }
    }
  }

  /** Deliveries waiting at the roadside: harmless to hit, and hard to resist. */
  stackCargo() {
    const loads = [
      [['crate', -0.55, 0], ['crate', 0.55, 0], ['crate', 0, 0, 0.92]],
      [['barrel', -0.6, 0], ['barrel', 0.6, 0.1], ['melon', 0, 0.9]],
      [['basket', -0.6, 0], ['melon', 0.3, 0.2], ['melon', 0.95, -0.1], ['melon', 0.6, 0.85]],
    ];
    for (const line of this.roads.lines) {
      if (line.road.kind === 'trail') continue;
      this.listVerges(line, { first: 13, spacing: 21, margin: 0.95 }).forEach(({ x, z, yaw }, index) => {
        if (this.collision.pushOut({ x, z }, 1.5, this.terrain.heightAt(x, z)).x !== 0 || this.props.isNear(x, z, 4)) return;
        for (const [kind, along, out, stacked] of loads[index % loads.length]) this.props.add(kind, x + along * Math.cos(yaw) - out * Math.sin(yaw), z - along * Math.sin(yaw) - out * Math.cos(yaw), yaw, stacked);
      });
    }
  }

  /** Lone cottages along the coast road, so no stretch of the drive is empty. */
  scatterCottages(kit) {
    const { terrain } = this;
    const roofs = ['#d9583f', '#46619e', '#2f8f9d', '#e08a3c', '#7a5aa8'];
    const shore = this.roads.lines[0].nodes;
    const built = [];
    for (let index = 0; index < shore.length; index += 3) {
      const node = shore[index];
      const next = shore[(index + 1) % shore.length];
      const length = Math.hypot(next.x - node.x, next.z - node.z);
      const side = index % 2 ? 1 : -1;
      const x = node.x - ((next.z - node.z) / length) * side * 12.5;
      const z = node.z + ((next.x - node.x) / length) * side * 12.5;
      const isCrowded = LANDMARKS.some((landmark) => Math.hypot(landmark.x - x, landmark.z - z) < 58) || built.some((other) => Math.hypot(other.x - x, other.z - z) < 48);
      if (isCrowded || terrain.heightAt(x, z) < 2 || terrain.slopeAt(x, z) > 0.34 || terrain.pathDistance(x, z) < 6) continue;
      const yaw = Math.atan2(node.x - x, node.z - z);
      kit.house({ x, z, yaw, width: 7.6, depth: 6.4, floors: built.length % 3 === 1 ? 2 : 1, roof: roofs[built.length % roofs.length], curtain: roofs[(built.length + 2) % roofs.length], chimney: built.length % 2 === 0 });
      const [clutterX, clutterZ] = kit.place(x, z, yaw, 5.6, 1.5);
      this.props.addPile(clutterX, clutterZ, yaw);
      const corner = (localX, localZ) => kit.place(x, z, yaw, localX, localZ);
      kit.fence([corner(-6, 4.4), corner(-6, -5), corner(6, -5)]);
      built.push({ x, z });
    }
  }

  raiseSignposts(kit) {
    const junctions = [
      { x: -27.4, z: 99, boards: [['温泉', -1.35], ['梯田', 1.5], ['渔港', 0.1]] },
      { x: 5.5, z: 35, boards: [['灯塔', 1.3], ['渔港', -0.2]] },
      { x: 208.6, z: 73.2, boards: [['竹林', 3.0], ['梯田', -1.7]] },
      { x: -199, z: 68.6, boards: [['温泉', 1.4]] },
      { x: 216.9, z: -15.4, boards: [['竹林', -2.2]] },
    ];
    for (const { x, z, boards } of junctions) {
      const y = kit.groundAt(x, z);
      kit.builder.at(x, y, z);
      kit.builder.tube(0.11, 0.15, 3.6, TIMBER, { y: 1.7, sides: 7 });
      kit.builder.ball(0.2, 0.2, 0.2, '#ffd166', { y: 3.6 });
      boards.forEach(([text, yaw], index) => {
        for (const facing of [0, Math.PI]) {
          const [signX, signZ] = kit.place(x, z, yaw, facing ? -0.5 : 0.5, facing ? -0.13 : 0.13);
          kit.addSign(text, signX, y + 3 - index * 0.72, signZ, yaw + facing, { width: 1.7, height: 0.62, background: '#ffe9bf', ink: '#7a3a2c', glow: 0.45 });
        }
      });
      this.collision.addPost(x, z, 0.25, y + 3.4, { seeThrough: true });
    }
  }

  update(time, dt, { camera, focus, movers, dayCycle, viewportHeight }) {
    this.landmarks.forEach((landmark) => landmark.update(time, dt));
    this.vegetation.update(camera);
    this.townsfolk.update(time, dt, movers);
    this.fireflies.update(time, focus);
    this.smoke.update(dayCycle, viewportHeight);
    this.ocean.syncLight(dayCycle);
  }
}
