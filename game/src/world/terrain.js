// The island's ground: one baked height grid that the mesh, the physics and the map all read.

const TERRAIN_CELLS = 300;
const FIELD_RESOLUTION = 1024;

class Terrain {
  constructor() {
    this.resolution = TERRAIN_CELLS + 1;
    this.cell = WORLD_SIZE / TERRAIN_CELLS;
    this.roads = new RoadNetwork(ROADS, (x, z) => this.naturalHeight(x, z));
    this.heights = new Float32Array(this.resolution * this.resolution);
    this.bakeHeights();
    this.bakeRoadField();
  }

  /** The island before anyone built a road: beach, rolling meadow, mountain and harbour bay. */
  naturalHeight(x, z) {
    const angle = Math.atan2(z, x);
    const coast = 284 + 16 * Math.sin(angle * 2 + 0.6) + 11 * Math.sin(angle * 3 + 2) + 7 * Math.sin(angle * 5)
      + 12 * valueNoise(x * 0.018, z * 0.018);
    const reach = Math.hypot(x, z) / coast;
    let height = -11 + 12.4 * smoothstep(1.16, 0.94, reach);
    height += smoothstep(0.97, 0.72, reach) * (5.5 + 5.5 * fractalNoise(x * 0.012 + 3, z * 0.012, 3));

    const ridge = fractalNoise(x * 0.022, z * 0.022 + 40, 3);
    const climb = Math.hypot(x - SUMMIT.x, z - SUMMIT.z) + ridge * 15;
    const slope = clamp(1 - (climb - SUMMIT.radius) / 98, 0, 1);
    height += 62 * Math.pow(slope, 1.18) * smoothstep(1.02, 0.86, reach);

    for (const pad of LEVEL_PADS) {
      const distance = Math.hypot(x - pad.x, z - pad.z);
      height = lerp(height, pad.height, smoothstep(pad.radius + pad.blend, pad.radius, distance));
    }
    const bay = Math.hypot(x - HARBOR_BAY.x, z - HARBOR_BAY.z);
    return lerp(height, -6, smoothstep(HARBOR_BAY.radius, HARBOR_BAY.radius - 11, bay));
  }

  bakeHeights() {
    const { resolution, cell, heights } = this;
    for (let iz = 0; iz < resolution; iz += 1) {
      for (let ix = 0; ix < resolution; ix += 1) {
        heights[iz * resolution + ix] = this.naturalHeight(ix * cell - WORLD_SIZE / 2, iz * cell - WORLD_SIZE / 2);
      }
    }
    const nearest = new Float32Array(heights.length).fill(ROAD_FIELD_REACH);
    const roadHeight = new Float32Array(heights.length);
    const bed = new Float32Array(heights.length);
    this.roads.rasterize(resolution, (index, distance, height, road) => {
      const edge = distance - road.width / 2;
      if (edge >= nearest[index]) return;
      nearest[index] = edge;
      roadHeight[index] = height;
      bed[index] = road.kind === 'trail' ? 5 : 7.5;
    });
    for (let index = 0; index < heights.length; index += 1) {
      if (nearest[index] >= ROAD_FIELD_REACH) continue;
      heights[index] = lerp(heights[index], roadHeight[index], smoothstep(bed[index], 1.6, nearest[index]));
    }
  }

  /** Distance to the nearest road and trail edge, stored fine enough to paint crisp kerbs. */
  bakeRoadField() {
    const count = FIELD_RESOLUTION * FIELD_RESOLUTION;
    this.roadEdge = new Float32Array(count).fill(ROAD_FIELD_REACH);
    this.trailEdge = new Float32Array(count).fill(ROAD_FIELD_REACH);
    this.roads.rasterize(FIELD_RESOLUTION, (index, distance, height, road) => {
      const field = road.kind === 'trail' ? this.trailEdge : this.roadEdge;
      field[index] = Math.min(field[index], distance - road.width / 2);
    });
  }

  fieldIndex(x, z) {
    const scale = (FIELD_RESOLUTION - 1) / WORLD_SIZE;
    const ix = clamp(Math.round((x + WORLD_SIZE / 2) * scale), 0, FIELD_RESOLUTION - 1);
    const iz = clamp(Math.round((z + WORLD_SIZE / 2) * scale), 0, FIELD_RESOLUTION - 1);
    return iz * FIELD_RESOLUTION + ix;
  }

  /** Metres to the nearest paved or trodden edge; negative on it. */
  pathDistance(x, z) {
    const index = this.fieldIndex(x, z);
    return Math.min(this.roadEdge[index], this.trailEdge[index]);
  }

  isPaved(x, z) {
    return this.roadEdge[this.fieldIndex(x, z)] < 0.3;
  }

