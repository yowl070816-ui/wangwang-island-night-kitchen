// The hand-painted chart of the island, drawn once from the real terrain and shared by both maps.

const CHART_SIZE = 1280;
const CHART_SAMPLES = 640;
const CHART_SPAN = 620;
const MAP_INK = '#4b2b45';
const ROUTE_GOLD = '#ffd23f';

const LANDMARK_ICONS = {
  harbor(pen) {
    pen.ellipse(-0.08, 0, 0.42, 0.24, 0, 0, TAU);
    pen.moveTo(0.26, 0);
    pen.lineTo(0.6, -0.26);
    pen.lineTo(0.6, 0.26);
  },
  terraces(pen) {
    for (let step = 0; step < 3; step += 1) pen.rect(-0.56 + step * 0.19, 0.24 - step * 0.28, 1.12 - step * 0.38, 0.19);
  },
  bamboo(pen) {
    for (const x of [-0.34, 0, 0.34]) for (let joint = 0; joint < 3; joint += 1) pen.rect(x - 0.09, -0.56 + joint * 0.38, 0.18, 0.31);
  },
  onsen(pen) {
    pen.rect(-0.5, 0.26, 1, 0.2);
    for (const x of [-0.3, 0, 0.3]) {
      pen.moveTo(x - 0.08, 0.14);
      pen.bezierCurveTo(x - 0.24, -0.1, x + 0.12, -0.2, x - 0.06, -0.5);
      pen.lineTo(x + 0.08, -0.5);
      pen.bezierCurveTo(x + 0.26, -0.18, x - 0.1, -0.08, x + 0.08, 0.14);
    }
  },
  lighthouse(pen) {
    pen.moveTo(-0.26, 0.54);
    pen.lineTo(-0.15, -0.2);
    pen.lineTo(0.15, -0.2);
    pen.lineTo(0.26, 0.54);
    pen.rect(-0.22, -0.46, 0.44, 0.2);
    pen.moveTo(-0.24, -0.5);
    pen.lineTo(0, -0.7);
    pen.lineTo(0.24, -0.5);
  },
};

function drawLandmarkIcon(pen, landmark, x, y, radius) {
  pen.save();
  pen.translate(x, y);
  pen.beginPath();
  pen.arc(0, 0, radius, 0, TAU);
  pen.fillStyle = landmark.color;
  pen.fill();
  pen.lineWidth = radius * 0.2;
  pen.strokeStyle = '#fff6df';
  pen.stroke();
  pen.scale(radius, radius);
  pen.beginPath();
  LANDMARK_ICONS[landmark.id](pen);
  pen.fillStyle = MAP_INK;
  pen.fill();
  pen.restore();
}

function drawHeadingArrow(pen, x, y, yaw, size, color) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(Math.PI - yaw);
  pen.beginPath();
  pen.moveTo(0, -size);
  pen.lineTo(size * 0.72, size * 0.8);
  pen.lineTo(0, size * 0.4);
  pen.lineTo(-size * 0.72, size * 0.8);
  pen.closePath();
  pen.fillStyle = color;
  pen.strokeStyle = '#ffffff';
  pen.lineWidth = size * 0.24;
  pen.lineJoin = 'round';
  pen.stroke();
  pen.fill();
  pen.restore();
}

class IslandChart {
  constructor(terrain) {
    this.terrain = terrain;
    this.canvas = document.createElement('canvas');
    this.canvas.width = CHART_SIZE;
    this.canvas.height = CHART_SIZE;
    const pen = this.canvas.getContext('2d');
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(this.paintRelief(), 0, 0, CHART_SIZE, CHART_SIZE);
    this.paintRoads(pen);
    this.paintGrove(pen);
  }

  toChart(value) {
    return ((value + CHART_SPAN / 2) / CHART_SPAN) * CHART_SIZE;
  }

