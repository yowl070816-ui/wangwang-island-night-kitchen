// How the cart drives: tyres that slide past their limit, a sprung body, knocks that spin it and a steam boost.

const CART_TUNING = {
  acceleration: 9.5, brake: 20, slideBrake: 8, topSpeed: 17, boostSpeed: 24, reverseSpeed: 6,
  trailSpeed: 12.5, grassSpeed: 9.5, thicketSpeed: 5.5, slopePull: 4.6, gravity: 21,
  cornering: 7.5, holdPaved: 21, holdLoose: 15, holdLocked: 7.5,
  yawInertia: 1.6, spinFade: 4.5, bounce: 0.25, scrape: 0.06, wheelDroop: 0.17,
  boostDrain: 0.34, boostRefill: 0.1,
};

/** Two circles stand in for the body against walls: narrow at the front wheel, wide at the kitchen. */
const CART_BUMPERS = [{ reach: 1.15, radius: 0.75 }, { reach: -0.95, radius: 1.05 }];
const CART_BODY = { center: -0.15, halfWidth: 1.1, halfDepth: 1.85, height: 2.6 };

class FoodCart {
  constructor(scene, collision, puffs, audio) {
    this.collision = collision;
    this.puffs = puffs;
    this.audio = audio;
    this.model = new CartModel();
    this.marks = new TyreMarks(scene);
    this.chassis = this.model.chassis;
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.spin = 0;
    this.speed = 0;
    this.steer = 0;
    this.rolled = 0;
    this.climb = 0;
    this.jolt = 0;
    this.boost = 1;
    this.boostCapacity = 1;
    this.isBoosting = false;
    this.airborne = false;
    this.tilt = { pitch: 0, roll: 0 };
    this.springs = { heave: new Spring(95, 9), pitch: new Spring(95, 8), roll: new Spring(80, 7.5) };
    this.dustTimer = 0;
    this.thicket = 0;
    this.stuckSeconds = 0;
    scene.add(this.model.root);
  }

  placeAt(x, z, yaw) {
    this.position.set(x, this.collision.surfaceAt(x, z), z);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.spin = 0;
    this.speed = 0;
    this.climb = 0;
    this.airborne = false;
    this.stuckSeconds = 0;
    this.marks.lift();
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

  /** Top speed on what lies under the wheels; pushing through bamboo is slow going. */
  surfaceLimit() {
    const { terrain } = this.collision;
    this.thicket = this.collision.countYielding(this.position.x, this.position.z, 2);
    if (this.thicket > 0) return CART_TUNING.thicketSpeed;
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
      sideways = this.gripSideways(sideways, controls, dt);
    }
    this.steer = damp(this.steer, controls.steer, 7, dt);
    const turnRate = clamp(along / 5, -1, 1) * lerp(2.1, 1.25, clamp(Math.abs(along) / 20, 0, 1));
    this.yaw += (this.steer * turnRate * (this.airborne ? 0.3 : 1) + this.spin) * dt;
    this.spin = damp(this.spin, 0, this.airborne ? 0.4 : CART_TUNING.spinFade, dt);
    this.velocity.x = forwardX * along + forwardZ * sideways;
    this.velocity.z = forwardZ * along - forwardX * sideways;
    const before = { x: this.position.x, y: this.position.y, z: this.position.z };
    this.advance(dt);
    this.collide();
    this.fall(dt);
    this.alignToGround(1 - Math.exp(-14 * dt), dt);
    this.speed = this.velocity.x * Math.sin(this.yaw) + this.velocity.z * Math.cos(this.yaw);
    this.flexBody((this.position.y - before.y) / dt, (this.speed - entrySpeed) / dt, dt);
    this.rolled += this.speed * dt;
    this.markGround(sideways, controls, dt);
    const moved = Math.hypot(this.position.x - before.x, this.position.z - before.z);
    this.stuckSeconds = controls.throttle !== 0 && moved < 0.35 * dt ? this.stuckSeconds + dt : 0;
    this.present(time, dt);
  }

