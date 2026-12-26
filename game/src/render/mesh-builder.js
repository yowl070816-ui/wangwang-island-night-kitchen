// Merges many small coloured shapes into one mesh, so a whole village costs a single draw call.

const UNIT_SHAPES = {
  box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(),
  ball: new THREE.SphereGeometry(1, 18, 13).toNonIndexed(),
  bead: new THREE.SphereGeometry(1, 10, 7).toNonIndexed(),
  pebble: new THREE.IcosahedronGeometry(1, 1),
  leaf: new THREE.IcosahedronGeometry(1, 0),
};
UNIT_SHAPES.pebble.computeVertexNormals();

/** A lumpy crown of leaves: few triangles, but shaded as one round mass, dark below and sunlit on top. */
UNIT_SHAPES.foliage = (() => {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const { position, normal } = geometry.attributes;
  const tint = new Float32Array(position.count);
  const point = new THREE.Vector3();
  for (let index = 0; index < position.count; index += 1) {
    point.fromBufferAttribute(position, index).normalize();
    const lump = 1 + 0.16 * Math.sin(point.x * 5.1 + point.z * 3.7) * Math.cos(point.y * 4.3 + point.x * 2.9);
    normal.setXYZ(index, point.x, point.y, point.z);
    tint[index] = 0.9 + 0.24 * point.y;
    position.setXYZ(index, point.x * lump, point.y * lump, point.z * lump);
  }
  geometry.setAttribute('tint', new THREE.BufferAttribute(tint, 1));
  return geometry;
})();

/** One palm frond along +x: a folded, saw-edged blade that arches up and droops, visible from both sides. */
UNIT_SHAPES.frond = (() => {
  const joints = 5;
  const spine = (t) => [t * 0.94, 0.3 * Math.sin(t * 2.3) - 0.62 * t * t, 0];
  const edge = (t, side, notch) => {
    const [x, y] = spine(t);
    const width = 0.2 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)), 0.7) * notch;
    return [x + 0.05, y - width * 0.45, side * width];
  };
  const positions = [];
  const tint = [];
  for (let joint = 0; joint < joints; joint += 1) {
    const near = joint / joints;
    const far = (joint + 1) / joints;
    for (const side of [-1, 1]) {
      const quad = [spine(near), edge(near, side, 0.55), edge(far, side, 1.15), spine(far)];
      for (const corner of side > 0 ? [0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0] : [2, 1, 0, 3, 2, 0, 0, 1, 2, 0, 2, 3]) {
        positions.push(...quad[corner]);
        tint.push(0.8 + 0.35 * (corner < 2 ? near : far));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 1));
  geometry.computeVertexNormals();
  return geometry;
})();

/** One tier of a fir: a cone whose hem is pulled into drooping points. */
UNIT_SHAPES.bough = (() => {
  const points = 16;
  const hem = (index) => {
    const isTip = index % 2 === 0;
    const angle = (index / points) * TAU;
    const radius = isTip ? 1 : 0.74;
    return [Math.cos(angle) * radius, isTip ? -0.12 : 0.06, Math.sin(angle) * radius];
  };
  const positions = [];
  const tint = [];
  for (let index = 0; index < points; index += 1) {
    positions.push(0, 1, 0, ...hem(index + 1), ...hem(index), 0, 0.12, 0, ...hem(index), ...hem(index + 1));
    tint.push(1.16, 0.94, 0.94, 0.6, 0.6, 0.6);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 1));
  geometry.computeVertexNormals();
  return geometry;
})();

/** The outline of a hipped roof at height `t`: it sweeps up toward the ridge and flicks out at the corners. */
function createRoofRing(width, depth, height, { ridge = 0.45, flick = 0.35 } = {}) {
  return (t) => {
    const halfWidth = lerp(width / 2, (width / 2) * ridge, t);
    const halfDepth = lerp(depth / 2, 0.08, t);
    const y = height * Math.pow(t, 1.45);
    const corner = y + flick * Math.pow(1 - t, 3);
    return [
      [-halfWidth, corner, -halfDepth], [0, y, -halfDepth], [halfWidth, corner, -halfDepth], [halfWidth, y, 0],
      [halfWidth, corner, halfDepth], [0, y, halfDepth], [-halfWidth, corner, halfDepth], [-halfWidth, y, 0],
    ];
  };
}