  /** Height, slope and shoreline turned into flat washes with ink contours. */
  paintRelief() {
    const size = CHART_SAMPLES;
    const relief = document.createElement('canvas');
    relief.width = size;
    relief.height = size;
    const pen = relief.getContext('2d');
    const image = pen.createImageData(size, size);
    const color = new THREE.Color();
    const shade = new THREE.Color();
    const step = CHART_SPAN / size;
    const heightAt = (x, z) => Math.max(this.terrain.heightAt(x, z), terraceHeightAt(x, z));
    for (let row = 0, cursor = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1, cursor += 4) {
        const x = column * step - CHART_SPAN / 2;
        const z = row * step - CHART_SPAN / 2;
        const height = heightAt(x, z);
        if (height < 0) {
          const wave = Math.sin(height * 3.4) > 0.86 && height > -7 ? 0.16 : 0;
          color.set('#2f8fb0').lerp(shade.set('#6fd8cf'), smoothstep(-7, -0.2, height) + wave);
          if (height > -0.5) color.set('#fff3d0');
        } else {
          color.set('#8fcf7a').lerp(shade.set('#c5e08a'), smoothstep(-0.3, 0.4, valueNoise(x * 0.03, z * 0.03)) * 0.6);
          color.lerp(shade.set('#f6dda0'), smoothstep(2.6, 1.5, height));
          color.lerp(shade.set('#6fb39a'), smoothstep(16, 44, height));
          color.lerp(shade.set('#d9cfe4'), smoothstep(50, 74, height));
          if (terraceHeightAt(x, z) > 0) color.set(Math.round((height - TERRACE_BASE) / TERRACE_HILL.step) % 2 ? '#a7e0c4' : '#c9ec8c');
          const light = clamp((height - heightAt(x + step, z + step)) * 0.09, -0.24, 0.24);
          color.multiplyScalar(1 - light);
          if (height > 9 && Math.abs(((height / 9) % 1) - 0.5) > 0.47) color.multiplyScalar(0.86);
        }
        color.convertLinearToSRGB();
        image.data[cursor] = color.r * 255;
        image.data[cursor + 1] = color.g * 255;
        image.data[cursor + 2] = color.b * 255;
        image.data[cursor + 3] = 255;
      }
    }
    pen.putImageData(image, 0, 0);
    return relief;
  }

  paintRoads(pen) {
    const trace = (line) => {
      pen.beginPath();
      line.nodes.forEach((node, index) => pen[index ? 'lineTo' : 'moveTo'](this.toChart(node.x), this.toChart(node.z)));
      if (line.road.closed) pen.closePath();
      pen.stroke();
    };
    const { lines } = this.terrain.roads;
    const paved = lines.filter((line) => line.road.kind === 'road');
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    pen.strokeStyle = '#9a6248';
    pen.lineWidth = 19;
    paved.forEach(trace);
    pen.strokeStyle = '#fff0cd';
    pen.lineWidth = 12;
    paved.forEach(trace);
    pen.setLineDash([3, 13]);
    pen.strokeStyle = '#7d4a3a';
    pen.lineWidth = 6.5;
    lines.filter((line) => line.road.kind === 'trail').forEach(trace);
    pen.setLineDash([]);
  }

  paintGrove(pen) {
    const random = createRandom(5);
    const { x, z } = landmarkById('bamboo');
    for (let stem = 0; stem < 150; stem += 1) {
      const angle = random.range(0, TAU);
      const reach = Math.sqrt(random.next()) * 44;
      const px = x + Math.cos(angle) * reach;
      const pz = z + Math.sin(angle) * reach;
      if (this.terrain.pathDistance(px, pz) < 3) continue;
      pen.fillStyle = stem % 2 ? '#3f9d6e' : '#58b97a';
      pen.beginPath();
      pen.arc(this.toChart(px), this.toChart(pz), 6.5, 0, TAU);
      pen.fill();
    }
  }

  traceRoute(pen, points, scale, color, width) {
    if (points.length < 2) return;
    pen.beginPath();
    points.forEach((point, index) => pen[index ? 'lineTo' : 'moveTo'](this.toChart(point.x) * scale, this.toChart(point.z) * scale));
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    pen.strokeStyle = color;
    pen.lineWidth = width;
    pen.stroke();
  }
}

function drawGoalPin(pen, x, y, size) {
  pen.beginPath();
  pen.arc(x, y - size * 1.35, size, Math.PI * 0.82, Math.PI * 0.18);
  pen.lineTo(x, y);
  pen.closePath();
  pen.fillStyle = '#f2412e';
  pen.strokeStyle = '#ffffff';
  pen.lineWidth = size * 0.36;
  pen.lineJoin = 'round';
  pen.stroke();
  pen.fill();
  pen.beginPath();
  pen.arc(x, y - size * 1.35, size * 0.38, 0, TAU);
  pen.fillStyle = '#ffffff';
  pen.fill();
}

/** Round north-up minimap; far landmarks and the goal stick to its rim. */
class MiniMap {
  constructor(canvas, chart) {
    this.chart = chart;
    this.size = 440;
    canvas.width = this.size;
    canvas.height = this.size;
    this.pen = canvas.getContext('2d');
    this.reach = 118;
  }