  updateBoost(controls, along, dt) {
    this.isBoosting = controls.boost && this.boost > 0.02 && along > 3 && controls.throttle > 0;
    if (this.isBoosting) this.boost -= CART_TUNING.boostDrain * dt;
    else this.boost += CART_TUNING.boostRefill * dt;
    this.boost = clamp(this.boost, 0, this.boostCapacity);
  }

  /** Engine, brakes and slope along the cart's nose; braking while steering trades grip for a swinging tail. */
  accelerate(along, controls, dt) {
    const limit = Math.max(this.surfaceLimit(), this.isBoosting ? CART_TUNING.boostSpeed : 0);
    if (controls.brake) {
      const swinging = Math.abs(this.steer) * smoothstep(6, 10, Math.abs(along));
      return Math.sign(along) * Math.max(0, Math.abs(along) - lerp(CART_TUNING.brake, CART_TUNING.slideBrake, swinging) * dt);
    }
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
    return controls.throttle === 0 && Math.abs(along) < 0.6 ? along : along - Math.sin(this.tilt.pitch) * CART_TUNING.slopePull * dt;
  }

  /** Tyres pull the slide back, but only so hard: past that limit the cart drifts. */
  gripSideways(sideways, controls, dt) {
    const hold = controls.brake ? CART_TUNING.holdLocked : this.collision.terrain.isPaved(this.position.x, this.position.z) ? CART_TUNING.holdPaved : CART_TUNING.holdLoose;
    const wanted = sideways * (1 - Math.exp(-CART_TUNING.cornering * dt));
    return sideways - clamp(wanted, -hold * dt, hold * dt);
  }

  /** Whether the leading wheel could stand one step further on: no cliff, no deep water. */
  canReach(stepX, stepZ) {
    const travel = this.velocity.x * Math.sin(this.yaw) + this.velocity.z * Math.cos(this.yaw) < 0 ? -1 : 1;
    const nose = this.offset(0, travel * 1.7, FoodCart.probe);
    const ahead = this.collision.surfaceAt(nose.x + stepX, nose.z + stepZ, this.position.y);
    return ahead - this.position.y <= 1.3 && ahead >= -0.25;
  }

  /** Moves the body, sliding along the edge of whatever it may not enter. */
  advance(dt) {
    const stepX = this.velocity.x * dt;
    const stepZ = this.velocity.z * dt;
    if (this.canReach(stepX, stepZ)) {
      this.position.x += stepX;
      this.position.z += stepZ;
    } else if (this.canReach(stepX, 0)) {
      this.position.x += stepX;
      this.hit(Math.abs(this.velocity.z));
      this.velocity.z *= -0.15;
    } else if (this.canReach(0, stepZ)) {
      this.position.z += stepZ;
      this.hit(Math.abs(this.velocity.x));
      this.velocity.x *= -0.15;
    } else {
      this.hit(Math.hypot(this.velocity.x, this.velocity.z));
      this.velocity.x *= -0.2;
      this.velocity.z *= -0.2;
    }
  }

  /** A blow at a bumper pushes the whole body and, through the lever arm, swings it round. */
  collide() {
    const { yawInertia, bounce, scrape } = CART_TUNING;
    for (const { reach, radius } of CART_BUMPERS) {
      const bumper = this.offset(0, reach, FoodCart.probe);
      const push = this.collision.pushOut(bumper, radius, this.position.y + 0.3, true);
      const depth = Math.hypot(push.x, push.z);
      if (depth < 0.0001) continue;
      const normalX = push.x / depth;
      const normalZ = push.z / depth;
      const armX = Math.sin(this.yaw) * reach;
      const armZ = Math.cos(this.yaw) * reach;
      const lever = armZ * normalX - armX * normalZ;
      const share = 1 / (1 + (lever * lever) / yawInertia);
      this.position.x += push.x * share;
      this.position.z += push.z * share;
      this.yaw += clamp((lever * depth * share) / yawInertia, -0.12, 0.12);
      const into = (this.velocity.x + this.spin * armZ) * normalX + (this.velocity.z - this.spin * armX) * normalZ;
      if (into >= 0) continue;
      const impulse = -into * (1 + bounce) * share;
      this.velocity.x = this.velocity.x * (1 - scrape * share) + normalX * impulse;
      this.velocity.z = this.velocity.z * (1 - scrape * share) + normalZ * impulse;
      this.spin = clamp(this.spin + (lever * impulse) / yawInertia, -3, 3);
      this.hit(-into);
    }
  }

