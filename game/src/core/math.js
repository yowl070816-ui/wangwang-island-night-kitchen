// Small numeric helpers, springs, seeded randomness and value noise shared by every module.

const TAU = Math.PI * 2;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const lerp = (from, to, t) => from + (to - from) * t;

function smoothstep(edge0, edge1, value) {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Frame-rate independent easing toward a target: `rate` is how many e-folds happen per second. */
const damp = (current, target, rate, dt) => lerp(target, current, Math.exp(-rate * dt));

/** Shortest signed turn from one angle to another, in -PI..PI. */
function angleDelta(from, to) {
  const delta = (to - from) % TAU;
  return delta > Math.PI ? delta - TAU : delta < -Math.PI ? delta + TAU : delta;
}

/** A damped spring: feed it knocks through `speed`, then let it settle toward a target. */
class Spring {
  constructor(stiffness, damping) {
    this.stiffness = stiffness;
    this.damping = damping;
    this.value = 0;
    this.speed = 0;
  }

  step(target, dt) {
    this.speed += ((target - this.value) * this.stiffness - this.speed * this.damping) * dt;
    this.value += this.speed * dt;
    return this;
  }

  /** Stops hard at the end of its travel. */
  limit(low, high) {
    if (this.value < low || this.value > high) this.speed = 0;
    this.value = clamp(this.value, low, high);
    return this;
  }
}

/** Mulberry32: the same seed always lays out the same island. */
function createRandom(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (low, high) => low + (high - low) * next(),
    pick: (list) => list[Math.floor(next() * list.length)],
  };
}

function hashLattice(ix, iz) {
  let hash = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in -1..1. */
function valueNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const top = lerp(hashLattice(ix, iz), hashLattice(ix + 1, iz), u);
  const bottom = lerp(hashLattice(ix, iz + 1), hashLattice(ix + 1, iz + 1), u);
  return lerp(top, bottom, v) * 2 - 1;
}

function fractalNoise(x, z, octaves) {
  let sum = 0;
  let amplitude = 0.5;
  let frequency = 1;
  for (let octave = 0; octave < octaves; octave += 1) {
    sum += valueNoise(x * frequency + octave * 17.3, z * frequency - octave * 9.1) * amplitude;
    amplitude *= 0.5;
    frequency *= 2.03;
  }
  return sum;
}
