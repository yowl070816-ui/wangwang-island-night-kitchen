// The ending's paper lanterns, released from every town at once and carried off by the wind.

const SKY_LANTERN_COUNT = 260;

class SkyLanterns {
  constructor(scene) {
    const random = createRandom(1224);
    this.releasedAt = 0;
    this.flights = Array.from({ length: SKY_LANTERN_COUNT }, (_, index) => {
      const home = LANDMARKS[index % LANDMARKS.length];
      return { x: home.x + random.range(-45, 45), z: home.z + random.range(-45, 45), delay: random.range(0, 14), climb: random.range(3.2, 6.4), phase: random.range(0, TAU), size: random.range(1.1, 2) };
    });
    this.mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.62, 0.42, 1.2, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.35, 0.5) }), SKY_LANTERN_COUNT);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.matrix = new THREE.Matrix4();
    this.scale = new THREE.Vector3();
    scene.add(this.mesh);
  }

  release(time) {
    this.releasedAt = time;
    this.mesh.visible = true;
  }

  update(time) {
    if (!this.mesh.visible) return;
    this.flights.forEach((flight, index) => {
      const age = Math.max(0, time - this.releasedAt - flight.delay);
      const life = age % 60;
      const size = age === 0 ? 0 : flight.size * smoothstep(0, 1.5, life) * smoothstep(60, 50, life);
      this.matrix.makeScale(size, size, size).setPosition(
        flight.x + Math.sin(life * 0.3 + flight.phase) * 3 + life * 0.7,
        12 + life * flight.climb * 0.62,
        flight.z + Math.cos(life * 0.24 + flight.phase) * 3,
      );
      this.mesh.setMatrixAt(index, this.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
