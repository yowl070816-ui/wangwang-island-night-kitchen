// Wayfinding in the world itself: a chevron ribbon on the road and beams of light over the goal.

const RIBBON_MAX_NODES = 900;
const WALKING_TRAIL_COST = 1.1;
const DRIVING_TRAIL_COST = 9;

class RouteRibbon {
  constructor(scene, collision) {
    this.collision = collision;
    this.positions = new THREE.BufferAttribute(new Float32Array(RIBBON_MAX_NODES * 6), 3);
    this.sides = new THREE.BufferAttribute(new Float32Array(RIBBON_MAX_NODES * 6), 3);
    this.travel = new THREE.BufferAttribute(new Float32Array(RIBBON_MAX_NODES * 4), 2);
    const indices = [];
    for (let node = 0; node < RIBBON_MAX_NODES - 1; node += 1) {
      const a = node * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', this.positions);
    this.geometry.setAttribute('side', this.sides);
    this.geometry.setAttribute('travel', this.travel);
    this.geometry.setIndex(indices);
    this.uniforms = { uTime: ISLAND_UNIFORMS.uTime, uColor: { value: new THREE.Color('#ffb81f') } };
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        attribute vec3 side;
        attribute vec2 travel;
        varying vec2 vTravel;
        varying float vFar;
        void main() {
          float eye = distance(cameraPosition, position);
          float halfWidth = max(1.15, eye * 0.0075);
          vTravel = travel;
          vFar = smoothstep(60.0, 130.0, eye);
          vec4 view = viewMatrix * vec4(position + side * halfWidth + vec3(0.0, 0.1 + eye * 0.0035, 0.0), 1.0);
          gl_Position = projectionMatrix * view;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uTime;
        varying vec2 vTravel;
        varying float vFar;
        void main() {
          float across = abs(vTravel.x);
          float arrow = fract((vTravel.y + across * 1.1) / 3.2 - uTime * 0.9);
          float chevron = smoothstep(0.0, 0.05, arrow) * smoothstep(0.42, 0.37, arrow);
          float shape = mix(chevron, 0.9, vFar) * smoothstep(1.0, 0.94, across);
          float core = mix(smoothstep(0.05, 0.1, arrow) * smoothstep(0.37, 0.31, arrow), 1.0, vFar) * smoothstep(0.88, 0.8, across);
          float fade = smoothstep(1.5, 5.0, vTravel.y);
          float alpha = shape * fade * 0.95;
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(mix(vec3(0.5, 0.1, 0.02), uColor * 1.3, core), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1);
    this.mesh.renderOrder = 7;
    scene.add(this.mesh);
  }

  /** Lays the ribbon along a list of points, each {x, z}. */
  lay(points) {
    const count = Math.min(points.length, RIBBON_MAX_NODES);
    let travelled = 0;
    for (let index = 0; index < count; index += 1) {
      const point = points[index];
      const before = points[Math.max(0, index - 1)];
      const after = points[Math.min(count - 1, index + 1)];
      const length = Math.hypot(after.x - before.x, after.z - before.z) || 1;
      const sideX = -(after.z - before.z) / length;
      const sideZ = (after.x - before.x) / length;
      if (index > 0) travelled += Math.hypot(point.x - before.x, point.z - before.z);
      const height = this.collision.surfaceAt(point.x, point.z);
      this.positions.setXYZ(index * 2, point.x, height, point.z);
      this.positions.setXYZ(index * 2 + 1, point.x, height, point.z);
      this.sides.setXYZ(index * 2, sideX, 0, sideZ);
      this.sides.setXYZ(index * 2 + 1, -sideX, 0, -sideZ);
      this.travel.setXY(index * 2, 1, travelled);
      this.travel.setXY(index * 2 + 1, -1, travelled);
    }
    this.geometry.setDrawRange(0, Math.max(0, count - 1) * 6);
    this.positions.needsUpdate = true;
    this.sides.needsUpdate = true;
    this.travel.needsUpdate = true;
  }
}

/** A soft pillar of light with a ground ring, visible across the island. */
class Beacon {
  constructor(scene, color, { height = 46, radius = 1.3 } = {}) {
    this.uniforms = { uTime: ISLAND_UNIFORMS.uTime, uColor: { value: new THREE.Color(color) } };
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying float vDistance;
        void main() {
          vUv = uv;
          vec4 view = modelViewMatrix * vec4(position, 1.0);
          vDistance = -view.z;
          gl_Position = projectionMatrix * view;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uTime;
        varying vec2 vUv;
        varying float vDistance;
        void main() {
          float rise = 0.75 + 0.25 * sin(vUv.y * 40.0 - uTime * 5.0);
          gl_FragColor = vec4(uColor * pow(1.0 - vUv.y, 2.4) * rise * mix(0.06, 0.55, smoothstep(9.0, 34.0, vDistance)), 1.0);
        }
      `,
      transparent: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.group = new THREE.Group();
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.5, radius, height, 18, 1, true).translate(0, height / 2, 0), material);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.92, radius * 1.16, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
    this.ring.position.y = 0.16;
    this.group.add(pillar, this.ring);
    this.group.traverse((part) => part.layers.set(1));
    this.group.visible = false;
    scene.add(this.group);
  }

  showAt(x, y, z) {
    this.group.position.set(x, y, z);
    this.group.visible = true;
  }

  hide() {
    this.group.visible = false;
  }

  update(time) {
    this.ring.scale.setScalar(1 + Math.sin(time * 3.2) * 0.1);
  }
}

/** Keeps the shortest route from the traveller to the current goal, for the road and both maps. */
class Navigator {
  constructor(scene, collision) {
    this.collision = collision;
    this.roads = collision.terrain.roads;
    this.ribbon = new RouteRibbon(scene, collision);
    this.points = [];
    this.goal = null;
    this.trailCost = WALKING_TRAIL_COST;
    this.refresh = 0;
    this.distance = 0;
  }

  /** Heads for a new goal, or none. Wheels keep to the road while paws may take the steep trails. */
  setGoal(goal, driving = false) {
    const trailCost = driving ? DRIVING_TRAIL_COST : WALKING_TRAIL_COST;
    const isSame = goal && this.goal && Math.hypot(goal.x - this.goal.x, goal.z - this.goal.z) < 0.5 && trailCost === this.trailCost;
    if (isSame) return;
    this.goal = goal;
    this.trailCost = trailCost;
    this.refresh = 0;
  }

  update(position, dt) {
    this.ribbon.mesh.visible = Boolean(this.goal);
    if (!this.goal) {
      this.points = [];
      return;
    }
    this.refresh -= dt;
    if (this.refresh > 0) return;
    this.refresh = 0.4;
    this.points = this.plan(position, this.goal, this.trailCost);
    this.distance = RoadNetwork.routeLength(this.points);
    this.ribbon.lay(this.points);
  }

  plan(from, goal, trailCost = DRIVING_TRAIL_COST) {
    const direct = Math.hypot(goal.x - from.x, goal.z - from.z);
    if (direct < 26) {
      const line = this.straightLine(from, goal, direct);
      if (line.every((point) => this.collision.surfaceAt(point.x, point.z) > 0.4)) return line;
    }
    const route = this.roads.findRoute(from.x, from.z, goal.x, goal.z, trailCost);
    while (route.length > 2 && Math.hypot(route[1].x - from.x, route[1].z - from.z) < Math.hypot(route[0].x - route[1].x, route[0].z - route[1].z) + 1.5) route.shift();
    const last = route[route.length - 1];
    const tail = this.straightLine(last, goal, Math.hypot(goal.x - last.x, goal.z - last.z)).slice(1);
    return [{ x: from.x, z: from.z }, ...route, ...tail];
  }

  straightLine(from, to, length) {
    const steps = Math.max(1, Math.ceil(length / 2.5));
    return Array.from({ length: steps + 1 }, (_, index) => ({ x: lerp(from.x, to.x, index / steps), z: lerp(from.z, to.z, index / steps) }));
  }
}