  /** Height of the drawn triangle under a point, so feet and wheels touch exactly what is seen. */
  heightAt(x, z) {
    const gx = clamp((x + WORLD_SIZE / 2) / this.cell, 0, TERRAIN_CELLS - 0.001);
    const gz = clamp((z + WORLD_SIZE / 2) / this.cell, 0, TERRAIN_CELLS - 0.001);
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const fx = gx - ix;
    const fz = gz - iz;
    const row = iz * this.resolution + ix;
    const a = this.heights[row];
    const b = this.heights[row + 1];
    const c = this.heights[row + this.resolution];
    const d = this.heights[row + this.resolution + 1];
    if ((ix + iz) % 2 === 0) return fx + fz < 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
    return fx > fz ? a + (b - a) * fx + (d - b) * fz : a + (d - c) * fx + (c - a) * fz;
  }

  slopeAt(x, z) {
    const reach = 1.5;
    return Math.hypot(this.heightAt(x + reach, z) - this.heightAt(x - reach, z), this.heightAt(x, z + reach) - this.heightAt(x, z - reach)) / (reach * 2);
  }

  /** Ground colour by height, slope and moisture: sand, meadow, moss, rock. */
  colorAt(x, z, target) {
    const height = this.heightAt(x, z);
    const slope = this.slopeAt(x, z);
    const patch = fractalNoise(x * 0.03 + 11, z * 0.03, 3) + 0.25 * valueNoise(x * 0.31, z * 0.31);
    target.set('#5fae63').lerp(Terrain.shade.set('#a4c95a'), smoothstep(-0.25, 0.45, patch));
    target.lerp(Terrain.shade.set('#3f8f74'), smoothstep(24, 58, height) * 0.75);
    target.lerp(Terrain.shade.set('#d99a5b'), smoothstep(26, 0, Math.hypot(x + 158, z - 82) - 34) * 0.42);
    target.lerp(Terrain.shade.set('#3aa07a'), smoothstep(26, 0, Math.hypot(x - 166, z + 72) - 26) * 0.6);
    target.lerp(Terrain.shade.set('#8d7f9e'), smoothstep(0.62, 0.95, slope));
    target.lerp(Terrain.shade.set('#f3d9a0'), smoothstep(2.3, 1.3, height));
    target.lerp(Terrain.shade.set('#3fb8a8'), smoothstep(0.1, -2.5, height));
    return target;
  }

  buildMesh(material) {
    const { resolution, cell } = this;
    const positions = new Float32Array(resolution * resolution * 3);
    const colors = new Float32Array(resolution * resolution * 3);
    const color = new THREE.Color();
    for (let iz = 0, cursor = 0; iz < resolution; iz += 1) {
      for (let ix = 0; ix < resolution; ix += 1, cursor += 3) {
        const x = ix * cell - WORLD_SIZE / 2;
        const z = iz * cell - WORLD_SIZE / 2;
        positions[cursor] = x;
        positions[cursor + 1] = this.heights[iz * resolution + ix];
        positions[cursor + 2] = z;
        this.colorAt(x, z, color).toArray(colors, cursor);
      }
    }
    const indices = [];
    for (let iz = 0; iz < TERRAIN_CELLS; iz += 1) {
      for (let ix = 0; ix < TERRAIN_CELLS; ix += 1) {
        const a = iz * resolution + ix;
        const b = a + 1;
        const c = a + resolution;
        const d = c + 1;
        if (Math.max(this.heights[a], this.heights[b], this.heights[c], this.heights[d]) < -9) continue;
        if ((ix + iz) % 2 === 0) indices.push(a, c, b, b, c, d);
        else indices.push(a, c, d, a, d, b);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    return mesh;
  }

  /** Packs road edge, trail edge and sea depth into one texture for the ground and water shaders. */
  buildFieldTexture() {
    const data = new Uint8Array(FIELD_RESOLUTION * FIELD_RESOLUTION * 4);
    const scale = WORLD_SIZE / (FIELD_RESOLUTION - 1);
    const encodeEdge = (distance) => clamp((distance + 4) / 12, 0, 1) * 255;
    for (let index = 0; index < this.roadEdge.length; index += 1) {
      const x = (index % FIELD_RESOLUTION) * scale - WORLD_SIZE / 2;
      const z = Math.floor(index / FIELD_RESOLUTION) * scale - WORLD_SIZE / 2;
      data[index * 4] = encodeEdge(this.roadEdge[index]);
      data[index * 4 + 1] = encodeEdge(this.trailEdge[index]);
      data[index * 4 + 2] = clamp((this.heightAt(x, z) + 10) / 14, 0, 1) * 255;
      data[index * 4 + 3] = 255;
    }
    const texture = new THREE.DataTexture(data, FIELD_RESOLUTION, FIELD_RESOLUTION);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }
}

Terrain.shade = new THREE.Color();
