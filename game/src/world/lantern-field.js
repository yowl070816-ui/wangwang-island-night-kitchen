// Hundreds of paper lanterns drawn as one instanced mesh, their light baked into a single island map.

const LANTERN_MAP_RESOLUTION = 1024;

function createLanternGeometry() {
  const paper = new MeshBuilder();
  paper.bead(0.42, 0.46, 0.42, '#ff7628', { glow: 0.12 });
  paper.tube(0.2, 0.24, 0.12, '#5b2f2c', { y: 0.45, sides: 8 });
  paper.tube(0.24, 0.2, 0.12, '#5b2f2c', { y: -0.45, sides: 8 });
  paper.tube(0.05, 0.02, 0.36, '#e0533d', { y: -0.68, sides: 5 });
  return paper.toGeometry();
}

class LanternField {
  constructor() {
    this.lanterns = [];
  }

  /** Hangs one lantern. `reach` is how far its pool of light spreads over the ground. */
  hang(x, y, z, { size = 1, tint = '#ffffff', reach = 8, power = 1 } = {}) {
    this.lanterns.push({ x, y, z, size, tint, reach, power });
  }

  /** A sagging string of small lanterns between two points. */
  hangString(from, to, count, { sag = 1.2, tints = ['#ffffff'], reach = 7, size = 0.72 } = {}) {
    for (let index = 0; index < count; index += 1) {
      const t = (index + 0.5) / count;
      const drop = Math.sin(Math.PI * t) * sag;
      this.hang(lerp(from[0], to[0], t), lerp(from[1], to[1], t) - drop - 0.4, lerp(from[2], to[2], t), { size, tint: tints[index % tints.length], reach, power: 0.7 });
    }
  }

  buildMesh(material) {
    const mesh = new THREE.InstancedMesh(createLanternGeometry(), material, this.lanterns.length);
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    this.lanterns.forEach((lantern, index) => {
      matrix.makeScale(lantern.size, lantern.size, lantern.size).setPosition(lantern.x, lantern.y, lantern.z);
      mesh.setMatrixAt(index, matrix);
      mesh.setColorAt(index, color.set(lantern.tint));
    });
    mesh.frustumCulled = false;
    return mesh;
  }

  /** Red holds brightness, green the ground height the light belongs to. */
  bakeLightMap(terrain) {
    const size = LANTERN_MAP_RESOLUTION;
    const light = new Float32Array(size * size);
    const data = new Uint8Array(size * size * 4);
    const cell = WORLD_SIZE / size;
    for (const lantern of this.lanterns) {
      const centerX = (lantern.x + WORLD_SIZE / 2) / cell;
      const centerZ = (lantern.z + WORLD_SIZE / 2) / cell;
      const reach = lantern.reach / cell;
      const ground = clamp(Math.max(terrain.heightAt(lantern.x, lantern.z), lantern.y - 5), 0, 99);
      for (let iz = Math.max(0, Math.floor(centerZ - reach)); iz < Math.min(size, centerZ + reach); iz += 1) {
        for (let ix = Math.max(0, Math.floor(centerX - reach)); ix < Math.min(size, centerX + reach); ix += 1) {
          const falloff = 1 - Math.hypot(ix + 0.5 - centerX, iz + 0.5 - centerZ) / reach;
          if (falloff <= 0) continue;
          const index = iz * size + ix;
          light[index] += falloff * falloff * lantern.power;
          data[index * 4] = 255 * (1 - Math.exp(-light[index] * 1.25));
          data[index * 4 + 1] = Math.max(data[index * 4 + 1], ground * 2.55);
        }
      }
    }
    const texture = new THREE.DataTexture(data, size, size);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }
}
