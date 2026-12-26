// The stove: ten-second cooking games, each drawn on one canvas and scored from 0 to 1.

const KITCHEN = { width: 720, height: 400 };
const RHYTHM_KEYS = ['left', 'forward', 'back', 'right'];
const RHYTHM_LABELS = { left: 'A', forward: 'W', back: 'S', right: 'D' };

const PEN_FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

function drawRounded(pen, x, y, width, height, radius, fill) {
  pen.beginPath();
  pen.roundRect(x, y, width, height, radius);
  pen.fillStyle = fill;
  pen.fill();
}

function drawBlob(pen, x, y, radiusX, radiusY, fill, turn = 0) {
  pen.beginPath();
  pen.ellipse(x, y, radiusX, radiusY, turn, 0, TAU);
  pen.fillStyle = fill;
  pen.fill();
}

function drawLabel(pen, text, x, y, size, color, align = 'center') {
  pen.font = `800 ${size}px ${PEN_FONT}`;
  pen.textAlign = align;
  pen.textBaseline = 'middle';
  pen.fillStyle = color;
  pen.fillText(text, x, y);
}

/** Stop the sweeping needle in the golden zone; each hit flips a piece on the grill. */
class FlipGame {
  constructor({ rounds, speed, food, title }) {
    Object.assign(this, { rounds, speed, food, title });
    this.hint = 'SPACE when the needle is in the gold';
    this.results = [];
    this.needle = 0;
    this.flip = 0;
    this.placeZone();
  }

  placeZone() {
    this.zone = 0.25 + Math.random() * 0.5;
    this.zoneWidth = 0.15 - this.results.length * 0.012;
  }

  update(dt, input, sound) {
    this.flip = Math.max(0, this.flip - dt * 1.9);
    this.needle += dt * this.speed * (1 + this.results.length * 0.12);
    if (!input.wasPressed('jump')) return;
    const position = this.needlePosition();
    const miss = Math.abs(position - this.zone);
    this.results.push(clamp(1.25 - miss / this.zoneWidth, 0, 1));
    this.flip = 1;
    sound(miss < this.zoneWidth ? 'sizzle' : 'clank');
    this.placeZone();
  }

  needlePosition() {
    return Math.abs(((this.needle * 0.5) % 1) * 2 - 1);
  }

  get isDone() {
    return this.results.length >= this.rounds && this.flip === 0;
  }

  get score() {
    return this.results.reduce((sum, value) => sum + value, 0) / this.rounds;
  }

  draw(pen, time) {
    drawRounded(pen, 90, 150, 540, 124, 26, '#3a2c4a');
    for (let bar = 0; bar < 14; bar += 1) drawRounded(pen, 108 + bar * 37, 158, 9, 108, 4, '#594569');
    for (let ember = 0; ember < 18; ember += 1) drawBlob(pen, 116 + ember * 29, 282 + Math.sin(time * 7 + ember) * 3, 13, 8 + Math.sin(time * 9 + ember * 2) * 3, ember % 2 ? '#ff7a3d' : '#ffc04d');
    for (let piece = 0; piece < this.rounds; piece += 1) {
      const active = piece === this.results.length - 1 ? Math.sin(this.flip * Math.PI) : 0;
      const x = 360 + (piece - (this.rounds - 1) / 2) * 104;
      this.drawFood(pen, x, 206 - active * 84, piece < this.results.length ? this.results[piece] : -1, active);
    }
    drawRounded(pen, 90, 318, 540, 30, 15, '#2a2038');
    drawRounded(pen, 90 + (this.zone - this.zoneWidth) * 540, 318, this.zoneWidth * 1080, 30, 13, '#b8762c');
    drawRounded(pen, 90 + (this.zone - this.zoneWidth * 0.42) * 540, 318, this.zoneWidth * 454, 30, 12, '#ffd24d');
    drawRounded(pen, 84 + this.needlePosition() * 540, 308, 12, 50, 6, '#fff6e2');
  }

