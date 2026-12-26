// Dark smears left by sliding or locked wheels; the oldest mark is reused for the newest.

const MARK_COUNT = 360;
const MARK_LENGTH = 0.5;

class TyreMarks {
  constructor(scene) {
    const material = new THREE.MeshBasicMaterial({ color: '#2c1a30', transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, MARK_LENGTH * 1.15).rotateX(-Math.PI / 2), material, MARK_COUNT);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1);
    this.next = 0;
    this.last = new Map();
    scene.add(this.mesh);
  }

  /** Extends the smear of one wheel up to `spot`; call `lift` when the wheel grips again. */
  drag(wheel, spot) {
    const from = this.last.get(wheel);
    if (!from) {
      this.last.set(wheel, spot.clone());
      return;
    }
    const { along, up, across, matrix } = TyreMarks;
    along.subVectors(spot, from);
    const length = along.length();
    if (length < MARK_LENGTH) return;
    if (length < MARK_LENGTH * 4) {
      along.divideScalar(length);
      across.crossVectors(up.set(0, 1, 0), along).normalize();
      up.crossVectors(along, across);
      matrix.makeBasis(across, up, along).scale(TyreMarks.stretch.set(1, 1, length / MARK_LENGTH));
      matrix.setPosition((spot.x + from.x) / 2, (spot.y + from.y) / 2 + 0.035, (spot.z + from.z) / 2);
      this.mesh.setMatrixAt(this.next, matrix);
      this.mesh.instanceMatrix.needsUpdate = true;
      this.next = (this.next + 1) % MARK_COUNT;
      this.mesh.count = Math.max(this.mesh.count, this.next);
      if (this.next === 0) this.mesh.count = MARK_COUNT;
    }
    from.copy(spot);
  }

  lift() {
    this.last.clear();
  }
}

TyreMarks.along = new THREE.Vector3();
TyreMarks.across = new THREE.Vector3();
TyreMarks.up = new THREE.Vector3();
TyreMarks.stretch = new THREE.Vector3();
TyreMarks.matrix = new THREE.Matrix4();
