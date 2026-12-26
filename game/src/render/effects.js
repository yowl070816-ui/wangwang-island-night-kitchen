// Still water, chimney smoke, spring steam, fireflies, wheel dust and sparkles.

/** Pools and paddies: a sheet that repeats the evening sky and shivers a little. */
function createStillWaterMaterial(sky, tint, clarity) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTint: { value: new THREE.Color(tint) },
      uClarity: { value: clarity },
      uTop: sky.uniforms.uTop,
      uMiddle: sky.uniforms.uMiddle,
      uHorizon: sky.uniforms.uHorizon,
      uSunGlow: sky.uniforms.uSunGlow,
      uSunDirection: sky.uniforms.uSunDirection,
      uTime: ISLAND_UNIFORMS.uTime,
      uNight: ISLAND_UNIFORMS.uNight,
      uLanternMap: ISLAND_UNIFORMS.uLanternMap,
    },
    defines: { WORLD_SIZE: WORLD_SIZE.toFixed(1) },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTint;
      uniform float uClarity;
      uniform vec3 uTop;
      uniform vec3 uMiddle;
      uniform vec3 uHorizon;
      uniform vec3 uSunGlow;
      uniform vec3 uSunDirection;
      uniform float uTime;
      uniform float uNight;
      uniform sampler2D uLanternMap;
      varying vec3 vWorld;
      void main() {
        vec3 view = normalize(cameraPosition - vWorld);
        vec2 ripple = vec2(sin(vWorld.x * 1.7 + uTime * 1.1 + sin(vWorld.z * 1.3)), cos(vWorld.z * 1.9 - uTime * 0.9 + sin(vWorld.x * 1.1))) * 0.035;
        vec3 bounce = reflect(-view, normalize(vec3(ripple.x, 1.0, ripple.y)));
        vec3 sky = mix(uHorizon, uMiddle, smoothstep(0.0, 0.24, bounce.y));
        sky = mix(sky, uTop, smoothstep(0.2, 0.75, bounce.y));
        sky += uSunGlow * pow(max(dot(bounce, uSunDirection), 0.0), 8.0) * 0.8;
        float fresnel = mix(0.42, 0.92, pow(1.0 - max(view.y, 0.0), 1.6));
        vec3 body = uTint * mix(1.0, 0.42, uNight);
        vec3 color = mix(body, sky * 1.1, fresnel * uClarity);
        float glow = texture2D(uLanternMap, vWorld.xz / WORLD_SIZE + 0.5).r * uNight;
        color += vec3(1.0, 0.58, 0.26) * glow * (0.35 + 6.0 * abs(ripple.x));
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
}

const PUFFS_PER_VENT = 9;

