// Emberfall Vale — world data: geography, landmarks, roads, quests, props.
// Everything here is original: the vale, its people and its parcels.

export const WORLD = { w: 3400, h: 2500 };

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

// Small deterministic RNG so the vale is the same on every visit.
export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ---- Geography -----------------------------------------------------------
// The Lantern River runs north to south and pours into Mirror Lake.
export const RIVER = [
  [1840, -80], [1930, 420], [1870, 900], [1910, 1180],
  [1980, 1520], [2160, 1920], [2380, 2200], [2620, 2380],
];
export const RIVER_HALF = 88;
export const LAKE = { x: 2890, y: 2060, rx: 600, ry: 420 };
export const POOL = { x: 2820, y: 540, rx: 270, ry: 155 };
export const BRIDGE = { x0: 1740, x1: 2070, y0: 1108, y1: 1252 };

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

export function riverDist(x, y) {
  let m = Infinity;
  for (let i = 0; i < RIVER.length - 1; i++) {
    m = Math.min(m, segDist(x, y, RIVER[i][0], RIVER[i][1], RIVER[i + 1][0], RIVER[i + 1][1]));
  }
  return m;
}

const inEllipse = (x, y, e) => {
  const nx = (x - e.x) / e.rx, ny = (y - e.y) / e.ry;
  return nx * nx + ny * ny < 1;
};

export const onBridge = (x, y) =>
  x >= BRIDGE.x0 && x <= BRIDGE.x1 && y >= BRIDGE.y0 && y <= BRIDGE.y1;

export function isWater(x, y) {
  if (onBridge(x, y)) return false;
  return riverDist(x, y) < RIVER_HALF || inEllipse(x, y, LAKE) || inEllipse(x, y, POOL);
}

// Biome blobs, painted back to front by the ground renderer.
export const BIOMES = [
  { name: 'Pinewood',        x: 720,  y: 470,  rx: 820, ry: 520, fill: '#4d8a4a', edge: '#5d9a54' },
  { name: 'Crystal Highlands', x: 2830, y: 430, rx: 660, ry: 450, fill: '#7d7fa8', edge: '#8d8fb8' },
  { name: 'Observatory Hill', x: 2320, y: 800, rx: 470, ry: 370, fill: '#8fbf62', edge: '#9ccb70' },
  { name: 'Sunken Fields',   x: 760,  y: 2060, rx: 640, ry: 400, fill: '#5da88a', edge: '#6cb598' },
  { name: 'Amber Dunes',     x: 1780, y: 2180, rx: 560, ry: 380, fill: '#e3b96e', edge: '#ecc987' },
  { name: 'Emberfall Market', x: 920, y: 1260, rx: 470, ry: 430, fill: '#a8b465', edge: '#b5c173' },
];

// ---- Roads + routing graph ----------------------------------------------
export const ROADS = [
  [[920, 1260], [1240, 1225], [1560, 1195], [1740, 1180], [2070, 1180], [2260, 1330], [2360, 1580], [2360, 1835]],
  [[920, 1260], [1080, 980], [1280, 730], [1490, 575]],
  [[920, 1260], [840, 1560], [730, 1820], [665, 1975]],
  [[920, 1260], [1220, 1520], [1520, 1830], [1745, 2075]],
  [[2070, 1180], [2190, 950], [2315, 800]],
  [[2315, 800], [2520, 700], [2705, 615]],
  [[2360, 1835], [2480, 1680], [2750, 1615], [3000, 1640], [3075, 1660]],
];

export function roadDist(x, y) {
  let m = Infinity;
  for (const road of ROADS) {
    for (let i = 0; i < road.length - 1; i++) {
      m = Math.min(m, segDist(x, y, road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]));
    }
  }
  return m;
}

