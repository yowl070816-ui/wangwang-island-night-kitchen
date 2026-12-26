// Third-person camera: frames the pup or the cart, swings behind while driving, never enters a wall.

const CAMERA_RIGS = {
  walk: { distance: 6.2, height: 1.55, fov: 58 },
  drive: { distance: 9.2, height: 2.35, fov: 60 },
  vista: { distance: 8.6, height: 2.6, fov: 66 },
};

class ChaseCamera {
  constructor(collision) {
    this.collision = collision;
    this.lens = new THREE.PerspectiveCamera(58, 1, 0.3, 1700);
    this.lens.layers.enable(1);
    this.yaw = 0;
    this.pitch = 0.24;
    this.zoom = 1;
    this.distance = 7;
    this.focus = new THREE.Vector3();
    this.idleLook = 9;
    this.shake = 0;
    this.shakePhase = 0;
  }

  snapBehind(position, yaw) {
    this.yaw = yaw;
    this.focus.copy(position);
    this.focus.y += CAMERA_RIGS.walk.height;
    this.idleLook = 9;
  }

  chooseRig(position, driving) {
    if (Math.hypot(position.x - LOOKOUT.x, position.z - LOOKOUT.z) < 11) return CAMERA_RIGS.vista;
    return driving ? CAMERA_RIGS.drive : CAMERA_RIGS.walk;
  }

  follow(position, { look, driving, heading, speed }, dt) {
    const rig = this.chooseRig(position, driving);
    this.idleLook = look.x || look.y ? 0 : this.idleLook + dt;
    this.yaw -= look.x * 0.0026;
    this.pitch = clamp(this.pitch + look.y * 0.0022, -0.32, 1.25);
    this.zoom = clamp(this.zoom + look.zoom * 0.1, 0.65, 1.7);
    if (driving && this.idleLook > 1.1 && Math.abs(speed) > 1.5) {
      const behind = speed < -1.5 ? heading + Math.PI : heading;
      this.yaw += angleDelta(this.yaw, behind) * (1 - Math.exp(-2.4 * dt));
      this.pitch = damp(this.pitch, 0.21, 1.2, dt);
    }
    const target = ChaseCamera.target.set(position.x, position.y + rig.height, position.z);
    if (this.focus.distanceTo(target) > 14) this.focus.copy(target);
    this.focus.x = damp(this.focus.x, target.x, 16, dt);
    this.focus.z = damp(this.focus.z, target.z, 16, dt);
    this.focus.y = damp(this.focus.y, target.y, 9, dt);

    const wanted = rig.distance * this.zoom + (driving ? Math.abs(speed) * 0.07 : 0);
    const free = this.clearDistance(wanted);
    this.distance = free < this.distance ? damp(this.distance, free, 28, dt) : damp(this.distance, free, 4, dt);
    this.aim(Math.min(this.distance, free + 0.3));
    this.shake = damp(this.shake, 0, 7, dt);
    this.shakePhase += dt * 46;
    this.lens.fov = damp(this.lens.fov, rig.fov + (driving ? clamp(speed - 12, 0, 14) * 0.9 : 0), 4, dt);
    this.lens.updateProjectionMatrix();
  }

  direction() {
    return ChaseCamera.direction.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
  }

  /** Walks from the subject outward and stops before the first wall, slope or roof. */
  clearDistance(wanted) {
    const direction = this.direction();
    const steps = 18;
    for (let step = 2; step <= steps; step += 1) {
      const reach = (step / steps) * wanted;
      if (this.collision.isInsideSolid(this.focus.x + direction.x * reach, this.focus.y + direction.y * reach, this.focus.z + direction.z * reach)) {
        return Math.max(1.1, ((step - 1) / steps) * wanted - 0.15);
      }
    }
    return wanted;
  }

  aim(distance) {
    const direction = this.direction();
    this.lens.position.copy(this.focus).addScaledVector(direction, distance);
    this.lens.lookAt(this.focus.x, this.focus.y, this.focus.z);
    if (this.shake < 0.01) return;
    this.lens.position.y += Math.sin(this.shakePhase) * this.shake * 0.09;
    this.lens.rotateZ(Math.sin(this.shakePhase * 0.8) * this.shake * 0.014);
  }

  /** A slow aerial drift for the title and the ending. */
  orbit(center, radius, height, angle, lookHeight) {
    this.lens.position.set(center.x + Math.sin(angle) * radius, height, center.z + Math.cos(angle) * radius);
    this.lens.lookAt(center.x, lookHeight, center.z);
    if (this.lens.fov !== 52) {
      this.lens.fov = 52;
      this.lens.updateProjectionMatrix();
    }
  }
}

ChaseCamera.target = new THREE.Vector3();
ChaseCamera.direction = new THREE.Vector3();