  hit(strength) {
    if (strength < 3) return;
    this.springs.heave.speed += Math.min(strength * 0.12, 1.4);
    this.springs.pitch.speed += Math.min(strength * 0.16, 1.8);
    this.jolt = Math.max(this.jolt, clamp(strength / 16, 0, 1));
    this.audio.play('bump', clamp(strength / 14, 0.2, 1));
    if (strength > 7) this.puffs.emit(this.offset(0, 1.6, FoodCart.probe), { color: '#f0dcb4', count: 7, size: 0.55, spread: 1.6 });
  }

  /** The cart's outline as a box others can be pushed out of. */
  footprint() {
    const { x, z } = this.offset(0, CART_BODY.center, FoodCart.probe);
    return { x, z, halfWidth: CART_BODY.halfWidth, halfDepth: CART_BODY.halfDepth, sin: Math.sin(this.yaw), cos: Math.cos(this.yaw) };
  }

  /** Where a small round thing meets the cart's sides: level normal, overlap and the side's own motion. */
  findContact(point, radius) {
    if (point.y - radius > this.position.y + CART_BODY.height) return null;
    const push = pushFromBox(point, radius, this.footprint());
    if (!push) return null;
    const overlap = Math.hypot(push.x, push.z);
    const motion = { x: this.velocity.x + this.spin * (point.z - this.position.z), z: this.velocity.z - this.spin * (point.x - this.position.x) };
    return { x: push.x / overlap, z: push.z / overlap, overlap, motion };
  }

  /** Loses a little speed to something it knocked aside. */
  feelObstacle(normalX, normalZ, momentum) {
    this.velocity.x -= normalX * momentum * 0.045;
    this.velocity.z -= normalZ * momentum * 0.045;
    this.springs.pitch.speed += Math.min(momentum * 0.03, 0.3);
  }

  /** Follows the ground, or flies once it drops away faster than the cart can fall. */
  fall(dt) {
    const ground = this.groundUnderWheels();
    this.velocity.y -= CART_TUNING.gravity * dt;
    const next = this.position.y + this.velocity.y * dt;
    if (next > ground + (this.airborne ? 0 : 0.16)) {
      this.position.y = next;
      this.airborne = true;
      return;
    }
    if (this.airborne && this.velocity.y < -3) {
      this.jolt = Math.max(this.jolt, clamp(-this.velocity.y / 18, 0, 0.8));
      this.audio.play('bump', 0.5);
      this.puffs.emit(this.position, { color: '#dcc094', count: 12, size: 0.7, spread: 2.2 });
    }
    const pace = Math.hypot(this.velocity.x, this.velocity.z);
    this.velocity.y = clamp((ground - this.position.y) / dt, -1, pace * 0.3);
    this.position.y = ground;
    this.airborne = false;
  }

  groundUnderWheels() {
    this.wheelGround = this.model.wheels.map((wheel) => {
      const spot = this.offset(wheel.x, wheel.z, FoodCart.probe);
      return this.collision.surfaceAt(spot.x, spot.z, this.position.y + 0.9);
    });
    return (this.wheelGround[0] + this.wheelGround[1] + this.wheelGround[2]) / 3;
  }

  /** Leans the cart to its three wheel contacts; in the air the nose follows the arc of the jump. */
  alignToGround(blend, dt = 0) {
    if (this.airborne) {
      this.tilt.pitch = damp(this.tilt.pitch, Math.atan2(this.velocity.y, Math.hypot(this.velocity.x, this.velocity.z) + 4) * 0.7, 2, dt);
      return;
    }
    this.groundUnderWheels();
    const [front, left, right] = this.wheelGround;
    this.tilt.pitch = lerp(this.tilt.pitch, Math.atan2(front - (left + right) / 2, 2.6), blend);
    this.tilt.roll = lerp(this.tilt.roll, Math.atan2(right - left, 1.9), blend);
  }