  drawFood(pen, x, y, cooked, turn) {
    const tone = cooked < 0 ? '#ffd9c4' : cooked > 0.6 ? '#e8803f' : '#8a5140';
    if (this.food === 'squid') {
      drawRounded(pen, x - 3, y - 50, 6, 122, 3, '#d9b27a');
      for (let part = 0; part < 3; part += 1) drawBlob(pen, x, y - 28 + part * 27, 27, 13, tone, turn * 2 + 0.2);
      drawBlob(pen, x - 7, y - 31, 3.4, 3.4, '#33203c');
      drawBlob(pen, x + 7, y - 31, 3.4, 3.4, '#33203c');
    } else {
      drawBlob(pen, x, y + 6, 40, 23, cooked > 0.6 ? '#e2a355' : cooked < 0 ? '#fff1d9' : '#a56b4a', turn);
      for (let pleat = -2; pleat <= 2; pleat += 1) drawBlob(pen, x + pleat * 13, y - 12 + Math.abs(pleat) * 4, 8, 9, cooked < 0 ? '#ffe3bd' : '#f0bd72');
    }
  }
}

/** Notes roll toward the cutting board; press the matching key as each one lands. */
class RhythmGame {
  constructor({ count, gap, title, food }) {
    Object.assign(this, { count, title, food });
    this.hint = 'W A S D as each note reaches the ring';
    this.clock = -1.6;
    this.notes = Array.from({ length: count }, (_, index) => ({ at: index * gap, key: RHYTHM_KEYS[Math.floor(Math.random() * RHYTHM_KEYS.length)], result: null }));
    this.pulse = 0;
  }

  update(dt, input, sound) {
    this.clock += dt;
    this.pulse = Math.max(0, this.pulse - dt * 4);
    for (const note of this.notes) if (note.result === null && this.clock - note.at > 0.24) note.result = 0;
    const pressed = RHYTHM_KEYS.find((key) => input.wasPressed(key));
    if (!pressed) return;
    const note = this.notes.find((candidate) => candidate.result === null && Math.abs(candidate.at - this.clock) < 0.3);
    if (!note) return;
    const timing = Math.abs(note.at - this.clock);
    note.result = note.key === pressed ? clamp(1.2 - timing * 3, 0, 1) : 0;
    this.pulse = 1;
    sound(note.result > 0.4 ? 'chop' : 'clank');
  }

  get isDone() {
    return this.clock > this.notes[this.count - 1].at + 0.7;
  }

  get score() {
    return this.notes.reduce((sum, note) => sum + (note.result ?? 0), 0) / this.count;
  }

  draw(pen, time) {
    const hits = this.notes.filter((note) => note.result > 0.4).length;
    if (this.food === 'rice') this.drawRiceBalls(pen, hits);
    else this.drawHotPot(pen, time, hits);
    drawRounded(pen, 60, 292, 600, 66, 33, '#2a2038');
    pen.lineWidth = 6;
    pen.strokeStyle = '#ffd24d';
    pen.beginPath();
    pen.arc(140, 325, 29 + this.pulse * 7, 0, TAU);
    pen.stroke();
    for (const note of this.notes) {
      const x = 140 + (note.at - this.clock) * 235;
      if (x < 76 || x > 640 || note.result > 0.4) continue;
      drawBlob(pen, x, 325, 24, 24, note.result === 0 ? '#5b4a68' : { left: '#ff7d6b', forward: '#5fd0b2', back: '#7f9cff', right: '#ffb04d' }[note.key]);
      drawLabel(pen, RHYTHM_LABELS[note.key], x, 326, 25, '#fffaf0');
    }
  }

