// Things you can knock over: small rigid bodies that tumble, roll, bounce, float and fall asleep.

const PROP_GRAVITY = 19;
const PROP_STEP = 1 / 120;
const TIDY_DISTANCE = 110;
const LISTENING_DISTANCE = 26;

/** `count` contact points around a rim of the given radius and height. */
const rim = (radius, y, count) => Array.from({ length: count }, (_, index) => new THREE.Vector3(Math.cos((index / count) * TAU) * radius, y, Math.sin((index / count) * TAU) * radius));

/** Mass is relative to a crate; `inertia` is the squared radius of gyration; `contacts` touch the ground. */
const PROP_KINDS = {
  crate: {
    mass: 1, reach: 0.47, rest: 0.45, inertia: 0.14, bounce: 0.18, friction: 0.62,
    contacts: [-0.45, 0.45].flatMap((x) => [-0.45, 0.45].flatMap((y) => [-0.45, 0.45].map((z) => new THREE.Vector3(x, y, z)))),
    build(builder) {
      builder.box(0.8, 0.8, 0.8, '#c58546');
      for (const a of [-0.4, 0.4]) {
        for (const b of [-0.4, 0.4]) {
          builder.box(0.9, 0.12, 0.12, '#8d5738', { y: a, z: b });
          builder.box(0.12, 0.9, 0.12, '#8d5738', { x: a, z: b });
          builder.box(0.12, 0.12, 0.9, '#8d5738', { x: a, y: b });
        }
        builder.box(0.05, 0.13, 1.02, '#a96b3f', { x: a * 1.03, rx: Math.PI / 4 });
        builder.box(1.02, 0.13, 0.05, '#a96b3f', { z: a * 1.03, rz: Math.PI / 4 });
      }
    },
  },
  barrel: {
    mass: 1.3, reach: 0.47, rest: 0.52, inertia: 0.13, bounce: 0.22, friction: 0.5,
    contacts: [...rim(0.38, -0.52, 8), ...rim(0.46, 0, 8), ...rim(0.38, 0.52, 8)],
    build(builder) {
      builder.tube(0.46, 0.38, 0.52, '#a5623c', { y: -0.26, sides: 14, smooth: true });
      builder.tube(0.38, 0.46, 0.52, '#a5623c', { y: 0.26, sides: 14, smooth: true });
      for (const [y, radius] of [[-0.42, 0.4], [-0.16, 0.45], [0.16, 0.45], [0.42, 0.4]]) builder.tube(radius + 0.02, radius + 0.02, 0.07, '#4d4560', { y, sides: 14, smooth: true });
      builder.tube(0.31, 0.31, 0.02, '#d9a05b', { y: 0.525, sides: 14 });
    },
  },
  basket: {
    mass: 0.7, reach: 0.45, rest: 0.24, inertia: 0.1, bounce: 0.15, friction: 0.6,
    contacts: [...rim(0.36, -0.24, 8), ...rim(0.5, 0.2, 8), new THREE.Vector3(0, 0.5, 0)],
    build(builder) {
      builder.tube(0.5, 0.36, 0.46, '#e0b066', { sides: 14, smooth: true });
      builder.torus(0.49, 0.055, '#b87a42', { y: 0.22, rx: Math.PI / 2, sides: 14, round: 5 });
      builder.torus(0.42, 0.04, '#b87a42', { y: -0.04, rx: Math.PI / 2, sides: 14, round: 4 });
      for (let fruit = 0; fruit < 7; fruit += 1) {
        const ring = fruit === 6 ? 0 : 0.27;
        builder.foliage(0.17, 0.16, 0.17, ['#ff8547', '#ffc94f', '#ff6a4a'][fruit % 3], { x: Math.cos(fruit * 1.05) * ring, y: fruit === 6 ? 0.36 : 0.25, z: Math.sin(fruit * 1.05) * ring });
      }
    },
  },
  melon: {
    mass: 0.35, reach: 0.31, rest: 0.31, inertia: 0.04, bounce: 0.42, friction: 0.5,
    contacts: null,
    build(builder) {
      builder.bead(0.31, 0.3, 0.31, '#5fb45a');
      for (let stripe = 0; stripe < 4; stripe += 1) builder.torus(0.29, 0.035, '#2f7d4f', { ry: (stripe / 4) * Math.PI, sides: 12, round: 3 });
      builder.bar([0, 0.27, 0], [0.06, 0.4, 0], 0.03, '#7a5a3a');
    },
  },
};

