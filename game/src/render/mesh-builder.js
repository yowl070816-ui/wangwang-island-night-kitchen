// Merges many small coloured shapes into one mesh, so a whole village costs a single draw call.

const UNIT_SHAPES = {
  box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(),
  ball: new THREE.SphereGeometry(1, 18, 13).toNonIndexed(),
  bead: new THREE.SphereGeometry(1, 10, 7).toNonIndexed(),
  pebble: new THREE.IcosahedronGeometry(1, 1),
  leaf: new THREE.IcosahedronGeometry(1, 0),
};
UNIT_SHAPES.pebble.computeVertexNormals();

/** A hipped roof shell that sweeps up toward its ridge and flicks out at the four corners. */
function createRoofGeometry(width, depth, height, { ridge = 0.45, flick = 0.35, layers = 5 } = {}) {
  const ring = (t) => {
    const halfWidth = lerp(width / 2, (width / 2) * ridge, t);
    const halfDepth = lerp(depth / 2, 0.08, t);
    const y = height * Math.pow(t, 1.45);
    const corner = y + flick * Math.pow(1 - t, 3);
    return [
      [-halfWidth, corner, -halfDepth], [0, y, -halfDepth], [halfWidth, corner, -halfDepth], [halfWidth, y, 0],
      [halfWidth, corner, halfDepth], [0, y, halfDepth], [-halfWidth, corner, halfDepth], [-halfWidth, y, 0],
    ];
  };
  const positions = [];
  const face = (...points) => points.forEach((point) => positions.push(...point));
  for (let layer = 0; layer < layers; layer += 1) {
    const low = ring(layer / layers);
    const high = ring((layer + 1) / layers);
    for (let side = 0; side < 8; side += 1) {
      const next = (side + 1) % 8;
      face(low[side], high[side], low[next]);
      face(low[next], high[side], high[next]);
    }
  }
  const eave = ring(0);
  for (let side = 0; side < 8; side += 1) face([0, -0.12, 0], eave[side], eave[(side + 1) % 8]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

class MeshBuilder {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.colors = [];
    this.glows = [];
    this.frame = new THREE.Matrix4();
    this.color = new THREE.Color();
  }

  /** Places everything added afterwards relative to this spot and heading. */
  at(x, y, z, yaw = 0, scale = 1) {
    this.frame.makeRotationY(yaw).scale(MeshBuilder.vector.setScalar(scale)).setPosition(x, y, z);
    return this;
  }

  /** Adds any geometry; `glow` in 0..1 makes it light up once the night reaches that value. */
  add(geometry, color, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, glow = 0, shade = 0 } = {}) {
    const { matrix, normalMatrix, vector, euler, quaternion } = MeshBuilder;
    matrix.compose(new THREE.Vector3(x, y, z), quaternion.setFromEuler(euler.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)).premultiply(this.frame);
    normalMatrix.getNormalMatrix(matrix);
    const position = geometry.attributes.position;
    const normal = geometry.attributes.normal;
    this.color.set(color);
    for (let index = 0; index < position.count; index += 1) {
      vector.fromBufferAttribute(position, index);
      const tint = 1 - shade * clamp(0.5 - vector.y, 0, 1);
      vector.applyMatrix4(matrix);
      this.positions.push(vector.x, vector.y, vector.z);
      vector.fromBufferAttribute(normal, index).applyMatrix3(normalMatrix).normalize();
      this.normals.push(vector.x, vector.y, vector.z);
      this.colors.push(this.color.r * tint, this.color.g * tint, this.color.b * tint);
      this.glows.push(glow);
    }
    return this;
  }

  box(width, height, depth, color, options = {}) {
    return this.add(UNIT_SHAPES.box, color, { ...options, sx: width, sy: height, sz: depth });
  }

  ball(radiusX, radiusY, radiusZ, color, options = {}) {
    return this.add(UNIT_SHAPES.ball, color, { ...options, sx: radiusX, sy: radiusY, sz: radiusZ });
  }

  /** A coarser ball for small things that appear by the hundred. */
  bead(radiusX, radiusY, radiusZ, color, options = {}) {
    return this.add(UNIT_SHAPES.bead, color, { ...options, sx: radiusX, sy: radiusY, sz: radiusZ });
  }

  /** The coarsest lump: foliage sprays seen in bulk. */
  leaf(radiusX, radiusY, radiusZ, color, options = {}) {
    return this.add(UNIT_SHAPES.leaf, color, { ...options, sx: radiusX, sy: radiusY, sz: radiusZ });
  }

  pebble(radiusX, radiusY, radiusZ, color, options = {}) {
    return this.add(UNIT_SHAPES.pebble, color, { ...options, sx: radiusX, sy: radiusY, sz: radiusZ });
  }

  tube(radiusTop, radiusBottom, height, color, { sides = 10, smooth = false, open = false, ...options } = {}) {
    const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, sides, 1, open).toNonIndexed();
    if (!smooth) geometry.computeVertexNormals();
    return this.add(geometry, color, options);
  }

  torus(radius, thickness, color, { sides = 20, arc = TAU, ...options } = {}) {
    return this.add(new THREE.TorusGeometry(radius, thickness, 8, sides, arc).toNonIndexed(), color, options);
  }

  roof(width, depth, height, color, { ridge, flick, ...options } = {}) {
    const { x = 0, y = 0, z = 0, ry = 0 } = options;
    this.add(createRoofGeometry(width, depth, height, { ridge, flick }), color, options);
    return this.box(width * (ridge ?? 0.45) + 0.5, 0.26, 0.36, '#fff0d2', { x, y: y + height, z, ry });
  }

  /** A round bar between two points, for ropes, rails, limbs and rafters. */
  bar(from, to, radius, color, options = {}) {
    const start = new THREE.Vector3(...from);
    const end = new THREE.Vector3(...to);
    const direction = end.clone().sub(start);
    const length = direction.length();
    const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
    const middle = start.add(end).multiplyScalar(0.5);
    return this.tube(radius, radius, length, color, { sides: 6, ...options, x: middle.x, y: middle.y, z: middle.z, rx: turn.x, ry: turn.y, rz: turn.z });
  }

  toGeometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('glow', new THREE.Float32BufferAttribute(this.glows, 1));
    return geometry;
  }

  toMesh(material) {
    const mesh = new THREE.Mesh(this.toGeometry(), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

MeshBuilder.vector = new THREE.Vector3();
MeshBuilder.matrix = new THREE.Matrix4();
MeshBuilder.normalMatrix = new THREE.Matrix3();
MeshBuilder.euler = new THREE.Euler();
MeshBuilder.quaternion = new THREE.Quaternion();
