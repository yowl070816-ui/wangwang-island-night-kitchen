// How the cart drives: weight, grip, springs, dust and a steam boost that refills on the road.

const CART_TUNING = {
  acceleration: 9.5, brake: 20, topSpeed: 17, boostSpeed: 24, reverseSpeed: 6,
  trailSpeed: 12.5, grassSpeed: 9.5, grip: 7.5, brakingGrip: 2.6, gravity: 21,
  springStiffness: 95, springDamping: 9, boostDrain: 0.34, boostRefill: 0.1,
};

class FoodCart {
  constructor(scene, collision, puffs, audio) {
    this.collision = collision;
    this.puffs = puffs;
    this.audio = audio;
    this.model = new CartModel();
    this.chassis = this.model.chassis;
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.speed = 0;
    this.steer = 0;
    this.rolled = 0;
    this.boost = 1;
    this.boostCapacity = 1;
    this.isBoosting = false;
    this.airborne = false;
    this.tilt = { pitch: 0, roll: 0 };
    this.spring = { height: 0, heightSpeed: 0, pitch: 0, pitchSpeed: 0, roll: 0, rollSpeed: 0 };
    this.dustTimer = 0;
    this.stuckSeconds = 0;
    scene.add(this.model.root);
  }

  placeAt(x, z, yaw) {
    this.position.set(x, this.collision.surfaceAt(x, z), z);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.speed = 0;
    this.stuckSeconds = 0;
    this.alignToGround(1);
  }

  /** Puts the cart back on the nearest road, pointing along it. */
  rescue() {
    const { roads } = this.collision.terrain;
    const node = roads.nearestNode(this.position.x, this.position.z, (candidate) => candidate.road.kind === 'road');
    const { node: next } = node.links[0];
    this.placeAt(node.x, node.z, Math.atan2(next.x - node.x, next.z - node.z));
    this.puffs.emit(this.position, { color: '#fff0d0', count: 16, size: 0.8, spread: 2.4 });
  }

  offset(localX, localZ, target = new THREE.Vector3()) {
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    return target.set(this.position.x + localX * cos + localZ * sin, this.position.y, this.position.z - localX * sin + localZ * cos);
  }

  seatPosition(target) {
    return this.chassis.localToWorld(target.set(0, 0.92, 0.42));
  }

  surfaceLimit() {
    const { terrain } = this.collision;
    const index = terrain.fieldIndex(this.position.x, this.position.z);
    if (terrain.roadEdge[index] < 0.6 || this.position.y > terrain.heightAt(this.position.x, this.position.z) + 0.2) return CART_TUNING.topSpeed;
    return terrain.trailEdge[index] < 0.6 ? CART_TUNING.trailSpeed : CART_TUNING.grassSpeed;
  }

  drive(controls, time, dt) {
    const forwardX = Math.sin(this.yaw);
    const forwardZ = Math.cos(this.yaw);
    let along = this.velocity.x * forwardX + this.velocity.z * forwardZ;
    let sideways = this.velocity.x * forwardZ - this.velocity.z * forwardX;
    const entrySpeed = along;
    this.updateBoost(controls, along, dt);
    if (!this.airborne) {
      along = this.accelerate(along, controls, dt);
      sideways *= Math.exp(-(controls.brake ? CART_TUNING.brakingGrip : CART_TUNING.grip) * dt);
    }
    this.steer = damp(this.steer, controls.steer, 7, dt);
    const turnRate = clamp(along / 5, -1, 1) * lerp(2.1, 1.25, clamp(Math.abs(along) / 20, 0, 1));
    this.yaw += this.steer * turnRate * dt * (this.airborne ? 0.3 : 1);
    this.velocity.x = forwardX * along + forwardZ * sideways;
    this.velocity.z = forwardZ * along - forwardX * sideways;
    const before = { x: this.position.x, z: this.position.z };
    this.roll(dt);
    this.fall(dt);
    this.alignToGround(1 - Math.exp(-14 * dt));
    this.speed = this.velocity.x * Math.sin(this.yaw) + this.velocity.z * Math.cos(this.yaw);
    this.flexSprings((this.speed - entrySpeed) / dt, this.steer * this.speed, dt);
    this.rolled += this.speed * dt;
    this.raiseDust(sideways, controls, dt);
    const moved = Math.hypot(this.position.x - before.x, this.position.z - before.z);
    this.stuckSeconds = controls.throttle !== 0 && moved < 0.35 * dt ? this.stuckSeconds + dt : 0;
    this.present(time);
  }

