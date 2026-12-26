// Carpentry shared by every landmark: houses, signs, lamp posts, fences and market clutter.

const TIMBER = '#6b3f35';
const TIMBER_DARK = '#4a2b33';
const PLASTER = '#f8e3bf';
const STONE = '#9a8fa8';
const WINDOW_GLOW = '#ff8632';
const SIGN_FONT = '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", "Heiti SC", sans-serif';

/** Hand-lettered signboard drawn on a canvas; `vertical` stacks the characters. */
function createSign(text, { width, height, background = '#fff1d0', ink = '#7a2f2a', vertical = false, glow = 0.35 }) {
  const canvas = document.createElement('canvas');
  const scale = 256 / Math.max(width, height);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const pen = canvas.getContext('2d');
  pen.fillStyle = background;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.strokeStyle = ink;
  pen.lineWidth = 9;
  pen.strokeRect(9, 9, canvas.width - 18, canvas.height - 18);
  pen.fillStyle = ink;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const letters = [...text];
  const across = vertical ? 1 : letters.length;
  const down = vertical ? letters.length : 1;
  const size = Math.min((canvas.width / across) * 0.84, (canvas.height / down) * 0.82);
  pen.font = `900 ${size}px ${SIGN_FONT}`;
  letters.forEach((letter, index) => {
    const column = vertical ? 0.5 : (index + 0.5) / letters.length;
    const row = vertical ? (index + 0.5) / letters.length : 0.53;
    pen.fillText(letter, canvas.width * (vertical ? 0.5 : 0.06 + column * 0.88), canvas.height * (vertical ? 0.04 + row * 0.92 : row));
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new THREE.MeshToonMaterial({ map, gradientMap: TOON_RAMP, emissiveMap: map, emissive: new THREE.Color(glow, glow * 0.86, glow * 0.66) });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  sign.castShadow = true;
  return sign;
}

class BuildingKit {
  constructor({ scene, collision, lanterns, props, material }) {
    this.scene = scene;
    this.collision = collision;
    this.lanterns = lanterns;
    this.props = props;
    this.material = material;
    this.builder = new MeshBuilder();
    this.chimneys = [];
  }

  groundAt(x, z) {
    return this.collision.terrain.heightAt(x, z);
  }

  /** Turns a local offset at a spot and heading into world coordinates. */
  place(x, z, yaw, localX, localZ) {
    return [x + localX * Math.cos(yaw) + localZ * Math.sin(yaw), z - localX * Math.sin(yaw) + localZ * Math.cos(yaw)];
  }

  addSign(text, x, y, z, yaw, options) {
    const sign = createSign(text, options);
    sign.position.set(x, y, z);
    sign.rotation.y = yaw;
    this.scene.add(sign);
    return sign;
  }

  /** A timber-framed house with lit lattice windows, a cloth door curtain and stacked curved roofs. */
  house({ x, z, yaw, width, depth, floors = 1, wall = PLASTER, roof = '#d9583f', curtain = '#2f6f8f', chimney = false, y = this.groundAt(x, z) }) {
    const { builder } = this;
    const storey = 3.2;
    builder.at(x, y, z, yaw);
    builder.box(width + 0.7, 1.2, depth + 0.7, STONE, { y: -0.15 });
    for (let floor = 0; floor < floors; floor += 1) {
      const inset = floor * 1.1;
      const w = width - inset;
      const d = depth - inset;
      const base = 0.45 + floor * (storey + 0.55);
      builder.box(w, storey, d, wall, { y: base + storey / 2, shade: 0.22 });
      this.wainscot(w, d, base);
      for (const side of [-1, 1]) {
        for (const front of [-1, 1]) builder.box(0.32, storey, 0.32, TIMBER, { x: (side * w) / 2, y: base + storey / 2, z: (front * d) / 2 });
        builder.box(w + 0.2, 0.26, 0.22, TIMBER, { y: base + storey - 0.2, z: (side * d) / 2 });
        builder.box(w + 0.2, 0.2, 0.2, TIMBER, { y: base + 0.75, z: (side * d) / 2 });
        builder.box(0.2, 0.26, d + 0.2, TIMBER, { x: (side * w) / 2, y: base + storey - 0.2 });
        this.latticeWindow(0, base + 1.75, (side * d) / 2, side > 0 ? 0 : Math.PI, side > 0 && floor === 0 ? 0 : w * 0.5, 0.2 + floor * 0.12);
        this.latticeWindow((side * w) / 2, base + 1.75, 0, (side * Math.PI) / 2, d * 0.44, 0.3 + floor * 0.12);
        this.flowerBox((side * w) / 2 + side * 0.28, base + 0.98, 0, (side * Math.PI) / 2, d * 0.44);
      }
      this.eaveBrackets(w, d, base + storey - 0.12);
      const last = floor === floors - 1;
      builder.roof(w + 2.4, d + 2.6, last ? 2.3 + width * 0.09 : 1.5, roof, { y: base + storey, ridge: last ? 0.5 : 0.82, flick: 0.5 });
    }
    this.doorway(width, depth, curtain);
    if (chimney) {
      const top = 0.45 + floors * (storey + 0.55) + 3.4;
      builder.box(0.9, 3.2, 0.9, '#8b5f63', { x: width * 0.28, y: top - 1.6, z: -depth * 0.12 });
      builder.box(1.15, 0.3, 1.15, TIMBER_DARK, { x: width * 0.28, y: top, z: -depth * 0.12 });
      const [smokeX, smokeZ] = this.place(x, z, yaw, width * 0.28, -depth * 0.12);
      this.chimneys.push({ x: smokeX, y: y + top + 0.3, z: smokeZ, size: 1 });
    }
    for (const side of [-1, 1]) {
      const [lanternX, lanternZ] = this.place(x, z, yaw, side * width * 0.36, depth / 2 + 0.75);
      this.lanterns.hang(lanternX, y + 2.95, lanternZ, { size: 0.85, reach: 8, power: 0.8 });
    }
    this.collision.addBlock(x, z, width / 2 + 0.3, depth / 2 + 0.3, yaw, y + floors * 3.7 + 1.6, y + 2.5);
  }

  /** Weathered boards around the foot of a wall. */
  wainscot(width, depth, base) {
    const { builder } = this;
    for (const side of [-1, 1]) {
      builder.box(width - 0.3, 0.74, 0.1, '#a4714f', { y: base + 0.37, z: (side * depth) / 2 });
      builder.box(0.1, 0.74, depth - 0.3, '#a4714f', { x: (side * width) / 2, y: base + 0.37 });
      for (let seam = 1; seam < width / 0.9; seam += 1) builder.box(0.05, 0.74, 0.14, '#7d5240', { x: seam * 0.9 - width / 2, y: base + 0.37, z: (side * depth) / 2 });
    }
  }

  /** Short beam ends that carry the overhanging eaves. */
  eaveBrackets(width, depth, y) {
    const count = Math.round(width / 1.6);
    for (let index = 0; index <= count; index += 1) {
      for (const side of [-1, 1]) this.builder.box(0.18, 0.2, 0.95, TIMBER, { x: (index / count - 0.5) * width, y, z: side * (depth / 2 + 0.4), rx: side * 0.12 });
    }
  }

  flowerBox(x, y, z, ry, width) {
    const { builder } = this;
    builder.box(width, 0.24, 0.34, '#8a5236', { x, y, z, ry });
    const blooms = Math.round(width / 0.42);
    for (let bloom = 0; bloom < blooms; bloom += 1) {
      const along = ((bloom + 0.5) / blooms - 0.5) * width;
      const spot = { x: x + Math.cos(ry) * along, z: z - Math.sin(ry) * along };
      builder.leaf(0.2, 0.16, 0.2, '#4fa35c', { ...spot, y: y + 0.18 });
      builder.leaf(0.11, 0.1, 0.11, ['#ff8fb4', '#ffd36b', '#fff4ea'][bloom % 3], { ...spot, y: y + 0.33 });
    }
  }

  latticeWindow(x, y, z, ry, width, glow) {
    if (width <= 0) return;
    const { builder } = this;
    const out = 0.06;
    const nx = Math.sin(ry);
    const nz = Math.cos(ry);
    builder.box(width, 1.35, 0.1, WINDOW_GLOW, { x: x + nx * out, y, z: z + nz * out, ry, glow });
    builder.box(width + 0.2, 0.12, 0.2, TIMBER_DARK, { x: x + nx * out, y: y + 0.7, z: z + nz * out, ry });
    builder.box(width + 0.2, 0.12, 0.2, TIMBER_DARK, { x: x + nx * out, y: y - 0.7, z: z + nz * out, ry });
    const bars = Math.max(2, Math.round(width / 0.75));
    for (let index = 0; index <= bars; index += 1) {
      const along = (index / bars - 0.5) * width;
      builder.box(0.09, 1.35, 0.16, TIMBER_DARK, { x: x + nx * out + nz * along, y, z: z + nz * out - nx * along, ry });
    }
  }

  doorway(width, depth, curtain) {
    const { builder } = this;
    const front = depth / 2 + 0.05;
    builder.box(2.3, 2.5, 0.12, '#ff8e3c', { y: 1.65, z: front, glow: 0.15 });
    builder.box(0.22, 2.7, 0.3, TIMBER_DARK, { x: -1.2, y: 1.7, z: front + 0.05 });
    builder.box(0.22, 2.7, 0.3, TIMBER_DARK, { x: 1.2, y: 1.7, z: front + 0.05 });
    for (let strip = -1; strip <= 1; strip += 1) builder.box(0.68, 0.95, 0.06, curtain, { x: strip * 0.74, y: 2.45, z: front + 0.22 });
    builder.box(2.8, 0.2, 1.1, STONE, { y: 0.3, z: front + 0.6 });
    for (const side of [-1, 1]) {
      builder.tube(0.36, 0.26, 0.42, '#b8693f', { x: side * width * 0.42, y: 0.36, z: front + 0.62, sides: 9 });
      builder.foliage(0.44, 0.5, 0.44, '#4fa36a', { x: side * width * 0.42, y: 0.92, z: front + 0.62 });
    }
  }

  /** A roadside lamp: a leaning timber post with one paper lantern. */
  lampPost(x, z, yaw) {
    const y = this.groundAt(x, z);
    this.builder.at(x, y, z, yaw);
    this.builder.tube(0.09, 0.14, 3.5, TIMBER, { y: 1.75, sides: 6 });
    this.builder.box(0.12, 0.12, 1.25, TIMBER, { y: 3.4, z: 0.45 });
    this.builder.bar([0, 2.8, 0], [0, 3.38, 0.62], 0.05, TIMBER_DARK);
    this.builder.pebble(0.34, 0.2, 0.34, STONE, { y: 0.06 });
    const [lanternX, lanternZ] = this.place(x, z, yaw, 0, 0.95);
    this.lanterns.hang(lanternX, y + 2.75, lanternZ, { size: 0.95, reach: 11.5 });
    this.collision.addPost(x, z, 0.18, y + 3.4, { seeThrough: true });
  }

  fence(points, color = '#8a5a44') {
    for (let index = 1; index < points.length; index += 1) {
      const [ax, az] = points[index - 1];
      const [bx, bz] = points[index];
      const posts = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2.4));
      for (let post = 0; post < posts; post += 1) {
        const from = [lerp(ax, bx, post / posts), lerp(az, bz, post / posts)];
        const to = [lerp(ax, bx, (post + 1) / posts), lerp(az, bz, (post + 1) / posts)];
        const fromY = this.collision.surfaceAt(from[0], from[1]);
        const toY = this.collision.surfaceAt(to[0], to[1]);
        this.builder.at(0, 0, 0);
        this.builder.box(0.18, 1.15, 0.18, color, { x: from[0], y: fromY + 0.5, z: from[1] });
        for (const rail of [0.45, 0.88]) this.builder.bar([from[0], fromY + rail, from[1]], [to[0], toY + rail, to[1]], 0.055, color);
      }
    }
  }

  finish() {
    this.scene.add(this.builder.toMesh(this.material));
    this.builder = new MeshBuilder();
  }
}