  drawRiceBalls(pen, hits) {
    drawRounded(pen, 150, 226, 420, 30, 12, '#b9773f');
    for (let ball = 0; ball < 3; ball += 1) {
      const formed = clamp(hits / this.count * 3 - ball, 0, 1);
      const x = 240 + ball * 120;
      const squash = 1 + this.pulse * 0.12;
      pen.save();
      pen.translate(x, 226);
      pen.scale(squash, 1 / squash);
      pen.beginPath();
      pen.moveTo(-46 - formed * 4, 0);
      pen.quadraticCurveTo(-50, -34, -10, lerp(-44, -88, formed));
      pen.quadraticCurveTo(0, lerp(-46, -98, formed), 10, lerp(-44, -88, formed));
      pen.quadraticCurveTo(50, -34, 46 + formed * 4, 0);
      pen.closePath();
      pen.fillStyle = '#fffaf0';
      pen.fill();
      pen.restore();
      if (formed > 0.9) {
        drawRounded(pen, x - 17, 188, 34, 38, 4, '#2f5a4a');
        drawBlob(pen, x - 12, 172, 3.5, 4.5, '#33203c');
        drawBlob(pen, x + 12, 172, 3.5, 4.5, '#33203c');
      }
    }
  }

  drawHotPot(pen, time, hits) {
    for (let flame = 0; flame < 9; flame += 1) drawBlob(pen, 280 + flame * 20, 262 - Math.sin(time * 10 + flame) * 5, 9, 17, flame % 2 ? '#ff7a3d' : '#ffc04d');
    drawBlob(pen, 360, 196, 178, 64, '#3a2c4a');
    drawBlob(pen, 360, 172, 166, 47, '#ff9b52');
    const toppings = ['#ff8fa3', '#d9f27a', '#8ff0b0', '#ffe9a8', '#ffd166', '#fffaf0'];
    for (let topping = 0; topping < hits; topping += 1) {
      const angle = topping * 2.4 + time * 0.3;
      const reach = 28 + (topping % 4) * 30;
      drawBlob(pen, 360 + Math.cos(angle) * reach, 170 + Math.sin(angle) * reach * 0.26, 17, 11, toppings[topping % toppings.length], angle);
    }
  }
}

/** Hold SPACE to feed the fire and keep the broth inside the simmer band. */
class SimmerGame {
  constructor({ seconds, title }) {
    Object.assign(this, { seconds, title });
    this.hint = 'Hold SPACE to stoke, release to cool';
    this.clock = 0;
    this.heat = 0.3;
    this.heatSpeed = 0;
    this.inBand = 0;
    this.sizzleTimer = 0;
  }

  bandCenter() {
    return 0.55 + Math.sin(this.clock * 0.9) * 0.16 + Math.sin(this.clock * 2.1) * 0.06;
  }

  update(dt, input, sound) {
    this.clock += dt;
    this.heatSpeed += (input.isHeld('jump') ? 1.5 : -1.35) * dt;
    this.heatSpeed *= Math.exp(-2.1 * dt);
    this.heat = clamp(this.heat + this.heatSpeed * dt, 0, 1);
    if (this.heat === 0 || this.heat === 1) this.heatSpeed = 0;
    if (Math.abs(this.heat - this.bandCenter()) < 0.14) this.inBand += dt;
    this.sizzleTimer -= dt;
    if (this.sizzleTimer < 0) {
      this.sizzleTimer = 0.85;
      sound('bubble');
    }
  }

  get isDone() {
    return this.clock >= this.seconds;
  }

  get score() {
    return clamp((this.inBand / this.seconds) * 1.18, 0, 1);
  }