  updateBoost(controls, along, dt) {
    this.isBoosting = controls.boost && this.boost > 0.02 && along > 3 && controls.throttle > 0;
    if (this.isBoosting) this.boost -= CART_TUNING.boostDrain * dt;
    else this.boost += CART_TUNING.boostRefill * dt;
    this.boost = clamp(this.boost, 0, this.boostCapacity);
  }

  accelerate(along, controls, dt) {
    const limit = Math.max(this.surfaceLimit(), this.isBoosting ? CART_TUNING.boostSpeed : 0);
    if (controls.brake) return Math.sign(along) * Math.max(0, Math.abs(along) - CART_TUNING.brake * dt);
    if (controls.throttle > 0) {
      const push = CART_TUNING.acceleration * (this.isBoosting ? 1.8 : 1) * clamp(1.15 - along / limit, -1, 1);
      along += (along < 0 ? CART_TUNING.brake : push) * dt;
    } else if (controls.throttle < 0) {
      along -= (along > 0.5 ? CART_TUNING.brake * 0.8 : CART_TUNING.acceleration * 0.6) * dt;
      along = Math.max(along, -CART_TUNING.reverseSpeed);
    } else {
      along *= Math.exp(-0.75 * dt);
      if (Math.abs(along) < 0.15) along = 0;
    }
    if (along > limit) along = damp(along, limit, 1.8, dt);
    const slope = Math.sin(this.tilt.pitch);
    return controls.throttle === 0 && Math.abs(along) < 0.6 ? along : along - slope * 3.4 * dt;
  }

  /** Advances the body, refusing cliffs, walls and deep water, and bouncing off solid things. */
  roll(dt) {
    const stepX = this.velocity.x * dt;
    const stepZ = this.velocity.z * dt;
    const travel = Math.sign(this.velocity.x * Math.sin(this.yaw) + this.velocity.z * Math.cos(this.yaw)) || 1;
    const nose = this.offset(0, travel * 1.7, FoodCart.probe);
    const ahead = this.collision.surfaceAt(nose.x + stepX, nose.z + stepZ, this.position.y);
    if (ahead - this.position.y > 1.3 || ahead < -0.25) {
      this.hit(Math.hypot(this.velocity.x, this.velocity.z));
      this.velocity.multiplyScalar(-0.2);
      return;
    }
    this.position.x += stepX;
    this.position.z += stepZ;
    for (const [reach, radius] of [[1.15, 0.75], [-0.95, 1.05]]) {
      const bumper = this.offset(0, reach, FoodCart.probe);
      const push = this.collision.pushOut(bumper, radius, this.position.y + 0.3);
      const depth = Math.hypot(push.x, push.z);
      if (depth < 0.0001) continue;
      this.position.x += push.x;
      this.position.z += push.z;
      const normalX = push.x / depth;
      const normalZ = push.z / depth;
      const into = this.velocity.x * normalX + this.velocity.z * normalZ;
      if (into >= 0) continue;
      this.hit(-into);
      this.velocity.x -= normalX * into * 1.25;
      this.velocity.z -= normalZ * into * 1.25;
    }
  }

  hit(strength) {
    if (strength < 3) return;
    this.spring.heightSpeed += Math.min(strength * 0.12, 1.4);
    this.spring.pitchSpeed += Math.min(strength * 0.16, 1.8);
    this.audio.play('bump', clamp(strength / 14, 0.2, 1));
  }

