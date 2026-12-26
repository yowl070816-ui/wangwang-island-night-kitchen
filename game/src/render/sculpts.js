// Unpacks the models sculpted in Blender (art/island_models.py) into geometry that MeshBuilder can place.

const SCULPTS = new Map();

function unpackNumbers(text, ArrayType) {
  const bytes = Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
  return new ArrayType(bytes.buffer);
}

/** Geometry with position, normal and a linear `color` whose shading was baked by ray casting. */
function getSculpt(name) {
  if (SCULPTS.has(name)) return SCULPTS.get(name);
  const { size, points, normals, colors, faces } = SCULPT_DATA[name];
  const color = new THREE.Color();
  const linear = Float32Array.from({ length: 256 }, (_, level) => color.setRGB(level / 255, 0, 0, THREE.SRGBColorSpace).r);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(unpackNumbers(points, Int16Array), (value) => (value / 32767) * size), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(unpackNumbers(normals, Int8Array), (value) => value / 127), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(unpackNumbers(colors, Uint8Array), (level) => linear[level]), 3));
  geometry.setIndex(new THREE.BufferAttribute(unpackNumbers(faces, Uint16Array), 1));
  SCULPTS.set(name, geometry.toNonIndexed());
  return SCULPTS.get(name);
}