const NODES = {
  market: [920, 1260], windmill: [1490, 575], farm: [665, 1975], arch: [1745, 2075],
  bridgeW: [1740, 1180], bridgeE: [2070, 1180], harbor: [2360, 1835],
  observatory: [2315, 800], falls: [2705, 615], lighthouse: [3075, 1660],
};
// Each edge carries the road's bend points so the golden route follows the
// actual track instead of cutting across fields and water.
const EDGES = [
  ['market', 'windmill', [[1080, 980], [1280, 730]]],
  ['market', 'farm', [[840, 1560], [730, 1820]]],
  ['market', 'arch', [[1220, 1520], [1520, 1830]]],
  ['market', 'bridgeW', [[1240, 1225], [1560, 1195]]],
  ['bridgeW', 'bridgeE', []],
  ['bridgeE', 'harbor', [[2260, 1330], [2360, 1580]]],
  ['bridgeE', 'observatory', [[2190, 950]]],
  ['observatory', 'falls', [[2520, 700]]],
  ['harbor', 'lighthouse', [[2480, 1680], [2750, 1615], [3000, 1640]]],
];

// Golden route line: hero -> nearest road node -> Dijkstra -> target.
export function findRoute(fx, fy, tx, ty) {
  const names = Object.keys(NODES);
  const nearest = (x, y) => names.reduce((best, n) =>
    dist(x, y, NODES[n][0], NODES[n][1]) < dist(x, y, NODES[best][0], NODES[best][1]) ? n : best, names[0]);
  const start = nearest(fx, fy), goal = nearest(tx, ty);
  if (start === goal) return [[fx, fy], [tx, ty]];
  const prev = {}, seen = new Set([start]), queue = [start];
  const cost = { [start]: 0 };
  while (queue.length) {
    queue.sort((a, b) => cost[a] - cost[b]);
    const cur = queue.shift();
    if (cur === goal) break;
    for (const [a, b] of EDGES) {
      const nxt = a === cur ? b : b === cur ? a : null;
      if (!nxt) continue;
      const c = cost[cur] + dist(NODES[cur][0], NODES[cur][1], NODES[nxt][0], NODES[nxt][1]);
      if (cost[nxt] === undefined || c < cost[nxt]) {
        cost[nxt] = c; prev[nxt] = cur;
        if (!seen.has(nxt)) { seen.add(nxt); queue.push(nxt); }
      }
    }
  }
  // Rebuild node chain, then splice in each road's bend points.
  const chain = [];
  let cur = goal;
  while (cur) { chain.unshift(cur); cur = prev[cur]; }
  const path = [[fx, fy]];
  for (let i = 0; i < chain.length; i++) {
    if (i > 0) {
      const edge = EDGES.find(([a, b]) =>
        (a === chain[i - 1] && b === chain[i]) || (b === chain[i - 1] && a === chain[i]));
      const via = edge && edge[0] === chain[i - 1] ? edge[2] : [...(edge ? edge[2] : [])].reverse();
      path.push(...via);
    }
    path.push(NODES[chain[i]]);
  }
  path.push([tx, ty]);
  return path;
}

// ---- Landmarks ------------------------------------------------------------
export const LANDMARKS = [
  { kind: 'clocktower', name: 'Emberfall Clock Tower', x: 920, y: 1045, r: 52 },
  { kind: 'fountain',   name: 'Market Fountain',       x: 920, y: 1265, r: 46 },
  { kind: 'windmill',   name: 'Windmill of Breezes',   x: 1490, y: 545, r: 48 },
  { kind: 'bridge',     name: 'Lantern Bridge',        x: 1905, y: 1180, r: 0 },
  { kind: 'observatory', name: 'Star Observatory',     x: 2320, y: 745, r: 56 },
  { kind: 'falls',      name: 'Crystal Falls',         x: 2820, y: 400, r: 60 },
  { kind: 'lighthouse', name: 'Gullwing Lighthouse',   x: 3075, y: 1605, r: 46 },
  { kind: 'crane',      name: 'Harbor Crane',          x: 2405, y: 1795, r: 40 },
  { kind: 'arch',       name: 'Sunken Arch Ruins',     x: 1760, y: 2055, r: 44 },
  { kind: 'scarecrow',  name: 'Old Man Scarecrow',     x: 520, y: 2160, r: 26 },
  { kind: 'farmhouse',  name: 'Sunken Fields Farmhouse', x: 665, y: 1945, r: 52 },
];