class LooseProps {
  constructor(collision) {
    this.collision = collision;
    this.bodies = [];
    this.meshes = {};
  }

  /** Stands a body on the surface below; `stacked` lifts it onto whatever is already there. */
  add(kindName, x, z, yaw = 0, stacked = 0) {
    const kind = PROP_KINDS[kindName];
    const { normal } = LooseProps;
    const ground = this.readGround(x, z, Infinity, normal);
    const lift = kind.rest + stacked;
    const position = new THREE.Vector3(x + normal.x * lift, ground + normal.y * lift, z + normal.z * lift);
    const turn = new THREE.Quaternion().setFromUnitVectors(LooseProps.up, normal).multiply(new THREE.Quaternion().setFromAxisAngle(LooseProps.up, yaw));
    this.bodies.push({
      kind, kindName, position, turn, velocity: new THREE.Vector3(), spin: new THREE.Vector3(),
      home: { position: position.clone(), turn: turn.clone() }, awake: false, moved: false, quiet: 0,
    });
  }

  /** A market corner: two stacked crates, a barrel, a full basket and a couple of melons. */
  addPile(x, z, yaw) {
    const put = (kind, localX, localZ, turn = 0, stacked = 0) => this.add(kind, x + localX * Math.cos(yaw) + localZ * Math.sin(yaw), z - localX * Math.sin(yaw) + localZ * Math.cos(yaw), yaw + turn, stacked);
    put('crate', -0.1, 0);
    put('crate', -0.05, 0.03, 0.4, 0.92);
    put('crate', -0.2, -1.05, 0.15);
    put('barrel', 1, 0.1);
    put('basket', -1.15, 0.25);
    put('melon', -0.75, 1);
    put('melon', -0.1, 0.95);
  }

  isNear(x, z, reach) {
    return this.bodies.some(({ position }) => Math.hypot(position.x - x, position.z - z) < reach);
  }

  finish(scene, material) {
    for (const [kindName, kind] of Object.entries(PROP_KINDS)) {
      const members = this.bodies.filter((body) => body.kindName === kindName);
      const builder = new MeshBuilder();
      kind.build(builder);
      const mesh = new THREE.InstancedMesh(builder.toGeometry(), material, members.length);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.layers.set(1);
      this.meshes[kindName] = mesh;
      members.forEach((body, slot) => {
        body.slot = slot;
        this.draw(body);
      });
      scene.add(mesh);
    }
  }

  draw(body) {
    const mesh = this.meshes[body.kindName];
    mesh.setMatrixAt(body.slot, LooseProps.matrix.compose(body.position, body.turn, LooseProps.one));
    mesh.instanceMatrix.needsUpdate = true;
  }

  wake(body) {
    body.awake = true;
    body.moved = true;
    body.quiet = 0;
  }

  /** Height under a point plus the slope there; ledges count as flat so nothing slides off a deck. */
  readGround(x, z, feet, normal) {
    const reach = 0.3;
    const height = this.collision.surfaceAt(x, z, feet);
    const slope = (dx, dz) => {
      const rise = this.collision.surfaceAt(x + dx, z + dz, feet) - height;
      return Math.abs(rise) > 0.45 ? 0 : rise / reach;
    };
    normal.set(-slope(reach, 0), 1, -slope(0, reach)).normalize();
    return height;
  }

  /** Changes a body's motion by an impulse (per unit mass) acting at an offset from its centre. */
  strike(body, offset, impulse) {
    body.velocity.add(impulse);
    body.spin.addScaledVector(LooseProps.torque.crossVectors(offset, impulse), 1 / body.kind.inertia);
  }