/** Smoke and steam: every puff's whole life is computed on the GPU from one phase value. */
class SmokeColumns {
  constructor(vents) {
    const count = vents.length * PUFFS_PER_VENT;
    const origins = new Float32Array(count * 3);
    const traits = new Float32Array(count * 2);
    vents.forEach((vent, ventIndex) => {
      for (let puff = 0; puff < PUFFS_PER_VENT; puff += 1) {
        const index = ventIndex * PUFFS_PER_VENT + puff;
        origins.set([vent.x, vent.y, vent.z], index * 3);
        traits.set([puff / PUFFS_PER_VENT + ventIndex * 0.37, vent.size], index * 2);
      }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(origins, 3));
    geometry.setAttribute('trait', new THREE.BufferAttribute(traits, 2));
    this.uniforms = { uTime: ISLAND_UNIFORMS.uTime, uColor: { value: new THREE.Color() }, uPixels: { value: 700 } };
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        attribute vec2 trait;
        uniform float uTime;
        uniform float uPixels;
        varying float vLife;
        void main() {
          vLife = fract(uTime * 0.085 + trait.x);
          vec3 placed = position;
          placed.y += vLife * 9.0 * trait.y;
          placed.x += (vLife * vLife * 4.2 + sin(vLife * 7.0 + trait.x * 20.0) * 0.5) * trait.y;
          placed.z += (vLife * vLife * 1.6 + cos(vLife * 6.0 + trait.x * 31.0) * 0.4) * trait.y;
          vec4 view = viewMatrix * vec4(placed, 1.0);
          gl_PointSize = min(uPixels * trait.y * (0.7 + vLife * 2.4) / -view.z, 260.0);
          gl_Position = projectionMatrix * view;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying float vLife;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float disc = smoothstep(0.5, 0.32, length(p));
          float shade = 0.82 + 0.28 * smoothstep(0.1, -0.2, p.y + p.x * 0.4);
          gl_FragColor = vec4(uColor * shade, disc * 0.42 * smoothstep(0.0, 0.12, vLife) * smoothstep(1.0, 0.45, vLife));
        }
      `,
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
  }

  update(dayCycle, viewportHeight) {
    this.uniforms.uColor.value.copy(dayCycle.sky.uniforms.uHorizon.value).lerp(new THREE.Color('#ffffff'), 0.35);
    this.uniforms.uPixels.value = viewportHeight * 1.05;
  }
}

/** Fireflies drift in a box that follows the player, so the whole island seems full of them. */
class Fireflies {
  constructor(collision) {
    this.collision = collision;
    this.count = 150;
    this.positions = new Float32Array(this.count * 3);
    this.phases = new Float32Array(this.count);
    const random = createRandom(9);
    for (let index = 0; index < this.count; index += 1) {
      this.positions.set([random.range(-40, 40), 0, random.range(-40, 40)], index * 3);
      this.phases[index] = random.range(0, TAU);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute('phase', new THREE.BufferAttribute(this.phases, 1));
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: ISLAND_UNIFORMS.uTime, uNight: ISLAND_UNIFORMS.uNight },
      vertexShader: /* glsl */ `
        attribute float phase;
        uniform float uTime;
        uniform float uNight;
        varying float vShine;
        void main() {
          vec4 view = viewMatrix * vec4(position, 1.0);
          vShine = smoothstep(0.45, 0.95, uNight) * pow(0.5 + 0.5 * sin(uTime * 1.7 + phase * 5.0), 2.0);
          gl_PointSize = clamp(150.0 / -view.z, 2.0, 16.0);
          gl_Position = projectionMatrix * view;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vShine;
        void main() {
          float core = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
          gl_FragColor = vec4(vec3(0.95, 1.0, 0.42) * core * core * vShine * 3.2, 1.0);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
  }

  update(time, focus) {
    const wrap = (value, center) => center + ((((value - center + 40) % 80) + 80) % 80) - 40;
    for (let index = 0; index < this.count; index += 1) {
      const phase = this.phases[index];
      const x = wrap(this.positions[index * 3] + Math.sin(time * 0.6 + phase * 3) * 0.012, focus.x);
      const z = wrap(this.positions[index * 3 + 2] + Math.cos(time * 0.5 + phase * 4) * 0.012, focus.z);
      const ground = Math.max(this.collision.terrain.heightAt(x, z), 0);
      this.positions.set([x, ground + 1.1 + Math.sin(time * 0.8 + phase) * 0.7, z], index * 3);
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}

/** A small recycled pool of soft puffs for wheel dust, splashes and pickup sparkles. */
class PuffPool {
  constructor(size = 160) {
    this.size = size;
    this.next = 0;
    this.velocities = Array.from({ length: size }, () => new THREE.Vector3());
    const geometry = new THREE.BufferGeometry();
    this.positions = new THREE.BufferAttribute(new Float32Array(size * 3), 3);
    this.colors = new THREE.BufferAttribute(new Float32Array(size * 3), 3);
    this.traits = new THREE.BufferAttribute(new Float32Array(size * 3), 3);
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('color', this.colors);
    geometry.setAttribute('trait', this.traits);
    const material = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute vec3 color;
        attribute vec3 trait;
        varying vec3 vColor;
        varying float vLeft;
        void main() {
          vColor = color;
          vLeft = trait.x;
          vec4 view = viewMatrix * vec4(position, 1.0);
          gl_PointSize = trait.x > 0.0 ? trait.y * (1.6 - trait.x * 0.7) * 620.0 / -view.z : 0.0;
          gl_Position = projectionMatrix * view;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vLeft;
        void main() {
          float disc = smoothstep(0.5, 0.16, length(gl_PointCoord - 0.5));
          gl_FragColor = vec4(vColor, disc * min(vLeft * 0.9, 0.5));
        }
      `,
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 9;
    this.shade = new THREE.Color();
  }

  /** `trait` holds remaining life, size and fade speed. */
  emit(position, { color, size = 0.5, seconds = 0.9, spread = 0.6, lift = 1, count = 1 }) {
    for (let puff = 0; puff < count; puff += 1) {
      const index = this.next;
      this.next = (this.next + 1) % this.size;
      const jitter = () => (Math.random() - 0.5) * spread;
      this.positions.setXYZ(index, position.x + jitter(), position.y + jitter() * 0.3, position.z + jitter());
      this.velocities[index].set(jitter() * 2.5, lift * (0.5 + Math.random()), jitter() * 2.5);
      this.shade.set(color).toArray(this.colors.array, index * 3);
      this.traits.setXYZ(index, 1, size * (0.7 + Math.random() * 0.6), 1 / seconds);
    }
    this.colors.needsUpdate = true;
  }

  update(dt) {
    for (let index = 0; index < this.size; index += 1) {
      const life = this.traits.getX(index);
      if (life <= 0) continue;
      const velocity = this.velocities[index];
      this.traits.setX(index, life - dt * this.traits.getZ(index));
      this.positions.setXYZ(index, this.positions.getX(index) + velocity.x * dt, this.positions.getY(index) + velocity.y * dt, this.positions.getZ(index) + velocity.z * dt);
      velocity.multiplyScalar(Math.exp(-2.2 * dt));
    }
    this.positions.needsUpdate = true;
    this.traits.needsUpdate = true;
  }
}