// ---- Courier tasks ---------------------------------------------------------
export const QUESTS = [
  { title: 'Flour for the Windmill', item: 'Sealed Flour Order',
    from: { name: 'Postmistress Wren', place: 'Emberfall Post Office', x: 745, y: 1145 },
    to:   { name: 'Miller Bram', place: 'Windmill of Breezes', x: 1490, y: 615 },
    coins: 40, xp: 30,
    say: 'Bram has been waiting on this order since dawn. Mind the pinewood path!' },
  { title: 'Grain for the Sunken Fields', item: 'Sack of Golden Grain',
    from: { name: 'Miller Bram', place: 'Windmill of Breezes', x: 1490, y: 615 },
    to:   { name: 'Farmer Sola', place: 'Sunken Fields Farmhouse', x: 665, y: 2015 },
    coins: 55, xp: 40,
    say: 'Fresh-milled this morning. Sola will want it before the paddies flood.' },
  { title: 'Lamp Oil for Gullwing', item: 'Cask of Lamp Oil',
    from: { name: 'Farmer Sola', place: 'Sunken Fields Farmhouse', x: 665, y: 2015 },
    to:   { name: 'Keeper Odile', place: 'Gullwing Lighthouse', x: 3075, y: 1672 },
    coins: 85, xp: 60,
    say: 'Cross the Lantern Bridge and follow the shore road. The light must not go out.' },
  { title: 'The Star Chart', item: 'Rolled Star Chart',
    from: { name: 'Harbor Master Ivo', place: 'Harbor Crane', x: 2345, y: 1855 },
    to:   { name: 'Astronomer Pell', place: 'Star Observatory', x: 2320, y: 820 },
    coins: 90, xp: 70,
    say: 'Pell charts the Emberfall comet tonight. Sail the lake or ride the shore road.' },
  { title: 'A Lens of Crystal', item: 'Polished Crystal Lens',
    from: { name: 'Astronomer Pell', place: 'Star Observatory', x: 2320, y: 820 },
    to:   { name: 'Shrine Keeper Yuna', place: 'Crystal Falls', x: 2685, y: 688 },
    coins: 100, xp: 80,
    say: 'The falls polish crystal better than any wheel. Yuna guards the shrine pool.' },
  { title: 'The Dawn Bell Parcel', item: 'Dawn Bell Parcel',
    from: { name: 'Shrine Keeper Yuna', place: 'Crystal Falls', x: 2685, y: 688 },
    to:   { name: 'Bellkeeper Tam', place: 'Emberfall Clock Tower', x: 920, y: 1125 },
    coins: 160, xp: 130,
    say: 'Bring it home before the bell rings, courier. The whole vale is listening.' },
];