  draw({ traveller, yaw, cart, driving, route, goal }) {
    const { pen, size, chart, reach } = this;
    const half = size / 2;
    const metre = half / reach;
    const place = (x, z) => [half + (x - traveller.x) * metre, half + (z - traveller.z) * metre];
    const rim = (x, z, inset) => {
      const [px, py] = place(x, z);
      const distance = Math.hypot(px - half, py - half);
      const limit = half - inset;
      return distance <= limit ? [px, py] : [half + ((px - half) / distance) * limit, half + ((py - half) / distance) * limit];
    };
    pen.save();
    pen.clearRect(0, 0, size, size);
    pen.beginPath();
    pen.arc(half, half, half - 8, 0, TAU);
    pen.clip();
    pen.fillStyle = '#2f8fb0';
    pen.fillRect(0, 0, size, size);
    const chartMetre = CHART_SIZE / CHART_SPAN;
    pen.save();
    pen.translate(half - chart.toChart(traveller.x) * (metre / chartMetre), half - chart.toChart(traveller.z) * (metre / chartMetre));
    pen.scale(metre / chartMetre, metre / chartMetre);
    pen.drawImage(chart.canvas, 0, 0);
    chart.traceRoute(pen, route, 1, '#8a4a1f', 15);
    chart.traceRoute(pen, route, 1, ROUTE_GOLD, 9.5);
    pen.restore();
    LANDMARKS.forEach((landmark) => {
      const [x, y] = rim(landmark.x, landmark.z, 34);
      drawLandmarkIcon(pen, landmark, x, y, 21);
    });
    if (!driving) {
      const [x, y] = rim(cart.x, cart.z, 28);
      pen.fillStyle = '#e2503a';
      pen.strokeStyle = '#ffffff';
      pen.lineWidth = 5;
      pen.beginPath();
      pen.roundRect(x - 13, y - 11, 26, 22, 6);
      pen.stroke();
      pen.fill();
    }
    if (goal) {
      const [x, y] = rim(goal.x, goal.z, 26);
      drawGoalPin(pen, x, y + 6, 14);
    }
    drawHeadingArrow(pen, half, half, yaw, 20, '#e2503a');
    pen.restore();
    pen.beginPath();
    pen.arc(half, half, half - 9, 0, TAU);
    pen.lineWidth = 13;
    pen.strokeStyle = '#fff3d6';
    pen.stroke();
    pen.lineWidth = 3;
    pen.strokeStyle = '#b9773f';
    pen.stroke();
  }
}

/** The big fold-out map: full route, landmark names, badge progress and the current errand. */
class WorldMap {
  constructor(panel, chart) {
    this.panel = panel;
    this.chart = chart;
    this.canvas = panel.querySelector('canvas');
    this.canvas.width = CHART_SIZE;
    this.canvas.height = CHART_SIZE;
    this.pen = this.canvas.getContext('2d');
    this.side = panel.querySelector('.map-notes');
  }

  get isOpen() {
    return !this.panel.hidden;
  }

  toggle(isOpen) {
    this.panel.hidden = !isOpen;
  }

  draw(time, { traveller, yaw, cart, driving, route, goal, pickups }) {
    const { pen, chart } = this;
    const at = (value) => chart.toChart(value);
    pen.drawImage(chart.canvas, 0, 0);
    chart.traceRoute(pen, route, 1, '#7a3b1c', 23);
    chart.traceRoute(pen, route, 1, ROUTE_GOLD, 14);
    pen.setLineDash([10, 26]);
    pen.lineDashOffset = -time * 40;
    chart.traceRoute(pen, route, 1, '#ffffff', 6);
    pen.setLineDash([]);
    LANDMARKS.forEach((landmark) => this.drawLandmark(landmark, at(landmark.x), at(landmark.z)));
    pickups.forEach((spot) => {
      drawBlob(pen, at(spot.x), at(spot.z), 13, 13, '#ffffff');
      drawBlob(pen, at(spot.x), at(spot.z), 9, 9, '#1fae8c');
    });
    if (!driving) {
      drawRounded(pen, at(cart.x) - 17, at(cart.z) - 14, 34, 28, 8, '#ffffff');
      drawRounded(pen, at(cart.x) - 12, at(cart.z) - 9, 24, 18, 5, '#e2503a');
    }
    if (goal) drawGoalPin(pen, at(goal.x), at(goal.z) + Math.sin(time * 4) * 4, 21);
    drawHeadingArrow(pen, at(traveller.x), at(traveller.z), yaw, 26, '#e2503a');
    this.drawCompass(1168, 1162);
  }

  drawLandmark(landmark, x, y) {
    const { pen } = this;
    drawLandmarkIcon(pen, landmark, x, y, 35);
    pen.font = `900 34px ${PEN_FONT}`;
    const width = pen.measureText(landmark.name).width + 34;
    drawRounded(pen, x - width / 2, y + 43, width, 46, 13, 'rgba(75, 43, 69, 0.92)');
    drawLabel(pen, landmark.name, x, y + 67, 34, '#fff3d6');
  }

  drawCompass(x, y) {
    const { pen } = this;
    drawBlob(pen, x, y, 56, 56, 'rgba(255, 243, 214, 0.92)');
    for (const [turn, color] of [[0, '#e2503a'], [Math.PI, '#5b7fa8']]) {
      pen.save();
      pen.translate(x, y);
      pen.rotate(turn);
      pen.beginPath();
      pen.moveTo(0, -42);
      pen.lineTo(12, 0);
      pen.lineTo(-12, 0);
      pen.closePath();
      pen.fillStyle = color;
      pen.fill();
      pen.restore();
    }
    drawLabel(pen, 'N', x, y - 72, 30, '#fff3d6');
  }

  /** Text beside the chart: the errand, the route and one unfound badge hint. */
  describe({ dish, objective, distance, badgesFound, hint }) {
    const line = (selector, text) => { this.side.querySelector(selector).textContent = text; };
    line('.map-dish', dish);
    line('.map-objective', objective);
    line('.map-distance', distance > 0 ? `${Math.round(distance)} m along the golden route` : 'No errand. Roam free.');
    line('.map-badges', `${badgesFound} / ${BADGE_SPOTS.length} bone badges`);
    line('.map-hint', hint ? `Rumour: a badge glints ${hint}.` : 'Every badge found. Good dog!');
  }
}
