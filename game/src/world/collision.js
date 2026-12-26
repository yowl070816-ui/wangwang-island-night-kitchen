// What stops you and what holds you up: trunks, walls, piers, decks and terrace steps.

const COLLISION_CELL = 12;
const STEP_REACH = 0.75;

/** The level push that frees a round body from an upright box, or nothing when they do not touch. */
function pushFromBox(body, radius, box) {
  const dx = body.x - box.x;
  const dz = body.z - box.z;
  const localX = dx * box.cos - dz * box.sin;
  const localZ = dx * box.sin + dz * box.cos;
  const gapX = Math.abs(localX) - box.halfWidth;
  const gapZ = Math.abs(localZ) - box.halfDepth;
  if (gapX >= radius || gapZ >= radius) return null;
  const moveX = gapX > gapZ ? (localX < 0 ? -1 : 1) * (radius - gapX) : 0;
  const moveZ = gapX > gapZ ? 0 : (localZ < 0 ? -1 : 1) * (radius - gapZ);
  return { x: moveX * box.cos + moveZ * box.sin, z: -moveX * box.sin + moveZ * box.cos };
}

function pushFromPost(body, radius, post) {
  const dx = body.x - post.x;
  const dz = body.z - post.z;
  const distance = Math.hypot(dx, dz) || 0.001;
  const overlap = radius + post.radius - distance;
  return overlap > 0 ? { x: (dx / distance) * overlap, z: (dz / distance) * overlap } : null;
}

class CollisionWorld {
  constructor(terrain) {
    this.terrain = terrain;
    this.cells = new Map();
    this.platforms = [];
    this.reliefs = [];
  }

  cellKey(x, z) {
    return Math.floor(x / COLLISION_CELL) * 4096 + Math.floor(z / COLLISION_CELL);
  }

  insert(solid, reach) {
    for (let x = solid.x - reach; x < solid.x + reach + COLLISION_CELL; x += COLLISION_CELL) {
      for (let z = solid.z - reach; z < solid.z + reach + COLLISION_CELL; z += COLLISION_CELL) {
        const key = this.cellKey(x, z);
        if (!this.cells.has(key)) this.cells.set(key, new Set());
        this.cells.get(key).add(solid);
      }
    }
  }

  /** A round trunk or pillar; the camera ignores it if `seeThrough`, the cart shoulders past it if it `yields`. */
  addPost(x, z, radius, top, { seeThrough = false, yields = false } = {}) {
    this.insert({ x, z, radius, top, seeThrough, yields }, radius + 2);
  }

  /** A walled box; from the `eaves` height up its roof overhangs, which only the camera cares about. */
  addBlock(x, z, halfWidth, halfDepth, yaw, top, eaves = Infinity) {
    this.insert({ x, z, halfWidth, halfDepth, sin: Math.sin(yaw), cos: Math.cos(yaw), top, eaves }, Math.hypot(halfWidth, halfDepth) + 2);
  }

  /** A walkable floor; `rise` tilts it along its own depth, making it a ramp. */
  addPlatform(x, z, halfWidth, halfDepth, yaw, height, rise = 0) {
    this.platforms.push({ x, z, halfWidth, halfDepth, sin: Math.sin(yaw), cos: Math.cos(yaw), height, rise });
  }

  /** A sculpted height function layered over the terrain, used by the rice terraces. */
  addRelief(heightAt) {
    this.reliefs.push(heightAt);
  }

  /** The highest surface that feet at `feet` could be standing on or step up to. */
  surfaceAt(x, z, feet = Infinity) {
    let surface = this.terrain.heightAt(x, z);
    for (const relief of this.reliefs) surface = Math.max(surface, relief(x, z));
    for (const platform of this.platforms) {
      const dx = x - platform.x;
      const dz = z - platform.z;
      const localX = dx * platform.cos - dz * platform.sin;
      const localZ = dx * platform.sin + dz * platform.cos;
      if (Math.abs(localX) > platform.halfWidth || Math.abs(localZ) > platform.halfDepth) continue;
      const height = platform.height + (platform.rise * localZ) / platform.halfDepth;
      if (height <= feet + STEP_REACH) surface = Math.max(surface, height);
    }
    return surface;
  }

  /** How many bendable stalks a round body is pressing against. */
  countYielding(x, z, radius) {
    let count = 0;
    for (const solid of this.cells.get(this.cellKey(x, z)) ?? []) if (solid.yields && Math.hypot(solid.x - x, solid.z - z) < radius) count += 1;
    return count;
  }

  /** Pushes a round body out of every solid it overlaps; returns the push so vehicles can feel it. */
  pushOut(body, radius, feet, isHeavy = false) {
    let pushX = 0;
    let pushZ = 0;
    const solids = this.cells.get(this.cellKey(body.x, body.z));
    if (!solids) return { x: 0, z: 0 };
    for (const solid of solids) {
      if (feet > solid.top || (isHeavy && solid.yields)) continue;
      const push = solid.radius === undefined ? pushFromBox(body, radius, solid) : pushFromPost(body, radius, solid);
      if (!push) continue;
      body.x += push.x;
      body.z += push.z;
      pushX += push.x;
      pushZ += push.z;
    }
    return { x: pushX, z: pushZ };
  }

  /** True when a point sits inside ground or a wall, so the camera has to stay in front of it. */
  isInsideSolid(x, y, z) {
    if (y < this.surfaceAt(x, z, y) + 0.35) return true;
    const solids = this.cells.get(this.cellKey(x, z));
    if (!solids) return false;
    for (const solid of solids) {
      if (y > solid.top || solid.seeThrough) continue;
      const dx = x - solid.x;
      const dz = z - solid.z;
      if (solid.radius !== undefined) {
        if (Math.hypot(dx, dz) < solid.radius + 0.2) return true;
      } else {
        const margin = y > solid.eaves ? 1.7 : 0.35;
        if (Math.abs(dx * solid.cos - dz * solid.sin) < solid.halfWidth + margin && Math.abs(dx * solid.sin + dz * solid.cos) < solid.halfDepth + margin) return true;
      }
    }
    return false;
  }
}