/** The roof shell itself, laid in courses of tiles that alternate in tone. */
function createRoofGeometry(ring, layers) {
  const positions = [];
  const tint = [];
  let tone = 1;
  const face = (...points) => points.forEach((point) => {
    positions.push(...point);
    tint.push(tone);
  });
  for (let layer = 0; layer < layers; layer += 1) {
    const low = ring(layer / layers);
    const high = ring((layer + 1) / layers);
    tone = (layer % 2 ? 0.86 : 1.02) + (layer / layers) * 0.1;
    for (let side = 0; side < 8; side += 1) {
      const next = (side + 1) % 8;
      face(low[side], high[side], low[next]);
      face(low[next], high[side], high[next]);
    }
  }
  const eave = ring(0);
  tone = 0.55;
  for (let side = 0; side < 8; side += 1) face([0, -0.12, 0], eave[side], eave[(side + 1) % 8]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 1));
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
    const { position, normal, tint: tones, color: paint } = geometry.attributes;
    this.color.set(color);
    for (let index = 0; index < position.count; index += 1) {
      vector.fromBufferAttribute(position, index);
      const tint = (tones ? tones.getX(index) : 1) - shade * clamp(0.5 - vector.y, 0, 1);
      vector.applyMatrix4(matrix);
      this.positions.push(vector.x, vector.y, vector.z);
      vector.fromBufferAttribute(normal, index).applyMatrix3(normalMatrix).normalize();
      this.normals.push(vector.x, vector.y, vector.z);
      if (paint) this.colors.push(this.color.r * paint.getX(index), this.color.g * paint.getY(index), this.color.b * paint.getZ(index));
      else this.colors.push(this.color.r * tint, this.color.g * tint, this.color.b * tint);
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

  /** A model from Blender; `dye` multiplies its own colours, for cloth sculpted in white. */
  sculpt(name, dye = '#ffffff', options = {}) {
    return this.add(getSculpt(name), dye, options);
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

  foliage(radiusX, radiusY, radiusZ, color, options = {}) {
    return this.add(UNIT_SHAPES.foliage, color, { ...options, sx: radiusX, sy: radiusY, sz: radiusZ });
  }

  frond(length, color, options = {}) {
    return this.add(UNIT_SHAPES.frond, color, { ...options, sx: length, sy: length, sz: length });
  }

  bough(radius, height, color, options = {}) {
    return this.add(UNIT_SHAPES.bough, color, { ...options, sx: radius, sy: height, sz: radius });
  }

  tube(radiusTop, radiusBottom, height, color, { sides = 10, smooth = false, open = false, ...options } = {}) {
    const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, sides, 1, open).toNonIndexed();
    if (!smooth) geometry.computeVertexNormals();
    return this.add(geometry, color, options);
  }

  torus(radius, thickness, color, { sides = 20, round = 8, arc = TAU, ...options } = {}) {
    return this.add(new THREE.TorusGeometry(radius, thickness, round, sides, arc).toNonIndexed(), color, options);
  }

  /** Tiled roof with raised hips, a thick eave and a pale ridge beam. */
  roof(width, depth, height, color, { ridge = 0.45, flick, layers = 6, ...options } = {}) {
    const { x = 0, y = 0, z = 0 } = options;
    const ring = createRoofRing(width, depth, height, { ridge, flick });
    this.add(createRoofGeometry(ring, layers), color, options);
    const trim = new THREE.Color(color).multiplyScalar(0.62);
    const thickness = clamp(width * 0.013, 0.035, 0.13);
    const at = ([px, py, pz]) => [x + px, y + py + thickness * 0.4, z + pz];
    const eave = ring(0);
    for (let side = 0; side < 8; side += 1) this.bar(at(eave[side]), at(eave[(side + 1) % 8]), thickness, trim, { sides: 5, open: true });
    const joints = 3;
    for (const corner of [0, 2, 4, 6]) {
      for (let joint = 0; joint < joints; joint += 1) this.bar(at(ring(joint / joints)[corner]), at(ring((joint + 1) / joints)[corner]), thickness, trim, { sides: 5, open: true });
      if (width > 5) this.leaf(thickness * 1.35, thickness * 1.6, thickness * 1.35, '#ffd166', { x: x + eave[corner][0], y: y + eave[corner][1] + thickness, z: z + eave[corner][2] });
    }
    const beam = width * ridge + 0.4;
    this.box(beam, 0.22, 0.32, '#fff0d2', { x, y: y + height, z });
    if (width > 5) for (const side of [-1, 1]) this.box(0.3, 0.5, 0.36, '#fff0d2', { x: x + (side * beam) / 2, y: y + height + 0.16, z, rz: -side * 0.35 });
    return this;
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