// ---- People -----------------------------------------------------------------
export const NPC_DEFS = [
  { name: 'Postmistress Wren', x: 745, y: 1165, coat: '#b8546e', hat: '#f2d492', line: 'Parcels, parcels! The vale never sleeps.' },
  { name: 'Baker Ansel', x: 1085, y: 1165, coat: '#d98e4a', hat: '#fff3d6', line: 'Saffron buns, still warm!' },
  { name: 'Jeweler Mira', x: 1100, y: 1375, coat: '#5e6fb8', hat: '#ffd66e', line: 'Crystal from the falls, cut by hand.' },
  { name: 'Miller Bram', x: 1435, y: 625, coat: '#7a9a52', hat: '#e8dcc0', line: 'The breeze is kind today.' },
  { name: 'Farmer Sola', x: 720, y: 2035, coat: '#4a9a8a', hat: '#f2d492', line: 'Mind the paddy bunds, courier.' },
  { name: 'Keeper Odile', x: 2992, y: 1648, coat: '#c94f4f', hat: '#2e3a5c', line: 'Gullwing light keeps every boat home.' },
  { name: 'Harbor Master Ivo', x: 2322, y: 1878, coat: '#3a6ea8', hat: '#f2d492', line: 'Mirror Lake is calm. Good sailing.' },
  { name: 'Astronomer Pell', x: 2385, y: 835, coat: '#4b3a7a', hat: '#ffd66e', line: 'The comet returns tonight, I can feel it.' },
  { name: 'Shrine Keeper Yuna', x: 2638, y: 692, coat: '#8ad8d0', hat: '#ffffff', line: 'The falls sing when crystal is near.' },
  { name: 'Bellkeeper Tam', x: 985, y: 1135, coat: '#8a5a3a', hat: '#c94f4f', line: 'One ring for dawn, two for dusk.' },
  { name: 'Fisher Nia', x: 2332, y: 1922, coat: '#e0a83a', hat: '#3a6ea8', line: 'The trout jump at lantern-light.' },
  { name: 'Woodcutter Fen', x: 620, y: 620, coat: '#6a4a2e', hat: '#7a9a52', line: 'Pinewood keeps its own counsel.' },
  { name: 'Dune Walker Ash', x: 1660, y: 1960, coat: '#d8c49a', hat: '#b8546e', line: 'The arch remembers a drowned city.' },
  { name: 'Shepherd Rue', x: 2050, y: 620, coat: '#9ab86a', hat: '#fff3d6', line: 'My flock loves Observatory Hill grass.' },
];

// ---- Prop placement -----------------------------------------------------------
const HOUSES = [
  { x: 700, y: 1085, roof: '#c94f4f', wall: '#f6e3c2', label: 'Post Office' },
  { x: 1140, y: 1095, roof: '#d98e4a', wall: '#fdf0d0', label: 'Bakery' },
  { x: 1155, y: 1330, roof: '#5e6fb8', wall: '#e8e4f6', label: 'Jeweler' },
  { x: 685, y: 1345, roof: '#4a9a8a', wall: '#e2f0e4', label: 'Tea House' },
  { x: 600, y: 1210, roof: '#b8546e', wall: '#fbe8dd', label: '' },
  { x: 1245, y: 1215, roof: '#7a9a52', wall: '#f2ecd8', label: '' },
  { x: 800, y: 1470, roof: '#8a5a3a', wall: '#f6e3c2', label: '' },
  { x: 1060, y: 1475, roof: '#c96a4f', wall: '#fdf0d0', label: '' },
  { x: 2520, y: 1720, roof: '#3a6ea8', wall: '#e8f0f6', label: 'Fish Market' },
  { x: 2280, y: 1960, roof: '#c94f4f', wall: '#fbe8dd', label: '' },
];

