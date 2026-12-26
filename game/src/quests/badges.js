// Ten golden bone badges tucked away off the road. Each one enlarges the cart's steam boiler.

const BADGE_BOOST_BONUS = 0.12;

function createBoneGeometry() {
  const bone = new MeshBuilder();
  bone.tube(0.12, 0.12, 0.7, '#ffd24d', { rz: Math.PI / 2, sides: 10, glow: 0.01 });
  for (const end of [-1, 1]) for (const lobe of [-1, 1]) bone.ball(0.18, 0.18, 0.14, '#ffe38a', { x: end * 0.38, y: lobe * 0.13, glow: 0.01 });
  return bone.toGeometry();
}

class BadgeHunt {
  constructor(scene, collision, material) {
    const geometry = createBoneGeometry();
    this.found = new Set();
    this.badges = BADGE_SPOTS.map((spot, index) => {
      const mesh = new THREE.Mesh(geometry, material);
      const clear = { x: spot.x, z: spot.z };
      for (let pass = 0; pass < 6; pass += 1) collision.pushOut(clear, 0.8, collision.terrain.heightAt(clear.x, clear.z));
      mesh.position.set(clear.x, Math.max(collision.surfaceAt(clear.x, clear.z), 0) + 1, clear.z);
      mesh.castShadow = true;
      scene.add(mesh);
      return { index, mesh, hint: spot.hint, x: clear.x, z: clear.z, baseY: mesh.position.y };
    });
  }

  restore(indices) {
    indices.forEach((index) => this.found.add(index));
    this.badges.forEach((badge) => { badge.mesh.visible = !this.found.has(badge.index); });
  }

  get boostCapacity() {
    return 1 + this.found.size * BADGE_BOOST_BONUS;
  }

  /** Returns the badge picked up this frame, if any. */
  update(time, position) {
    let collected = null;
    for (const badge of this.badges) {
      if (this.found.has(badge.index)) continue;
      badge.mesh.rotation.y = time * 1.8 + badge.index;
      badge.mesh.position.y = badge.baseY + Math.sin(time * 2.2 + badge.index) * 0.14;
      if (Math.hypot(position.x - badge.x, position.z - badge.z) < 1.9 && Math.abs(position.y + 1 - badge.baseY) < 2.6) collected = badge;
    }
    if (collected) {
      this.found.add(collected.index);
      collected.mesh.visible = false;
    }
    return collected;
  }
}
