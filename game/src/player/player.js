// Bao on foot: running, jumping, stepping up terraces and splashing back out of the sea.

const WALK_SPEED = 4.4;
const RUN_SPEED = 8.2;
const JUMP_SPEED = 7.6;
const GRAVITY = 20;
const PLAYER_RADIUS = 0.42;
const WADE_DEPTH = -0.55;
/** Seconds a jump still counts after leaving a ledge, or before touching down. */
const JUMP_LENIENCE = 0.13;

class Player {
  constructor(scene, collision, puffs, audio) {
    this.collision = collision;
    this.puffs = puffs;
    this.audio = audio;
    this.model = new PupModel();
    this.position = new THREE.Vector3();
    this.safeSpot = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.grounded = true;
    this.sinceGround = 0;
    this.sinceJumpKey = Infinity;
    this.lean = 0;
    this.cheerUntil = 0;
    this.stepDistance = 0;
    scene.add(this.model.root);
  }

  placeAt(x, z, yaw) {
    this.position.set(x, this.collision.surfaceAt(x, z), z);
    this.safeSpot.copy(this.position);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.grounded = true;
  }

  cheer(time) {
    this.cheerUntil = time + 2.2;
  }

  walk(input, cameraYaw, cart, time, dt) {
    const strafe = input.axis('left', 'right');
    const forward = input.axis('back', 'forward');
    const moving = strafe !== 0 || forward !== 0;
    const topSpeed = moving ? (input.isHeld('boost') ? RUN_SPEED : WALK_SPEED) : 0;
    const heading = cameraYaw + Math.atan2(-strafe, forward);
    const response = this.grounded ? 11 : 3;
    this.velocity.x = damp(this.velocity.x, Math.sin(heading) * topSpeed, response, dt);
    this.velocity.z = damp(this.velocity.z, Math.cos(heading) * topSpeed, response, dt);
    const turn = moving ? angleDelta(this.yaw, heading) : 0;
    this.yaw += turn * Math.min(1, dt * 12);
    this.lean = damp(this.lean, clamp(turn * topSpeed * 0.05, -0.28, 0.28), 9, dt);
    this.sinceJumpKey = input.wasPressed('jump') ? 0 : this.sinceJumpKey + dt;
    this.sinceGround = this.grounded ? 0 : this.sinceGround + dt;
    if (this.sinceJumpKey < JUMP_LENIENCE && this.sinceGround < JUMP_LENIENCE) this.jump();
    this.moveAlong(this.velocity.x * dt, 0);
    this.moveAlong(0, this.velocity.z * dt);
    this.collision.pushOut(this.position, PLAYER_RADIUS, this.position.y);
    this.stopAtCart(cart);
    this.settle(dt);
    this.leaveFootsteps(dt);
    this.present(time, dt);
  }

  jump() {
    this.velocity.y = JUMP_SPEED;
    this.grounded = false;
    this.sinceJumpKey = Infinity;
    this.sinceGround = Infinity;
    this.model.squash = -0.16;
    this.audio.play('jump');
  }

  /** The parked cart is as solid as a wall, and a rolling one carries Bao along. */
  stopAtCart(cart) {
    const contact = cart.findContact(this.position, PLAYER_RADIUS);
    if (!contact) return;
    this.position.x += contact.x * contact.overlap;
    this.position.z += contact.z * contact.overlap;
    const into = Math.min(0, (this.velocity.x - contact.motion.x) * contact.x + (this.velocity.z - contact.motion.z) * contact.z);
    this.velocity.x -= contact.x * into;
    this.velocity.z -= contact.z * into;
  }

  /** Moves one axis at a time, so walls and high steps make Bao slide along instead of sticking. */
  moveAlong(dx, dz) {
    const reach = PLAYER_RADIUS * 0.8;
    const probeX = this.position.x + dx + Math.sign(dx) * reach;
    const probeZ = this.position.z + dz + Math.sign(dz) * reach;
    const ahead = this.collision.surfaceAt(probeX, probeZ, this.position.y);
    if (ahead - this.position.y > 0.72 || (ahead < WADE_DEPTH && this.grounded)) return;
    this.position.x += dx;
    this.position.z += dz;
  }

  settle(dt) {
    const surface = this.collision.surfaceAt(this.position.x, this.position.z, this.position.y);
    this.velocity.y -= GRAVITY * dt;
    this.position.y += this.velocity.y * dt;
    const canStick = this.grounded && this.velocity.y <= 0 && this.position.y - surface < 0.45;
    if (this.position.y <= surface || canStick) {
      if (!this.grounded) this.land();
      this.position.y = surface;
      this.velocity.y = 0;
      this.grounded = true;
      if (surface > 0) this.safeSpot.copy(this.position);
    } else {
      this.grounded = false;
    }
    if (this.position.y < -0.9) this.splashOut();
  }

  land() {
    this.model.squash = clamp(-this.velocity.y * 0.022, 0, 0.3);
    this.puffs.emit(this.position, { color: '#e9cfa0', count: 5, size: 0.35, seconds: 0.5 });
    this.audio.play('land');
  }

  splashOut() {
    this.puffs.emit(this.position, { color: '#c8f4ff', count: 18, size: 0.6, lift: 4, spread: 1.6 });
    this.audio.play('splash');
    this.position.copy(this.safeSpot);
    this.velocity.set(0, 0, 0);
  }

  leaveFootsteps(dt) {
    if (!this.grounded) return;
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    this.stepDistance += speed * dt;
    if (this.stepDistance < 1.35) return;
    this.stepDistance = 0;
    this.audio.play('step');
    if (speed > 6) this.puffs.emit(this.position, { color: '#d9bd8d', size: 0.3, seconds: 0.55, lift: 0.5 });
  }

  /** Sits Bao on the cart's saddle, following every bump. */
  ride(cart, time, dt) {
    cart.seatPosition(this.position);
    this.yaw = cart.yaw;
    this.velocity.set(0, 0, 0);
    this.model.root.position.copy(this.position);
    this.model.root.quaternion.copy(cart.chassis.getWorldQuaternion(new THREE.Quaternion()));
    this.model.animate(time, dt, { speed: 0, climb: cart.climb + cart.springs.heave.speed * 2, mode: 'drive' });
  }

  stand(time, dt) {
    this.velocity.set(0, this.velocity.y, 0);
    this.lean = 0;
    this.settle(dt);
    this.present(time, dt);
  }

  present(time, dt) {
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    const mode = time < this.cheerUntil ? 'cheer' : this.grounded ? 'walk' : 'air';
    this.model.root.position.copy(this.position);
    this.model.root.rotation.set(0, this.yaw, -this.lean, 'YXZ');
    this.model.animate(time, dt, { speed, climb: this.velocity.y, mode });
  }
}
