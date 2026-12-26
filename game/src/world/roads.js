// The road network: smooth centre lines, one walkable graph and the shortest route through it.

const ROAD_SPACING = 3;
const ROAD_FIELD_REACH = 12;

class RoadNetwork {
  constructor(roads, naturalHeight) {
    this.nodes = [];
    this.lines = roads.map((road) => this.layRoad(road, naturalHeight));
    this.joinRoadEnds();
    this.levelGrades();
  }

  /** Samples one road's spline into evenly spaced, linked graph nodes. */
  layRoad(road, naturalHeight) {
    const curve = new THREE.CatmullRomCurve3(road.points.map(([x, z]) => new THREE.Vector3(x, 0, z)), Boolean(road.closed), 'centripetal');
    const count = Math.round(curve.getLength() / ROAD_SPACING);
    const samples = curve.getSpacedPoints(count);
    if (road.closed) samples.pop();
    const nodes = samples.map((point) => {
      const height = Math.max(1.7, naturalHeight(point.x, point.z));
      const node = { index: this.nodes.length, x: point.x, z: point.z, y: height, anchor: height, links: [], road };
      this.nodes.push(node);
      return node;
    });
    for (let index = 1; index < nodes.length; index += 1) this.link(nodes[index - 1], nodes[index]);
    if (road.closed) this.link(nodes[nodes.length - 1], nodes[0]);
    return { road, nodes };
  }

  /** Adds a walkable way that is not painted on the ground, such as a pier, joined to the nearest road. */
  addFootway(from, to) {
    let previous = this.nearestNode(from.x, from.z, (node) => node.road.kind === 'road');
    for (const target of [from, to]) {
      const start = previous;
      const steps = Math.ceil(Math.hypot(target.x - start.x, target.z - start.z) / ROAD_SPACING);
      for (let step = 1; step <= steps; step += 1) {
        const node = { index: this.nodes.length, x: lerp(start.x, target.x, step / steps), z: lerp(start.z, target.z, step / steps), links: [], road: { kind: 'footway' } };
        this.nodes.push(node);
        this.link(previous, node);
        previous = node;
      }
    }
  }

  link(a, b) {
    const length = Math.hypot(a.x - b.x, a.z - b.z);
    a.links.push({ node: b, length });
    b.links.push({ node: a, length });
  }

  joinRoadEnds() {
    for (const { road, nodes } of this.lines) {
      if (road.closed) continue;
      for (const end of [nodes[0], nodes[nodes.length - 1]]) {
        const joint = this.nearestNode(end.x, end.z, (node) => node.road !== road);
        if (Math.hypot(joint.x - end.x, joint.z - end.z) < 9) this.link(end, joint);
      }
    }
  }

  /** Relaxes heights along the graph so that every road climbs gently, junctions included. */
  levelGrades() {
    for (let pass = 0; pass < 90; pass += 1) {
      for (const node of this.nodes) {
        let sum = 0;
        for (const link of node.links) sum += link.node.y;
        node.y = lerp(lerp(node.y, sum / node.links.length, 0.7), node.anchor, 0.018);
      }
    }
  }

  nearestNode(x, z, accept = null) {
    let best = null;
    let bestDistance = Infinity;
    for (const node of this.nodes) {
      if (accept && !accept(node)) continue;
      const distance = (node.x - x) ** 2 + (node.z - z) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = node;
      }
    }
    return best;
  }

  /** Dijkstra from one place to another; `trailCost` says how much longer a metre off the road feels. */
  findRoute(fromX, fromZ, toX, toZ, trailCost) {
    const start = this.nearestNode(fromX, fromZ);
    const goal = this.nearestNode(toX, toZ);
    const cost = new Float64Array(this.nodes.length).fill(Infinity);
    const previous = new Int32Array(this.nodes.length).fill(-1);
    const queue = [{ node: start, cost: 0 }];
    cost[start.index] = 0;
    while (queue.length > 0) {
      let bestIndex = 0;
      for (let index = 1; index < queue.length; index += 1) if (queue[index].cost < queue[bestIndex].cost) bestIndex = index;
      const current = queue[bestIndex];
      queue[bestIndex] = queue[queue.length - 1];
      queue.pop();
      if (current.node === goal) break;
      if (current.cost > cost[current.node.index]) continue;
      for (const link of current.node.links) {
        const next = current.cost + link.length * (link.node.road.kind === 'road' ? 1 : trailCost);
        if (next >= cost[link.node.index]) continue;
        cost[link.node.index] = next;
        previous[link.node.index] = current.node.index;
        queue.push({ node: link.node, cost: next });
      }
    }
    const route = [];
    for (let index = goal.index; index !== -1; index = previous[index]) route.push(this.nodes[index]);
    return route.reverse();
  }

  static routeLength(route) {
    let length = 0;
    for (let index = 1; index < route.length; index += 1) length += Math.hypot(route[index].x - route[index - 1].x, route[index].z - route[index - 1].z);
    return length;
  }

  /** Calls `visit(cell, distance, height, kind)` for every grid cell close to a centre line. */
  rasterize(resolution, visit) {
    const cell = WORLD_SIZE / (resolution - 1);
    for (const { road, nodes } of this.lines) {
      const count = road.closed ? nodes.length : nodes.length - 1;
      for (let index = 0; index < count; index += 1) {
        const a = nodes[index];
        const b = nodes[(index + 1) % nodes.length];
        const toCell = (value) => (value + WORLD_SIZE / 2) / cell;
        const minX = Math.max(0, Math.floor(toCell(Math.min(a.x, b.x) - ROAD_FIELD_REACH)));
        const maxX = Math.min(resolution - 1, Math.ceil(toCell(Math.max(a.x, b.x) + ROAD_FIELD_REACH)));
        const minZ = Math.max(0, Math.floor(toCell(Math.min(a.z, b.z) - ROAD_FIELD_REACH)));
        const maxZ = Math.min(resolution - 1, Math.ceil(toCell(Math.max(a.z, b.z) + ROAD_FIELD_REACH)));
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const lengthSquared = dx * dx + dz * dz;
        for (let iz = minZ; iz <= maxZ; iz += 1) {
          for (let ix = minX; ix <= maxX; ix += 1) {
            const px = ix * cell - WORLD_SIZE / 2 - a.x;
            const pz = iz * cell - WORLD_SIZE / 2 - a.z;
            const t = clamp((px * dx + pz * dz) / lengthSquared, 0, 1);
            const distance = Math.hypot(px - dx * t, pz - dz * t);
            if (distance < ROAD_FIELD_REACH) visit(iz * resolution + ix, distance, lerp(a.y, b.y, t), road);
          }
        }
      }
    }
  }
}
