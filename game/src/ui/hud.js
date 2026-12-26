// Everything drawn over the world while playing: order ticket, clock, prompt, gauges and place names.

const byId = (id) => document.getElementById(id);

class Hud {
  constructor(chart) {
    this.root = byId('hud');
    this.miniMap = new MiniMap(byId('minimap'), chart);
    this.ticket = byId('ticket');
    this.prompt = byId('prompt');
    this.toasts = byId('toasts');
    this.tags = LANDMARKS.map((landmark) => this.createTag(landmark));
    this.projected = new THREE.Vector3();
    this.shown = {};
  }

  setVisible(isVisible) {
    this.root.hidden = !isVisible;
  }

  /** Writes to the page only when a value really changed. */
  write(id, text) {
    if (this.shown[id] === text) return;
    this.shown[id] = text;
    byId(id).textContent = text;
  }

  createTag(landmark) {
    const tag = document.createElement('div');
    tag.className = 'place-tag';
    tag.style.setProperty('--tint', landmark.color);
    const name = document.createElement('b');
    name.textContent = landmark.name;
    const distance = document.createElement('span');
    tag.append(name, distance);
    byId('place-tags').append(tag);
    return { tag, distance, landmark };
  }

  updateTicket(quests) {
    const { order, stage, index } = quests;
    this.write('ticket-number', quests.isFinished ? 'Night off' : `Order ${index + 1} of ${ORDERS.length}`);
    this.write('ticket-dish', quests.isFinished ? 'Free roam' : order.dish);
    this.write('ticket-objective', quests.describeObjective());
    const pips = stage === STAGES.GATHER ? `${'●'.repeat(quests.gathered.size)}${'○'.repeat(order.pickups.length - quests.gathered.size)}` : '';
    this.write('ticket-pips', pips);
    const delivering = stage === STAGES.DELIVER;
    byId('ticket-timer').hidden = !delivering;
    if (!delivering) return;
    const left = Math.ceil(quests.timeLeft);
    const clock = Math.abs(left);
    this.write('ticket-time', `${left < 0 ? 'late ' : ''}${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, '0')}`);
    const share = clamp(quests.timeLeft / quests.timeLimit, 0, 1);
    byId('ticket-bar').style.transform = `scaleX(${share.toFixed(3)})`;
    this.ticket.classList.toggle('is-late', share < 0.25);
  }

  updatePurse(quests, badges, dayCycle) {
    this.write('coins', String(quests.coins));
    this.write('badge-count', `${badges.found.size}/${BADGE_SPOTS.length}`);
    const minutes = 18 * 60 + 20 + dayCycle.time * 330;
    this.write('clock', `${Math.floor(minutes / 60)}:${String(Math.floor((minutes % 60) / 5) * 5).padStart(2, '0')}`);
  }

  updateGauge(cart, driving) {
    byId('gauge').hidden = !driving;
    if (!driving) return;
    this.write('speed', String(Math.round(Math.abs(cart.speed) * 3.6)));
    byId('boost-bar').style.transform = `scaleX(${(cart.boost / cart.boostCapacity).toFixed(3)})`;
  }

  showPrompt(key, label) {
    this.prompt.hidden = !label;
    if (!label) return;
    this.write('prompt-key', key);
    this.write('prompt-label', label);
  }

  /** Floats landmark names over the horizon while they are far away and in view. */
  updateTags(camera, traveller, isHidden) {
    for (const { tag, distance, landmark } of this.tags) {
      const metres = Math.hypot(landmark.x - traveller.x, landmark.z - traveller.z);
      this.projected.set(landmark.x, landmark.baseY + landmark.tagHeight, landmark.z).project(camera);
      const { x, y, z } = this.projected;
      const left = ((x + 1) / 2) * innerWidth;
      const top = ((1 - y) / 2) * innerHeight;
      const isBehindTicket = left < this.ticket.offsetWidth + 130 && top < this.ticket.offsetHeight + 80;
      const isBehindPurse = left > innerWidth - 480 && top < 125;
      const inView = !isHidden && !isBehindTicket && !isBehindPurse && metres > 62 && z < 1 && Math.abs(x) < 0.92 && y > -0.75 && y < 0.86;
      tag.hidden = !inView;
      if (!inView) continue;
      tag.style.transform = `translate(-50%, -100%) translate(${left}px, ${top}px) scale(${lerp(1.05, 0.82, clamp(metres / 450, 0, 1)).toFixed(3)})`;
      distance.textContent = `${Math.round(metres / 10) * 10} m`;
    }
  }

  toast(text, tone = 'plain') {
    const note = document.createElement('div');
    note.className = `toast toast-${tone}`;
    note.textContent = text;
    this.toasts.append(note);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
    setTimeout(() => note.remove(), 4200);
  }
}