  /** Stops one contact point entering the ground, with friction that turns sliding into rolling. */
  touchGround(body, offset, normal) {
    const { inertia, bounce, friction } = body.kind;
    const { slip, lever, impulse } = LooseProps;
    slip.crossVectors(body.spin, offset).add(body.velocity);
    const into = slip.dot(normal);
    if (into >= 0) return;
    const resist = (direction) => 1 + lever.crossVectors(offset, direction).lengthSq() / inertia;
    const press = (-into * (1 + (into < -1.4 ? bounce : 0))) / resist(normal);
    this.impact = Math.max(this.impact, -into);
    slip.addScaledVector(normal, -into);
    const sliding = slip.length();
    impulse.copy(normal).multiplyScalar(press);
    if (sliding > 0.001) {
      slip.divideScalar(sliding);
      impulse.addScaledVector(slip, -Math.min(friction * press, sliding / resist(slip)));
    }
    this.strike(body, offset, impulse);
  }

  settleOnGround(body) {
    const { position, turn, kind } = body;
    const { normal, offset } = LooseProps;
    const ground = this.readGround(position.x, position.z, position.y, normal);
    let deepest = 0;
    const press = () => {
      const depth = (ground - (position.y + offset.y)) * normal.y - offset.x * normal.x - offset.z * normal.z;
      if (depth <= 0) return;
      deepest = Math.max(deepest, depth);
      this.touchGround(body, offset, normal);
    };
    if (kind.contacts) {
      for (const contact of kind.contacts) {
        offset.copy(contact).applyQuaternion(turn);
        press();
      }
    } else {
      offset.copy(normal).multiplyScalar(-kind.reach);
      press();
    }
    if (deepest > 0.004) position.addScaledVector(normal, (deepest - 0.004) * 0.7);
    return deepest > 0;
  }

  bounceOffWalls(body) {
    const { position, velocity, kind } = body;
    const push = this.collision.pushOut(position, kind.reach, position.y - kind.reach);
    const depth = Math.hypot(push.x, push.z);
    if (depth < 0.0001) return;
    const into = (velocity.x * push.x + velocity.z * push.z) / depth;
    if (into >= 0) return;
    this.impact = Math.max(this.impact, -into);
    velocity.x -= (push.x / depth) * into * (1 + kind.bounce);
    velocity.z -= (push.z / depth) * into * (1 + kind.bounce);
  }

  integrate(body, dt) {
    const { position, velocity, spin, turn, kind } = body;
    velocity.y -= PROP_GRAVITY * dt;
    const sunk = clamp((0.12 + kind.reach - position.y) / (kind.reach * 2), 0, 1);
    if (sunk > 0) velocity.y += sunk * PROP_GRAVITY * 1.9 * dt;
    velocity.multiplyScalar(Math.exp(-(0.12 + sunk * 2.2) * dt));
    spin.multiplyScalar(Math.exp(-(0.7 + sunk * 1.6) * dt));
    position.addScaledVector(velocity, dt);
    const speed = spin.length();
    if (speed > 0.0001) turn.premultiply(LooseProps.twist.setFromAxisAngle(LooseProps.lever.copy(spin).divideScalar(speed), speed * dt)).normalize();
    const touching = this.settleOnGround(body);
    this.bounceOffWalls(body);
    const isCalm = touching && velocity.lengthSq() + spin.lengthSq() * kind.inertia < 0.035;
    body.quiet = isCalm ? body.quiet + dt : 0;
    if (body.quiet > 0.45) {
      body.awake = false;
      velocity.set(0, 0, 0);
      spin.set(0, 0, 0);
    }
  }

  /** Two bodies as touching spheres: enough for stacks to topple and melons to scatter. */
  separate(body, other) {
    const { gap, impulse } = LooseProps;
    gap.subVectors(other.position, body.position);
    const distance = gap.length() || 0.001;
    const overlap = body.kind.reach + other.kind.reach - distance;
    if (overlap <= 0) return;
    gap.divideScalar(distance);
    const closing = impulse.subVectors(body.velocity, other.velocity).dot(gap);
    if (!other.awake && closing < 0.25 && overlap < 0.05) return;
    this.wake(other);
    const share = other.kind.mass / (body.kind.mass + other.kind.mass);
    body.position.addScaledVector(gap, -overlap * share * 0.6);
    other.position.addScaledVector(gap, overlap * (1 - share) * 0.6);
    if (closing <= 0) return;
    this.impact = Math.max(this.impact, closing);
    body.velocity.addScaledVector(gap, -closing * 1.15 * share);
    other.velocity.addScaledVector(gap, closing * 1.15 * (1 - share));
  }