  /** The kitchen rides on springs: whatever jerks the wheels up or down, it lags behind. */
  flexBody(climb, push, dt) {
    const { heave, pitch, roll } = this.springs;
    if (!this.airborne) heave.speed -= clamp(climb - this.climb, -9, 9) * 0.34;
    this.climb = climb;
    heave.step(this.airborne ? 0.08 : 0, dt).limit(-0.17, 0.26);
    pitch.step(clamp(-push * 0.0065, -0.1, 0.1), dt).limit(-0.16, 0.16);
    roll.step(clamp(this.steer * this.speed * 0.009, -0.14, 0.14), dt).limit(-0.18, 0.18);
  }

  /** Dust behind the rear wheels, and dark smears whenever they slide. */
  markGround(sideways, controls, dt) {
    const isSliding = !this.airborne && (Math.abs(sideways) > 2.4 || (controls.brake && Math.abs(this.speed) > 5));
    if (isSliding) {
      for (const wheel of this.model.wheels.slice(1)) {
        const spot = this.offset(wheel.x, wheel.z, FoodCart.probe);
        spot.y = this.collision.surfaceAt(spot.x, spot.z, this.position.y);
        this.marks.drag(wheel, spot);
      }
    } else this.marks.lift();
    this.dustTimer -= dt;
    if (this.dustTimer > 0 || this.airborne || Math.abs(this.speed) < 2.5) return;
    if (this.thicket > 0) {
      this.dustTimer = 0.09;
      this.audio.play('rustle');
      this.puffs.emit(this.offset(0, 1, FoodCart.probe).setY(this.position.y + 2.6), { color: '#8fdc78', count: 3, size: 0.26, spread: 3.4, lift: -1.2, seconds: 1.3 });
      return;
    }
    const paved = this.collision.terrain.isPaved(this.position.x, this.position.z);
    this.dustTimer = isSliding || this.isBoosting ? 0.03 : paved ? 0.12 : 0.05;
    for (const side of [-0.9, 0.9]) {
      const spot = this.offset(side, -1.5, FoodCart.probe);
      spot.y += 0.2;
      this.puffs.emit(spot, { color: this.isBoosting ? '#fff3e0' : paved ? '#e6c79c' : '#cdbb84', size: isSliding ? 0.75 : 0.5, seconds: 0.85, lift: 0.9 });
    }
  }

  /** The cart parked: engine off, springs settling, lanterns still swinging. */
  idle(time, dt) {
    this.drive({ throttle: 0, steer: 0, brake: true, boost: false }, time, dt);
  }

  /** How far each wheel hangs from, or presses into, the leaning frame. */
  reachWithWheels(dt) {
    const riseForward = Math.tan(this.tilt.pitch);
    const riseRight = Math.tan(this.tilt.roll);
    this.model.wheels.forEach((wheel, index) => {
      const frame = this.position.y + wheel.z * riseForward + wheel.x * riseRight;
      const travel = this.airborne ? -CART_TUNING.wheelDroop : clamp(this.wheelGround[index] - frame, -CART_TUNING.wheelDroop, 0.14);
      wheel.travel = damp(wheel.travel, travel, 26, dt);
    });
  }

  present(time, dt) {
    const { root, chassis } = this.model;
    const { heave, pitch, roll } = this.springs;
    this.reachWithWheels(dt);
    root.position.copy(this.position);
    root.rotation.set(-this.tilt.pitch, this.yaw, this.tilt.roll, 'YXZ');
    chassis.position.y = heave.value + (Math.abs(this.speed) > 0.5 ? Math.sin(time * 34) * 0.006 : 0);
    chassis.rotation.set(pitch.value, 0, roll.value);
    this.model.present(time, dt, { steer: this.steer, rolled: this.rolled, swing: { x: -roll.value * 3.4, z: pitch.value * 3.4 } });
    root.updateMatrixWorld(true);
  }
}

FoodCart.probe = new THREE.Vector3();