export function buildProps() {
  const rng = makeRng(20261225);
  const props = [];
  const add = (kind, x, y, s = 1, v = 0, r = 0, extra = {}) =>
    props.push({ kind, x, y, s, v, r, ...extra });

  for (const lm of LANDMARKS) add(lm.kind, lm.x, lm.y, 1, 0, lm.r, { label: lm.name });
  for (const h of HOUSES) add('house', h.x, h.y, 1, 0, 58, { roof: h.roof, wall: h.wall, label: h.label });

  // Market stalls ring the fountain.
  const stallCols = ['#e4572e', '#f2a03d', '#4a9a8a', '#b8546e', '#5e6fb8', '#e0a83a'];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.35;
    add('stall', 920 + Math.cos(a) * 185, 1265 + Math.sin(a) * 165, 1, i, 40, { roof: stallCols[i] });
  }

  // Lanterns along the roads and around the plaza.
  const lamps = [];
  for (const road of ROADS) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const steps = Math.floor(dist(ax, ay, bx, by) / 330);
      for (let k = 1; k <= steps; k++) {
        const t = k / (steps + 1);
        const x = lerp(ax, bx, t) + 46, y = lerp(ay, by, t) + 30;
        if (!isWater(x, y)) { add('lamp', x, y, 1, 0, 8); lamps.push([x, y]); }
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = 920 + Math.cos(a) * 250, y = 1265 + Math.sin(a) * 225;
    add('lamp', x, y, 1, 0, 8); lamps.push([x, y]);
  }

  // Scatter helper: rejection-sample inside an ellipse, off roads and water.
  const scatter = (kind, cx, cy, rx, ry, count, sLo, sHi, r, vMax = 3) => {
    let placed = 0, guard = count * 40;
    while (placed < count && guard-- > 0) {
      const a = rng() * Math.PI * 2, d = Math.sqrt(rng());
      const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
      if (x < 60 || y < 60 || x > WORLD.w - 60 || y > WORLD.h - 60) continue;
      if (isWater(x, y) || roadDist(x, y) < 78) continue;
      if (dist(x, y, 920, 1265) < 330) continue; // keep the plaza clear
      // Keep landmark silhouettes readable: no trees crowding the buildings.
      if (LANDMARKS.some((lm) => dist(x, y, lm.x, lm.y) < 165)) continue;
      add(kind, x, y, sLo + rng() * (sHi - sLo), Math.floor(rng() * vMax), r);
      placed++;
    }
  };

  scatter('pine', 720, 470, 800, 500, 150, 0.85, 1.5, 16);
  scatter('pine', 1550, 330, 420, 280, 36, 0.8, 1.35, 16);
  scatter('tree', 1700, 1250, 1500, 1050, 90, 0.85, 1.45, 18);
  scatter('tree', 2320, 800, 430, 330, 22, 0.8, 1.2, 18);
  scatter('bush', 1700, 1250, 1550, 1100, 80, 0.7, 1.3, 0);
  scatter('rock', 2830, 430, 620, 420, 42, 0.7, 1.6, 20);
  scatter('crystal', 2820, 560, 430, 300, 26, 0.7, 1.5, 12);
  scatter('cactus', 1780, 2180, 520, 340, 30, 0.8, 1.4, 14);
  scatter('rock', 1780, 2180, 540, 350, 18, 0.6, 1.2, 18);
  scatter('hay', 760, 2060, 560, 330, 16, 0.8, 1.2, 22);
  scatter('mushroom', 720, 470, 700, 440, 26, 0.7, 1.2, 0);

  // Reeds hug the shorelines.
  for (let i = 0; i < 90; i++) {
    const a = rng() * Math.PI * 2;
    const onLake = rng() < 0.6;
    const e = onLake ? LAKE : POOL;
    const x = e.x + Math.cos(a) * (e.rx + 14), y = e.y + Math.sin(a) * (e.ry + 14);
    if (!isWater(x, y) && roadDist(x, y) > 60) add('reed', x, y, 0.8 + rng() * 0.7, Math.floor(rng() * 3), 0);
  }
  // Harbor clutter.
  for (let i = 0; i < 14; i++) {
    const x = 2300 + rng() * 260, y = 1700 + rng() * 300;
    if (!isWater(x, y) && roadDist(x, y) > 55) add(rng() < 0.5 ? 'crate' : 'barrel', x, y, 0.9 + rng() * 0.5, 0, 20);
  }
  // Signposts at the junctions.
  for (const [x, y] of [[980, 1190], [1710, 1120], [2120, 1240], [2350, 1760], [1420, 660], [760, 1900]]) {
    add('sign', x, y, 1, 0, 8);
  }
  // Fence runs along the paddies.
  for (let i = 0; i < 12; i++) add('fence', 330 + i * 62, 1830 + (i % 2) * 8, 1, 0, 0);
  for (let i = 0; i < 10; i++) add('fence', 420 + i * 62, 2300, 1, 0, 0);

  // Star shards: forty glints hidden across the vale.
  const shards = [];
  let guard = 4000;
  while (shards.length < 40 && guard-- > 0) {
    const x = 120 + rng() * (WORLD.w - 240), y = 120 + rng() * (WORLD.h - 240);
    if (isWater(x, y)) continue;
    shards.push({ id: shards.length, x, y, taken: false });
  }

  return { props, lamps, shards };
}