  /** Knocks a body away from something heavy that moves with `motion` along a level normal. */
  shove(body, normalX, normalZ, overlap, motion, eagerness) {
    const { offset, impulse } = LooseProps;
    const { velocity, position, kind } = body;
    this.wake(body);
    position.x += normalX * overlap;
    position.z += normalZ * overlap;
    const closing = (motion.x - velocity.x) * normalX + (motion.z - velocity.z) * normalZ;
    if (closing <= 0) return 0;
    offset.set(-normalX * kind.reach, -kind.reach * 0.35, -normalZ * kind.reach);
    this.strike(body, offset, impulse.set(normalX * closing * eagerness, closing * 0.2, normalZ * closing * eagerness));
    this.impact = Math.max(this.impact, closing);
    return closing;
  }

  meetCart(body, cart) {
    const contact = cart.findContact(body.position, body.kind.reach);
    if (!contact) return;
    const closing = this.shove(body, contact.x, contact.z, contact.overlap, contact.motion, 1.12);
    if (closing > 0.5) cart.feelObstacle(contact.x, contact.z, closing * body.kind.mass);
  }

  meetPup(body, pup) {
    const awayX = body.position.x - pup.position.x;
    const awayZ = body.position.z - pup.position.z;
    const height = body.position.y - pup.position.y;
    const distance = Math.hypot(awayX, awayZ) || 0.001;
    const overlap = PLAYER_RADIUS + body.kind.reach - distance;
    if (overlap <= 0 || height < -0.4 || height > 1.5) return;
    const yielding = 1 / (1 + body.kind.mass);
    pup.position.x -= (awayX / distance) * overlap * (1 - yielding);
    pup.position.z -= (awayZ / distance) * overlap * (1 - yielding);
    this.shove(body, awayX / distance, awayZ / distance, overlap * yielding, pup.velocity, 0.5 + yielding * 0.75);
  }

  /** Islanders put things back once nobody is around to see them do it. */
  tidy(body, traveller) {
    if (body.home.position.distanceTo(traveller) < TIDY_DISTANCE || body.position.distanceTo(traveller) < TIDY_DISTANCE) return;
    body.position.copy(body.home.position);
    body.turn.copy(body.home.turn);
    body.velocity.set(0, 0, 0);
    body.spin.set(0, 0, 0);
    body.awake = false;
    body.moved = false;
    this.draw(body);
  }

  update(dt, { cart, pup, onFoot, audio }) {
    const traveller = onFoot ? pup.position : cart.position;
    const steps = Math.max(1, Math.ceil(dt / PROP_STEP));
    for (const body of this.bodies) {
      if (Math.abs(body.position.x - cart.position.x) < 4 && Math.abs(body.position.z - cart.position.z) < 4) this.meetCart(body, cart);
      if (onFoot && Math.abs(body.position.x - pup.position.x) < 2) this.meetPup(body, pup);
      if (body.moved) this.tidy(body, traveller);
      if (!body.awake) continue;
      this.impact = 0;
      for (const other of this.bodies) if (other !== body && Math.abs(other.position.x - body.position.x) < 1 && Math.abs(other.position.z - body.position.z) < 1) this.separate(body, other);
      for (let step = 0; step < steps && body.awake; step += 1) this.integrate(body, dt / steps);
      this.draw(body);
      if (this.impact > 2.2 && body.position.distanceTo(traveller) < LISTENING_DISTANCE) audio.play('knock', clamp(this.impact / 11, 0.12, 0.8));
    }
  }
}

LooseProps.up = new THREE.Vector3(0, 1, 0);
LooseProps.one = new THREE.Vector3(1, 1, 1);
LooseProps.matrix = new THREE.Matrix4();
LooseProps.twist = new THREE.Quaternion();
for (const name of ['normal', 'offset', 'slip', 'lever', 'impulse', 'torque', 'gap']) LooseProps[name] = new THREE.Vector3();