  draw(pen, time) {
    const boil = this.heat;
    for (let flame = 0; flame < 9; flame += 1) drawBlob(pen, 210 + flame * 22, 300 - boil * 12 - Math.sin(time * 11 + flame) * 6, 11, 12 + boil * 22, flame % 2 ? '#ff7a3d' : '#ffc04d');
    drawRounded(pen, 170, 170, 260, 112, 40, '#3a2c4a');
    drawBlob(pen, 300, 172, 130, 37, '#ffe0a0');
    for (let noodle = 0; noodle < 6; noodle += 1) {
      pen.beginPath();
      pen.arc(236 + noodle * 24, 174, 16, Math.PI, TAU);
      pen.lineWidth = 6;
      pen.strokeStyle = '#ffc861';
      pen.stroke();
    }
    drawBlob(pen, 322, 168, 32, 17, '#fffaf0');
    drawBlob(pen, 324, 167, 15, 9, '#ff9a3d');
    for (let bubble = 0; bubble < Math.round(boil * 12); bubble += 1) {
      const life = (time * 1.4 + bubble * 0.37) % 1;
      drawBlob(pen, 205 + ((bubble * 47) % 190), 166 - life * 42, 4 + life * 5, 4 + life * 5, `rgba(255, 246, 226, ${0.8 - life * 0.7})`);
    }
    drawRounded(pen, 512, 90, 44, 262, 22, '#2a2038');
    const y = (value) => 352 - value * 262;
    drawRounded(pen, 512, y(this.bandCenter() + 0.14), 44, 0.28 * 262, 18, '#e0a93a');
    drawRounded(pen, 502, y(this.heat) - 8, 64, 16, 8, '#fff6e2');
    drawRounded(pen, 170, 332, 260, 14, 7, '#2a2038');
    drawRounded(pen, 170, 332, 260 * clamp(this.clock / this.seconds, 0.03, 1), 14, 7, '#7dffd0');
  }
}

const RECIPES = {
  flip: () => new FlipGame({ rounds: 4, speed: 0.95, food: 'squid', title: 'Grill the skewers' }),
  shape: () => new RhythmGame({ count: 9, gap: 0.82, food: 'rice', title: 'Shape the rice' }),
  fry: () => new FlipGame({ rounds: 5, speed: 1.25, food: 'dumpling', title: 'Flip the dumplings' }),
  simmer: () => new SimmerGame({ seconds: 10, title: 'Mind the broth' }),
  feast: () => new RhythmGame({ count: 14, gap: 0.66, food: 'pot', title: 'Feed the hot pot' }),
};

class CookingStation {
  constructor(panel, sound) {
    this.panel = panel;
    this.canvas = panel.querySelector('canvas');
    this.canvas.width = KITCHEN.width * 2;
    this.canvas.height = KITCHEN.height * 2;
    this.pen = this.canvas.getContext('2d');
    this.sound = sound;
    this.game = null;
    this.closing = 0;
  }

  get isOpen() {
    return this.game !== null;
  }

  open(order, onFinish) {
    this.game = RECIPES[order.recipe]();
    this.dish = order.dish;
    this.onFinish = onFinish;
    this.closing = 0;
    this.panel.hidden = false;
  }

  close() {
    this.game = null;
    this.panel.hidden = true;
  }

  update(time, dt, input) {
    if (this.closing > 0) {
      this.closing -= dt;
      this.draw(time);
      if (this.closing > 0) return;
      const { score } = this.game;
      this.close();
      this.onFinish(score);
      return;
    }
    this.game.update(dt, input, this.sound);
    this.draw(time);
    if (this.game.isDone) {
      this.closing = 1.5;
      this.sound('serve');
    }
  }

  draw(time) {
    const { pen, game } = this;
    pen.setTransform(2, 0, 0, 2, 0, 0);
    pen.clearRect(0, 0, KITCHEN.width, KITCHEN.height);
    game.draw(pen, time);
    drawLabel(pen, game.title, 360, 36, 31, '#fff3d6');
    drawLabel(pen, game.hint, 360, 70, 18, '#ffcf7a');
    if (this.closing <= 0) return;
    const verdict = game.score > 0.85 ? 'Perfect!' : game.score > 0.55 ? 'Tasty!' : 'Edible...';
    drawRounded(pen, 210, 146, 300, 100, 30, '#fff3d6');
    drawLabel(pen, verdict, 360, 184, 44, '#c23b2b');
    drawLabel(pen, `${Math.round(game.score * 100)}% cooked with love`, 360, 222, 17, '#7a4a3a');
  }
}