  fall(dt) {
    const ground = this.groundUnderWheels();
    this.velocity.y -= CART_TUNING.gravity * dt;
    const next = this.position.y + this.velocity.y * dt;
    if (next <= ground + (this.airborne ? 0 : 0.16)) {
      if (this.airborne && this.velocity.y < -3) {
        this.spring.heightSpeed -= clamp(-this.velocity.y * 0.35, 0, 4);
        this.audio.play('bump', 0.5);
        this.puffs.emit(this.position, { color: '#dcc094', count: 12, size: 0.7, spread: 2.2 });
      }
      const pace = Math.hypot(this.velocity.x, this.velocity.z);
      this.velocity.y = clamp((ground - this.position.y) / dt, -1, pace * 0.3);
      this.position.y = ground;
      this.airborne = false;
    } else {
      this.position.y = next;
      this.airborne = true;
    }
  }

  groundUnderWheels() {
    let sum = 0;
    this.wheelGround = this.model.wheels.map((wheel) => {
      const spot = this.offset(wheel.x, wheel.z, FoodCart.probe);
      const height = this.collision.surfaceAt(spot.x, spot.z, this.position.y + 0.9);
      sum += height;
      return height;
    });
    return sum / 3;
  }

  /** Leans the whole cart to match the three wheel contacts. */
  alignToGround(blend) {
    if (!this.wheelGround || !this.airborne) this.groundUnderWheels();
    const [front, left, right] = this.wheelGround;
    const pitch = Math.atan2(front - (left + right) / 2, 2.6);
    const roll = Math.atan2(right - left, 1.9);
    if (this.airborne) return;
    this.tilt.pitch = lerp(this.tilt.pitch, pitch, blend);
    this.tilt.roll = lerp(this.tilt.roll, roll, blend);
  }

  flexSprings(push, cornering, dt) {
    const { spring } = this;
    const relax = (value, speed, target) => speed + ((target - value) * CART_TUNING.springStiffness - speed * CART_TUNING.springDamping) * dt;
    spring.heightSpeed = relax(spring.height, spring.heightSpeed, clamp(-this.velocity.y * 0.012, -0.12, 0.12));
    spring.pitchSpeed = relax(spring.pitch, spring.pitchSpeed, clamp(-push * 0.006, -0.09, 0.09));
    spring.rollSpeed = relax(spring.roll, spring.rollSpeed, clamp(cornering * 0.0085, -0.13, 0.13));
    spring.height = clamp(spring.height + spring.heightSpeed * dt, -0.2, 0.28);
    spring.pitch = clamp(spring.pitch + spring.pitchSpeed * dt, -0.16, 0.16);
    spring.roll = clamp(spring.roll + spring.rollSpeed * dt, -0.18, 0.18);
  }

  raiseDust(sideways, controls, dt) {
    this.dustTimer -= dt;
    if (this.dustTimer > 0 || this.airborne || Math.abs(this.speed) < 4) return;
    const paved = this.collision.terrain.isPaved(this.position.x, this.position.z);
    const sliding = Math.abs(sideways) > 1.6 || (controls.brake && Math.abs(this.speed) > 5);
    this.dustTimer = sliding || this.isBoosting ? 0.03 : paved ? 0.12 : 0.05;
    for (const side of [-0.9, 0.9]) {
      const spot = this.offset(side, -1.5, FoodCart.probe);
      spot.y += 0.2;
      this.puffs.emit(spot, { color: this.isBoosting ? '#fff3e0' : paved ? '#e6c79c' : '#cdbb84', size: sliding ? 0.75 : 0.5, seconds: 0.85, lift: 0.9 });
    }
  }

  /** The cart parked: engine off, springs settling, lanterns still swinging. */
  idle(time, dt) {
    this.drive({ throttle: 0, steer: 0, brake: true, boost: false }, time, dt);
  }

  present(time) {
    const { root, chassis } = this.model;
    root.position.copy(this.position);
    root.rotation.set(-this.tilt.pitch, this.yaw, this.tilt.roll, 'YXZ');
    chassis.position.y = this.spring.height + (Math.abs(this.speed) > 0.5 ? Math.sin(time * 34) * 0.006 : 0);
    chassis.rotation.set(this.spring.pitch, 0, this.spring.roll);
    this.model.present(time, { steer: this.steer, rolled: this.rolled, sway: { x: -this.spring.roll * 3, z: this.spring.pitch * 3 } });
    root.updateMatrixWorld(true);
  }
}

FoodCart.probe = new THREE.Vector3();
