// The island's plan: where the landmarks stand, how the roads run, where the badges hide.
// x grows east, z grows south, y is up and the sea lies at y = 0.

const WORLD_SIZE = 840;
const SUMMIT = { x: 15, z: -95, radius: 27 };
const TERRACE_HILL = { x: 116, z: 122, radius: 55, levels: 9, step: 1.5 };
const HARBOR_BAY = { x: -22, z: 268, radius: 50 };

const LANDMARKS = [
  { id: 'harbor', name: 'Lantern Harbor', sign: '渔港', x: -28, z: 212, tagHeight: 26, color: '#ff8a5c' },
  { id: 'terraces', name: 'Mirror Terraces', sign: '梯田', x: 116, z: 122, tagHeight: 40, color: '#9be06a' },
  { id: 'bamboo', name: 'Whisper Bamboo', sign: '竹林', x: 166, z: -72, tagHeight: 34, color: '#4fd6a0' },
  { id: 'onsen', name: 'Yuzu Springs', sign: '温泉镇', x: -158, z: 82, tagHeight: 34, color: '#ff6f91' },
  { id: 'lighthouse', name: 'Cloudtop Light', sign: '灯塔', x: SUMMIT.x, z: SUMMIT.z, tagHeight: 48, color: '#ffd166' },
];

const landmarkById = (id) => LANDMARKS.find((landmark) => landmark.id === id);

/** Level building ground, blended into the hills around it. */
const LEVEL_PADS = [
  { x: -30, z: 196, radius: 42, blend: 22, height: 2.6 },
  { x: -158, z: 82, radius: 40, blend: 24, height: 9 },
  { x: TERRACE_HILL.x, z: TERRACE_HILL.z, radius: 58, blend: 16, height: 8 },
  { x: 166, z: -72, radius: 34, blend: 24, height: 11 },
];

/** A spiral up the mountain: a little over one turn from the valley junction to the summit gate. */
function mountainRoadPoints() {
  const points = [[0, 30], [22, 24]];
  const steps = 20;
  for (let index = 1; index <= steps; index += 1) {
    const t = index / steps;
    const angle = Math.PI * 0.42 - t * Math.PI * 2.02;
    const radius = lerp(112, 33, Math.pow(t, 0.92));
    points.push([SUMMIT.x + Math.cos(angle) * radius, SUMMIT.z + Math.sin(angle) * radius]);
  }
  points.push([SUMMIT.x + 14, SUMMIT.z + 17]);
  return points;
}

const ROADS = [
  {
    id: 'Shore Loop', kind: 'road', width: 7.2, closed: true,
    points: [[-35, 196], [40, 208], [118, 197], [186, 152], [216, 80], [222, -8], [212, -95], [168, -172], [95, -222],
      [10, -238], [-80, -224], [-150, -176], [-198, -106], [-214, -25], [-207, 60], [-172, 128], [-112, 172]],
  },
  { id: 'Valley Road', kind: 'road', width: 6.4, points: [[-35, 196], [-28, 150], [-22, 104], [-14, 62], [0, 30]] },
  { id: 'Springs Lane', kind: 'road', width: 6, points: [[-22, 104], [-66, 96], [-112, 84], [-158, 82], [-207, 60]] },
  { id: 'Paddy Lane', kind: 'road', width: 6, points: [[-22, 104], [18, 82], [58, 58], [116, 52], [170, 58], [216, 80]] },
  { id: 'Lighthouse Road', kind: 'road', width: 6.4, points: mountainRoadPoints() },
  { id: 'Bamboo Way', kind: 'road', width: 5, points: [[222, -8], [192, -28], [168, -52], [160, -84], [176, -118], [168, -172]] },
  { id: 'Steam Trail', kind: 'trail', width: 2.8, points: [[-150, 74], [-124, 36], [-92, 4], [-66, -34], [-44, -66], [-16, -84]] },
  { id: 'Goat Trail', kind: 'trail', width: 2.6, points: [[116, 52], [122, 8], [128, -34], [160, -84]] },
  { id: 'Cove Trail', kind: 'trail', width: 2.6, points: [[-112, 172], [-92, 128], [-66, 96]] },
  { id: 'Windy Trail', kind: 'trail', width: 2.6, points: [[-198, -106], [-150, -92], [-104, -100], [-70, -108], [-40, -112]] },
];

/** Ten hidden bone badges, each a small reason to leave the road. */
const BADGE_SPOTS = [
  { x: -46, z: 243, hint: 'at the end of a creaking pier' },
  { x: 116, z: 122, hint: 'under the windmill sails' },
  { x: 143, z: -80, hint: 'behind the stone guardian' },
  { x: -186, z: 104, hint: 'beside the highest steam vent' },
  { x: 2, z: -112, hint: 'in the shadow of the lighthouse' },
  { x: -252, z: -40, hint: 'on the western driftwood beach' },
  { x: 83, z: -231, hint: 'where the northern pines meet the sea' },
  { x: 246, z: 34, hint: 'among the eastern sea stacks' },
  { x: -106, z: -104, hint: 'halfway along Windy Trail' },
  { x: 126, z: -22, hint: 'on a ledge above Goat Trail' },
];

const START_POSE = { cartX: -62, cartZ: 187.3, cartYaw: 1.35, playerX: -66.5, playerZ: 189.5, playerYaw: 1.2 };
