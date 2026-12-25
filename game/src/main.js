// Emberfall Vale — Starlight Courier.
// An open-world courier adventure: cross the vale on foot, by scooter and by
// sailboat, carrying parcels between its market, windmill, lighthouse,
// observatory and crystal falls. WASD/arrows + mouse, E to interact, M map.

import {
  WORLD, BIOMES, RIVER, LAKE, POOL, LANDMARKS, QUESTS, NPC_DEFS,
  buildProps, findRoute, isWater, clamp, lerp, dist, makeRng,
} from './world.js';
import {
  paintGround, drawWaterFx, drawProp, drawHero, drawNpc,
  drawScooter, drawBoat, drawSheep, drawDuck, drawStar, shadow,
} from './art.js';

const VIEW_W = 1280, VIEW_H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const { props, lamps, shards } = buildProps();
const ground = paintGround();
const colliders = props.filter((p) => p.r > 0);

// ---- State -------------------------------------------------------------------
const G = {
  mode: 'title',
  t: 0,
  hour: 9.6,
  hero: { x: 878, y: 1532, dir: 1, moving: false, walk: 0, vx: 0, vy: 0 },
  ride: 'foot',
  scooter: { x: 1006, y: 1548, angle: -0.5, wheel: 0, speed: 0 },
  boat: { x: 2495, y: 2045, angle: 2.6, speed: 0 },
  cam: { x: 920, y: 1265 },
  questIdx: 0,
  stage: 'pickup',
  roundQuest: null,
  coins: 25,
  xp: 0,
  shardsTaken: new Set(),
  discovered: new Set(),
  banner: null,
  prompt: '',
  mapOpen: false,
  helpOpen: false,
  muted: false,
  moveTarget: null,
  route: [],
  routeTimer: 0,
  particles: [],
  fireworks: 0,
  keys: new Set(),
  started: false,
};

const rng = makeRng(424242);
const npcs = NPC_DEFS.map((d, i) => ({
  ...d, homeX: d.x, homeY: d.y, dir: i % 2 ? -1 : 1,
  moving: false, walk: rng() * 6, tx: d.x, ty: d.y, wait: rng() * 4,
}));
const sheep = Array.from({ length: 7 }, (_, i) => ({
  x: 1980 + rng() * 420, y: 560 + rng() * 300, dir: 1,
  moving: false, tx: 0, ty: 0, wait: rng() * 5, seed: i * 1.7,
}));
const ducks = Array.from({ length: 6 }, (_, i) => ({
  x: LAKE.x - 260 + rng() * 520, y: LAKE.y - 160 + rng() * 320,
  dir: 1, tx: 0, ty: 0, wait: rng() * 4, seed: i * 2.3,
}));
const birds = Array.from({ length: 9 }, (_, i) => ({
  cx: 1500 + rng() * 900, cy: 500 + rng() * 700,
  r: 160 + rng() * 260, a: rng() * 6.28, speed: 0.05 + rng() * 0.05, seed: i,
}));
const clouds = Array.from({ length: 6 }, () => ({
  x: rng() * WORLD.w, y: rng() * WORLD.h, r: 240 + rng() * 300, v: 7 + rng() * 9,
}));

// ---- Save / load ---------------------------------------------------------------
const SAVE_KEY = 'emberfall-vale-v1';
function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      questIdx: G.questIdx, stage: G.stage, coins: G.coins, xp: G.xp,
      shards: [...G.shardsTaken], discovered: [...G.discovered],
      hero: { x: G.hero.x, y: G.hero.y },
    }));
  } catch { /* private mode: play on without saving */ }
}
function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const s = JSON.parse(raw);
    G.questIdx = clamp(s.questIdx | 0, 0, QUESTS.length);
    G.stage = s.stage === 'deliver' ? 'deliver' : 'pickup';
    G.coins = s.coins | 0;
    G.xp = s.xp | 0;
    G.shardsTaken = new Set(s.shards || []);
    G.discovered = new Set(s.discovered || []);
    for (const sh of shards) sh.taken = G.shardsTaken.has(sh.id);
    if (s.hero && !isWater(s.hero.x, s.hero.y)) { G.hero.x = s.hero.x; G.hero.y = s.hero.y; }
    return true;
  } catch { return false; }
}
const hadSave = load();
G.cam.x = G.hero.x; G.cam.y = G.hero.y;

const levelOf = (xp) => 1 + Math.floor(Math.sqrt(xp / 55));

// ---- Audio ---------------------------------------------------------------------
let audio = null, engineOsc = null, engineGain = null;
function ensureAudio() {
  if (audio || G.muted) return;
  try {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = audio.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 52;
    engineGain = audio.createGain();
    engineGain.gain.value = 0;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 320;
    engineOsc.connect(filter).connect(engineGain).connect(audio.destination);
    engineOsc.start();
  } catch { audio = null; }
}
function beep(freq, dur = 0.12, type = 'sine', vol = 0.16, when = 0) {
  if (!audio || G.muted) return;
  const t0 = audio.currentTime + when;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(audio.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}
const sndPickup = () => { beep(660, 0.1, 'triangle'); beep(880, 0.14, 'triangle', 0.16, 0.09); };
const sndDeliver = () => [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.18, 'triangle', 0.17, i * 0.1));
const sndCoin = () => { beep(1180, 0.07, 'square', 0.07); beep(1560, 0.12, 'square', 0.07, 0.06); };
const sndShard = () => { beep(1560, 0.1, 'sine', 0.14); beep(2090, 0.16, 'sine', 0.12, 0.07); };
const sndMount = () => beep(392, 0.1, 'triangle', 0.13);

// ---- Quests ----------------------------------------------------------------------
function currentQuest() {
  if (G.questIdx < QUESTS.length) return QUESTS[G.questIdx];
  return G.roundQuest;
}
function questTarget() {
  const q = currentQuest();
  if (!q) return null;
  return G.stage === 'pickup' ? q.from : q.to;
}
function makeRoundQuest() {
  const spots = LANDMARKS.filter((l) => l.kind !== 'bridge' && l.kind !== 'fountain');
  let a = spots[Math.floor(rng() * spots.length)];
  let b = spots[Math.floor(rng() * spots.length)];
  if (a === b) b = spots[(spots.indexOf(b) + 3) % spots.length];
  G.roundQuest = {
    title: 'Starlight Round',
    item: 'Parcel for ' + b.name,
    from: { name: a.name, place: a.name, x: a.x, y: a.y + 78 },
    to: { name: b.name, place: b.name, x: b.x, y: b.y + 78 },
    coins: 45 + Math.floor(dist(a.x, a.y, b.x, b.y) / 45),
    xp: 35,
    say: 'Another parcel, another road. The vale trusts its courier.',
  };
}
if (G.questIdx >= QUESTS.length && !G.roundQuest) makeRoundQuest();

function banner(title, sub = '', secs = 4.2) {
  G.banner = { title, sub, until: G.t + secs };
}

function burst(x, y, colors, n = 26, power = 190) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, sp = 40 + rng() * power;
    G.particles.push({
      kind: 'spark', x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70,
      life: 0.7 + rng() * 0.8, maxLife: 1.5,
      color: colors[i % colors.length], size: 3 + rng() * 4.4,
    });
  }
}

function gainXp(amount) {
  const before = levelOf(G.xp);
  G.xp += amount;
  const after = levelOf(G.xp);
  if (after > before) {
    banner(`Courier Level ${after}!`, 'The vale knows your name a little better.', 3.6);
    burst(G.hero.x, G.hero.y - 60, ['#ffd66e', '#ff8fab', '#8ad8d0'], 34, 230);
    beep(784, 0.16, 'triangle', 0.16);
    beep(1046, 0.22, 'triangle', 0.16, 0.12);
  }
}

function interactQuest() {
  const q = currentQuest();
  const target = questTarget();
  if (!q || !target) return false;
  if (dist(G.hero.x, G.hero.y, target.x, target.y) > 105) return false;
  if (G.stage === 'pickup') {
    G.stage = 'deliver';
    banner(`Picked up: ${q.item}`, `${q.from.name}: “${q.say}”`, 5);
    sndPickup();
    burst(target.x, target.y - 50, ['#ffd66e', '#fff3d6'], 18, 130);
  } else {
    G.coins += q.coins;
    gainXp(q.xp);
    banner(`Delivered to ${q.to.name}!  +${q.coins} coins`, `“${q.title}” complete.`, 4.6);
    sndDeliver();
    burst(G.hero.x, G.hero.y - 70, ['#ffd66e', '#7ac74f', '#ff8fab', '#8ad8d0'], 40, 250);
    const wasFinale = G.questIdx === QUESTS.length - 1;
    G.questIdx++;
    G.stage = 'pickup';
    if (wasFinale) {
      G.fireworks = 9;
      makeRoundQuest();
      setTimeout(() => banner('The Dawn Bell rings over Emberfall Vale!',
        'Story complete — Starlight Rounds now keep the parcels flowing.', 6), 2400);
    } else if (G.questIdx >= QUESTS.length) {
      makeRoundQuest();
    }
  }
  G.routeTimer = 0;
  save();
  return true;
}

// ---- Movement + collision ---------------------------------------------------------
const onDock = (x, y) =>
  (x > 2320 && x < 2590 && y > 1928 && y < 1988) ||
  (x > 2393 && x < 2453 && y > 1975 && y < 2120);

function blockedAt(x, y, radius, mode, fromX = x, fromY = y) {
  if (x < 50 || y < 60 || x > WORLD.w - 50 || y > WORLD.h - 40) return true;
  if (mode === 'boat') {
    if (!isWater(x, y) && !onDock(x, y)) return true;
  } else if (isWater(x, y) && !onDock(x, y)) {
    return true;
  }
  for (const c of colliders) {
    if (Math.abs(c.x - x) > 170 || Math.abs(c.y - y) > 170) continue;
    const rr = c.r + radius;
    // A step that moves away from a prop we already overlap is always
    // allowed, so nobody can get wedged inside a stall or a tree.
    if (dist(x, y, c.x, c.y) < rr && dist(x, y, c.x, c.y) < dist(fromX, fromY, c.x, c.y)) {
      return true;
    }
  }
  return false;
}

function terrainBlocked(x, y, mode) {
  if (x < 50 || y < 60 || x > WORLD.w - 50 || y > WORLD.h - 40) return true;
  if (mode === 'boat') return !isWater(x, y) && !onDock(x, y);
  return isWater(x, y) && !onDock(x, y);
}

function moveEntity(e, dx, dy, radius, mode) {
  if (!terrainBlocked(e.x + dx, e.y, mode)) e.x += dx;
  if (!terrainBlocked(e.x, e.y + dy, mode)) e.y += dy;
  // Slide around solid props: push out along the contact normal instead of
  // stopping dead, so brushing a stall or tree never wedges the courier.
  const keepX = e.x, keepY = e.y;
  for (const c of colliders) {
    if (Math.abs(c.x - e.x) > 180 || Math.abs(c.y - e.y) > 180) continue;
    const rr = c.r + radius;
    const d = dist(e.x, e.y, c.x, c.y);
    if (d < rr && d > 0.01) {
      e.x = c.x + ((e.x - c.x) / d) * rr;
      e.y = c.y + ((e.y - c.y) / d) * rr;
    }
  }
  if (terrainBlocked(e.x, e.y, mode)) { e.x = keepX; e.y = keepY; }
}

function angleLerp(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * clamp(t, 0, 1);
}

// ---- Input -------------------------------------------------------------------------
window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) ev.preventDefault();
  ensureAudio();
  if (G.mode === 'title') {
    if (k === 'enter' || k === ' ') startGame();
    return;
  }
  G.keys.add(k);
  if (k === 'm') G.mapOpen = !G.mapOpen;
  if (k === 'h') G.helpOpen = !G.helpOpen;
  if (k === 'n') {
    G.muted = !G.muted;
    if (engineGain) engineGain.gain.value = 0;
    banner(G.muted ? 'Sound off' : 'Sound on', '', 1.6);
  }
  if (k === 'e') doInteract();
  if (k === 'escape') { G.mapOpen = false; G.helpOpen = false; }
});
window.addEventListener('keyup', (ev) => G.keys.delete(ev.key.toLowerCase()));

canvas.addEventListener('pointerdown', (ev) => {
  ensureAudio();
  if (G.mode === 'title') { startGame(); return; }
  if (G.mapOpen || G.helpOpen) return;
  const rect = canvas.getBoundingClientRect();
  const sx = ((ev.clientX - rect.left) / rect.width) * VIEW_W;
  const sy = ((ev.clientY - rect.top) / rect.height) * VIEW_H;
  G.moveTarget = {
    x: clamp(G.cam.x - VIEW_W / 2 + sx, 60, WORLD.w - 60),
    y: clamp(G.cam.y - VIEW_H / 2 + sy, 70, WORLD.h - 50),
  };
  burst(G.moveTarget.x, G.moveTarget.y, ['#ffd66e'], 7, 60);
});

function startGame() {
  G.mode = 'play';
  G.started = true;
  const q = currentQuest();
  if (q) {
    banner(q.title, G.stage === 'pickup'
      ? `Pick up the ${q.item} at ${q.from.place}. Follow the golden route.`
      : `Deliver the ${q.item} to ${q.to.name} at ${q.to.place}.`, 5.4);
  }
  beep(523, 0.14, 'triangle', 0.14);
  beep(784, 0.2, 'triangle', 0.14, 0.12);
}

function doInteract() {
  if (G.mapOpen || G.helpOpen) return;
  if (interactQuest()) return;
  const h = G.hero;
  if (G.ride === 'scooter') {
    G.ride = 'foot';
    h.x = G.scooter.x + 44; h.y = G.scooter.y + 26;
    if (blockedAt(h.x, h.y, 20, 'foot')) { h.x = G.scooter.x - 44; h.y = G.scooter.y + 26; }
    banner('Parked the scooter', 'Press E beside it to ride again.', 2.2);
    sndMount();
    return;
  }
  if (G.ride === 'boat') {
    // Find the nearest dry land to step onto.
    for (let r = 70; r <= 190; r += 30) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const x = G.boat.x + Math.cos(a) * r, y = G.boat.y + Math.sin(a) * r;
        if (!isWater(x, y) && !blockedAt(x, y, 20, 'foot')) {
          G.ride = 'foot';
          h.x = x; h.y = y;
          banner('Stepped ashore', 'Press E beside the boat to sail again.', 2.2);
          sndMount();
          return;
        }
      }
    }
    banner('Too far from shore', 'Sail closer to land or a dock to step off.', 2.6);
    return;
  }
  if (dist(h.x, h.y, G.scooter.x, G.scooter.y) < 95) {
    G.ride = 'scooter';
    h.x = G.scooter.x; h.y = G.scooter.y;
    banner('On the scooter!', 'Fast roads ahead. Shift for a burst, E to park.', 2.6);
    sndMount();
    return;
  }
  if (dist(h.x, h.y, G.boat.x, G.boat.y) < 120) {
    G.ride = 'boat';
    h.x = G.boat.x; h.y = G.boat.y;
    banner('Under sail!', 'Cross Mirror Lake and the Lantern River. E near shore to land.', 3);
    sndMount();
    return;
  }
  for (const n of npcs) {
    if (dist(h.x, h.y, n.x, n.y) < 85) {
      banner(n.name, `“${n.line}”`, 3.8);
      beep(587, 0.1, 'triangle', 0.1);
      return;
    }
  }
}

function computePrompt() {
  if (G.mode !== 'play' || G.mapOpen || G.helpOpen) return '';
  const h = G.hero;
  const target = questTarget();
  if (target && dist(h.x, h.y, target.x, target.y) <= 105) {
    return G.stage === 'pickup' ? 'E — Pick up parcel' : 'E — Deliver parcel';
  }
  if (G.ride === 'scooter') return 'E — Park scooter';
  if (G.ride === 'boat') return 'E — Step ashore';
  if (dist(h.x, h.y, G.scooter.x, G.scooter.y) < 95) return 'E — Ride scooter';
  if (dist(h.x, h.y, G.boat.x, G.boat.y) < 120) return 'E — Sail the boat';
  for (const n of npcs) if (dist(h.x, h.y, n.x, n.y) < 85) return `E — Talk to ${n.name}`;
  return '';
}

// ---- Update ---------------------------------------------------------------------------
function darknessAt(hour) {
  if (hour > 7.6 && hour < 17.1) return 0;
  if (hour >= 17.1 && hour < 19.6) return ((hour - 17.1) / 2.5) * 0.82;
  if (hour >= 19.6 || hour < 5.1) return 0.88;
  return 0.88 - ((hour - 5.1) / 2.5) * 0.88;
}

function update(dt) {
  G.t += dt;
  if (G.mode !== 'play') return;
  G.hour = (G.hour + dt / 30) % 24; // one game hour per 30 seconds

  // Input direction (keyboard, else click-to-move target).
  let ix = 0, iy = 0;
  if (G.keys.has('a') || G.keys.has('arrowleft')) ix -= 1;
  if (G.keys.has('d') || G.keys.has('arrowright')) ix += 1;
  if (G.keys.has('w') || G.keys.has('arrowup')) iy -= 1;
  if (G.keys.has('s') || G.keys.has('arrowdown')) iy += 1;
  if (ix || iy) G.moveTarget = null;
  else if (G.moveTarget) {
    const dx = G.moveTarget.x - G.hero.x, dy = G.moveTarget.y - G.hero.y;
    if (Math.hypot(dx, dy) < 26) G.moveTarget = null;
    else { ix = dx; iy = dy; }
  }
  const mag = Math.hypot(ix, iy);
  if (mag > 0) { ix /= mag; iy /= mag; }
  const sprint = G.keys.has('shift');
  const h = G.hero;
  h.moving = mag > 0;

  if (G.ride === 'foot') {
    const speed = sprint ? 315 : 218;
    moveEntity(h, ix * speed * dt, iy * speed * dt, 20, 'foot');
    if (ix) h.dir = ix > 0 ? 1 : -1;
    if (h.moving) h.walk += dt * (sprint ? 13 : 10);
  } else if (G.ride === 'scooter') {
    const s = G.scooter;
    const targetSpeed = h.moving ? (sprint ? 560 : 435) : 0;
    s.speed = lerp(s.speed, targetSpeed, 1 - Math.exp(-dt * 3.2));
    if (h.moving) s.angle = angleLerp(s.angle, Math.atan2(iy, ix), dt * 6.5);
    moveEntity(s, Math.cos(s.angle) * s.speed * dt, Math.sin(s.angle) * s.speed * dt, 26, 'scooter');
    s.wheel += (s.speed * dt) / 17;
    h.x = s.x; h.y = s.y;
    h.dir = Math.cos(s.angle) >= 0 ? 1 : -1;
    if (s.speed > 240 && rng() < 0.55) {
      G.particles.push({
        kind: 'dust', x: s.x - Math.cos(s.angle) * 44, y: s.y - Math.sin(s.angle) * 44 + 8,
        vx: -Math.cos(s.angle) * 40 + (rng() - 0.5) * 30, vy: -18 - rng() * 22,
        life: 0.55, maxLife: 0.55, size: 7 + rng() * 9,
      });
    }
    if (engineGain && !G.muted) {
      engineGain.gain.value = 0.012 + (s.speed / 560) * 0.035;
      engineOsc.frequency.value = 50 + (s.speed / 560) * 68;
    }
  } else if (G.ride === 'boat') {
    const b = G.boat;
    const targetSpeed = h.moving ? (sprint ? 385 : 295) : 0;
    b.speed = lerp(b.speed, targetSpeed, 1 - Math.exp(-dt * 1.7));
    if (h.moving) b.angle = angleLerp(b.angle, Math.atan2(iy, ix), dt * 2.6);
    moveEntity(b, Math.cos(b.angle) * b.speed * dt, Math.sin(b.angle) * b.speed * dt, 30, 'boat');
    h.x = b.x; h.y = b.y;
    h.dir = Math.cos(b.angle) >= 0 ? 1 : -1;
    if (b.speed > 90 && rng() < 0.7) {
      G.particles.push({
        kind: 'wake', x: b.x - Math.cos(b.angle) * 56, y: b.y - Math.sin(b.angle) * 56,
        vx: -Math.cos(b.angle) * 26, vy: -Math.sin(b.angle) * 26,
        life: 1.15, maxLife: 1.15, size: 12 + rng() * 14,
      });
    }
  }
  if (G.ride !== 'scooter' && engineGain) engineGain.gain.value = 0;

  // Camera follows with a soft lead.
  const leadX = G.ride === 'foot' ? ix * 46 : Math.cos(G.ride === 'scooter' ? G.scooter.angle : G.boat.angle) * 70;
  const leadY = G.ride === 'foot' ? iy * 30 : Math.sin(G.ride === 'scooter' ? G.scooter.angle : G.boat.angle) * 44;
  G.cam.x = lerp(G.cam.x, h.x + leadX, 1 - Math.exp(-dt * 4.2));
  G.cam.y = lerp(G.cam.y, h.y + leadY, 1 - Math.exp(-dt * 4.2));
  G.cam.x = clamp(G.cam.x, VIEW_W / 2 - 120, WORLD.w - VIEW_W / 2 + 120);
  G.cam.y = clamp(G.cam.y, VIEW_H / 2 - 90, WORLD.h - VIEW_H / 2 + 90);

  // Villagers wander near home.
  for (const n of npcs) {
    n.wait -= dt;
    const d = dist(n.x, n.y, n.tx, n.ty);
    if (d < 12) {
      n.moving = false;
      if (n.wait <= 0) {
        n.tx = n.homeX + (rng() - 0.5) * 190;
        n.ty = n.homeY + (rng() - 0.5) * 150;
        n.wait = 1.6 + rng() * 4;
        if (isWater(n.tx, n.ty)) { n.tx = n.homeX; n.ty = n.homeY; }
      }
    } else {
      n.moving = true;
      const vx = (n.tx - n.x) / d, vy = (n.ty - n.y) / d;
      moveEntity(n, vx * 62 * dt, vy * 62 * dt, 16, 'foot');
      if (vx) n.dir = vx > 0 ? 1 : -1;
      n.walk += dt * 8;
    }
  }
  // Sheep graze on Observatory Hill.
  for (const a of sheep) {
    a.wait -= dt;
    if (!a.tx || dist(a.x, a.y, a.tx, a.ty) < 14) {
      a.moving = false;
      if (a.wait <= 0) {
        a.tx = 1980 + rng() * 460; a.ty = 540 + rng() * 340;
        a.wait = 2 + rng() * 5;
      }
    } else {
      a.moving = true;
      const d = dist(a.x, a.y, a.tx, a.ty);
      a.x += ((a.tx - a.x) / d) * 44 * dt;
      a.y += ((a.ty - a.y) / d) * 44 * dt;
      a.dir = a.tx > a.x ? 1 : -1;
    }
  }
  // Ducks paddle Mirror Lake.
  for (const a of ducks) {
    a.wait -= dt;
    if (!a.tx || dist(a.x, a.y, a.tx, a.ty) < 16) {
      if (a.wait <= 0) {
        const ang = rng() * Math.PI * 2, rr = Math.sqrt(rng()) * 0.72;
        a.tx = LAKE.x + Math.cos(ang) * LAKE.rx * rr;
        a.ty = LAKE.y + Math.sin(ang) * LAKE.ry * rr;
        a.wait = 1 + rng() * 3;
      }
    } else {
      const d = dist(a.x, a.y, a.tx, a.ty);
      a.x += ((a.tx - a.x) / d) * 52 * dt;
      a.y += ((a.ty - a.y) / d) * 52 * dt;
      a.dir = a.tx > a.x ? 1 : -1;
    }
  }
  for (const b of birds) b.a += b.speed * dt;
  for (const c of clouds) {
    c.x += c.v * dt;
    if (c.x - c.r > WORLD.w) c.x = -c.r;
  }

  // Star shards.
  for (const sh of shards) {
    if (!sh.taken && dist(h.x, h.y, sh.x, sh.y) < 42) {
      sh.taken = true;
      G.shardsTaken.add(sh.id);
      G.coins += 5;
      gainXp(4);
      sndShard();
      burst(sh.x, sh.y - 18, ['#ffd66e', '#fff3d6'], 12, 110);
      banner(`Star shard ${G.shardsTaken.size} / 40`, '+5 coins', 1.8);
      save();
    }
  }
  // Landmark discovery.
  for (const lm of LANDMARKS) {
    if (!G.discovered.has(lm.name) && dist(h.x, h.y, lm.x, lm.y) < 215) {
      G.discovered.add(lm.name);
      gainXp(10);
      banner(lm.name, 'New landmark discovered  ·  +10 XP', 3.2);
      beep(698, 0.14, 'triangle', 0.12);
      save();
    }
  }

  // Route refresh.
  G.routeTimer -= dt;
  const target = questTarget();
  if (target && G.routeTimer <= 0) {
    G.route = findRoute(h.x, h.y, target.x, target.y);
    G.routeTimer = 0.6;
  }

  // Ambient particles: petals by day, fireflies after dusk.
  const dark = darknessAt(G.hour);
  if (rng() < 0.24) {
    const px = G.cam.x + (rng() - 0.5) * VIEW_W;
    const py = G.cam.y + (rng() - 0.5) * VIEW_H;
    if (dark > 0.3) {
      G.particles.push({
        kind: 'firefly', x: px, y: py,
        vx: (rng() - 0.5) * 26, vy: (rng() - 0.5) * 20,
        life: 2.6 + rng() * 2, maxLife: 4.6, size: 2.6 + rng() * 2, seed: rng() * 9,
      });
    } else {
      G.particles.push({
        kind: 'petal', x: px, y: py - 160,
        vx: 18 + rng() * 26, vy: 26 + rng() * 30,
        life: 4.4, maxLife: 4.4, size: 3.4 + rng() * 3,
        color: ['#ffd9e8', '#fff3d6', '#d8f0c8'][Math.floor(rng() * 3)], seed: rng() * 9,
      });
    }
  }
  // Finale fireworks.
  if (G.fireworks > 0) {
    G.fireworks -= dt;
    if (rng() < 0.16) {
      burst(h.x + (rng() - 0.5) * 760, h.y - 260 - rng() * 190,
        ['#ffd66e', '#ff8fab', '#8ad8d0', '#c39bff', '#7ac74f'], 42, 300);
      beep(180 + rng() * 160, 0.3, 'sine', 0.1);
    }
  }
  // Particle physics.
  for (const p of G.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'spark') p.vy += 330 * dt;
    if (p.kind === 'petal') p.x += Math.sin(G.t * 2.4 + p.seed) * 34 * dt;
    if (p.kind === 'firefly') {
      p.x += Math.sin(G.t * 1.8 + p.seed) * 22 * dt;
      p.y += Math.cos(G.t * 1.5 + p.seed) * 16 * dt;
    }
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  G.prompt = computePrompt();
}

// ---- Drawing helpers ---------------------------------------------------------------
function panel(x, y, w, h, fill = 'rgba(43,32,24,0.86)') {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,140,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}
function text(str, x, y, size = 17, color = '#fff6e0', align = 'left', bold = false) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = 'rgba(30,20,12,0.65)';
  ctx.fillText(str, x + 1.6, y + 1.8);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function drawWorld() {
  const view = {
    x: G.cam.x - VIEW_W / 2, y: G.cam.y - VIEW_H / 2, w: VIEW_W, h: VIEW_H,
  };
  const dark = darknessAt(G.hour);
  const sunAngle = ((G.hour - 6) / 12) * Math.PI;
  const sun = {
    dx: -Math.cos(sunAngle) * (dark > 0.4 ? 0.25 : 1),
    dy: 0.4,
    hour: G.hour,
  };

  ctx.save();
  ctx.translate(-view.x, -view.y);
  ctx.drawImage(ground, 0, 0);
  drawWaterFx(ctx, G.t, view);

  // Golden route to the current objective.
  const target = questTarget();
  if (target && G.route.length > 1 && G.mode === 'play') {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [width, color, dash] of [
      [13, 'rgba(90,58,20,0.45)', []],
      [9, 'rgba(255,214,110,0.92)', [22, 17]],
      [4, 'rgba(255,248,225,0.95)', [22, 17]],
    ]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.lineDashOffset = -G.t * 64;
      ctx.beginPath();
      ctx.moveTo(G.route[0][0], G.route[0][1]);
      for (let i = 1; i < G.route.length; i++) ctx.lineTo(G.route[i][0], G.route[i][1]);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // Objective beacon: light pillar, pulsing ring, floating marker.
    const pulse = 0.5 + 0.5 * Math.sin(G.t * 3.4);
    const pillar = ctx.createLinearGradient(0, target.y - 300, 0, target.y);
    pillar.addColorStop(0, 'rgba(255,220,130,0)');
    pillar.addColorStop(1, `rgba(255,220,130,${0.34 + pulse * 0.16})`);
    ctx.fillStyle = pillar;
    ctx.fillRect(target.x - 17, target.y - 300, 34, 300);
    ctx.strokeStyle = `rgba(255,214,110,${0.65 + pulse * 0.35})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(target.x, target.y + 6, 44 + pulse * 13, 19 + pulse * 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    const bobY = Math.sin(G.t * 2.6) * 7;
    ctx.fillStyle = '#ffd66e';
    ctx.beginPath(); ctx.arc(target.x, target.y - 118 + bobY, 27, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#a86f28'; ctx.lineWidth = 4; ctx.stroke();
    if (G.stage === 'pickup') {
      text('!', target.x, target.y - 106 + bobY, 38, '#7a4a14', 'center', true);
    } else {
      ctx.fillStyle = '#b07a4a';
      ctx.fillRect(target.x - 15, target.y - 130 + bobY, 30, 24);
      ctx.strokeStyle = '#c94f4f'; ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(target.x, target.y - 130 + bobY);
      ctx.lineTo(target.x, target.y - 106 + bobY);
      ctx.moveTo(target.x - 15, target.y - 118 + bobY);
      ctx.lineTo(target.x + 15, target.y - 118 + bobY);
      ctx.stroke();
    }
    text(target.place, target.x, target.y - 162 + bobY, 19, '#fff3d6', 'center', true);
  }

  // Star shards glinting.
  for (const sh of shards) {
    if (sh.taken) continue;
    if (sh.x < view.x - 50 || sh.x > view.x + view.w + 50 || sh.y < view.y - 50 || sh.y > view.y + view.h + 50) continue;
    const bobY = Math.sin(G.t * 2.8 + sh.id * 1.3) * 5;
    const glow = ctx.createRadialGradient(sh.x, sh.y - 16 + bobY, 2, sh.x, sh.y - 16 + bobY, 34);
    glow.addColorStop(0, 'rgba(255,224,150,0.75)');
    glow.addColorStop(1, 'rgba(255,224,150,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sh.x, sh.y - 16 + bobY, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd66e';
    drawStar(ctx, sh.x, sh.y - 16 + bobY, 14, G.t * 1.6 + sh.id);
    ctx.fillStyle = '#fff8e0';
    drawStar(ctx, sh.x, sh.y - 16 + bobY, 7, G.t * 1.6 + sh.id);
  }

  // Y-sorted entities.
  const drawables = [];
  for (const p of props) {
    if (p.x < view.x - 260 || p.x > view.x + view.w + 260) continue;
    if (p.y < view.y - 420 || p.y > view.y + view.h + 180) continue;
    drawables.push({ y: p.y, draw: () => drawProp(ctx, p, G.t, sun, dark) });
  }
  for (const n of npcs) {
    drawables.push({
      y: n.y,
      draw: () => {
        drawNpc(ctx, n, G.t, sun);
        if (dist(n.x, n.y, G.hero.x, G.hero.y) < 280) {
          ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
          const tw = ctx.measureText(n.name).width + 18;
          ctx.fillStyle = 'rgba(43,32,24,0.62)';
          ctx.beginPath(); ctx.roundRect(n.x - tw / 2, n.y - 122, tw, 23, 8); ctx.fill();
          text(n.name, n.x, n.y - 106, 15, '#fff6e0', 'center', true);
        }
      },
    });
  }
  for (const a of sheep) drawables.push({ y: a.y, draw: () => drawSheep(ctx, a, G.t, sun) });
  for (const a of ducks) drawables.push({ y: a.y, draw: () => drawDuck(ctx, a, G.t) });
  if (G.ride !== 'scooter') {
    drawables.push({ y: G.scooter.y, draw: () => drawScooter(ctx, G.scooter, G.t, sun, dark, false) });
  }
  if (G.ride !== 'boat') {
    drawables.push({ y: G.boat.y, draw: () => drawBoat(ctx, G.boat, G.t, dark, false) });
  }
  drawables.push({
    y: G.hero.y + 1,
    draw: () => {
      if (G.ride === 'scooter') drawScooter(ctx, G.scooter, G.t, sun, dark, true);
      else if (G.ride === 'boat') drawBoat(ctx, G.boat, G.t, dark, true);
      else drawHero(ctx, G.hero, G.t, sun, dark);
    },
  });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // Landmark name plates for the big structures in view.
  for (const lm of LANDMARKS) {
    if (lm.kind === 'fountain' || lm.kind === 'bridge') continue;
    if (lm.x < view.x - 80 || lm.x > view.x + view.w + 80) continue;
    if (lm.y < view.y - 60 || lm.y > view.y + view.h + 80) continue;
    const plateY = lm.y + (lm.kind === 'lighthouse' ? 52 : 44);
    ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
    const tw = ctx.measureText(lm.name).width + 26;
    ctx.fillStyle = 'rgba(43,32,24,0.72)';
    ctx.beginPath(); ctx.roundRect(lm.x - tw / 2, plateY - 19, tw, 27, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,140,0.6)'; ctx.lineWidth = 1.8; ctx.stroke();
    text(lm.name, lm.x, plateY, 16, '#ffe9b8', 'center', true);
  }

  // Particles.
  for (const p of G.particles) {
    const fade = clamp(p.life / p.maxLife, 0, 1);
    if (p.kind === 'spark') {
      ctx.globalAlpha = fade;
      ctx.fillStyle = p.color;
      drawStar(ctx, p.x, p.y, p.size, G.t * 4 + p.x);
    } else if (p.kind === 'dust') {
      ctx.globalAlpha = fade * 0.34;
      ctx.fillStyle = '#e8dcc0';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - fade * 0.6), 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'wake') {
      ctx.globalAlpha = fade * 0.5;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size * (1.7 - fade * 0.7), p.size * 0.42 * (1.7 - fade * 0.7), 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'petal') {
      ctx.globalAlpha = fade * 0.85;
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(G.t * 2.6 + p.seed);
      ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (p.kind === 'firefly') {
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(G.t * 2.6 + p.seed * 3));
      ctx.globalAlpha = fade * twinkle;
      const glow = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 15);
      glow.addColorStop(0, 'rgba(255,240,160,0.95)');
      glow.addColorStop(1, 'rgba(255,240,160,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Drifting cloud shadows.
  for (const c of clouds) {
    if (c.x + c.r < view.x || c.x - c.r > view.x + view.w) continue;
    const cg = ctx.createRadialGradient(c.x, c.y, c.r * 0.2, c.x, c.y, c.r);
    cg.addColorStop(0, 'rgba(36,54,66,0.17)');
    cg.addColorStop(1, 'rgba(36,54,66,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.r, c.r * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Birds wheeling overhead.
  ctx.strokeStyle = 'rgba(46,50,72,0.8)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  for (const b of birds) {
    const bx = b.cx + Math.cos(b.a) * b.r;
    const by = b.cy + Math.sin(b.a) * b.r * 0.55;
    if (bx < view.x - 40 || bx > view.x + view.w + 40 || by < view.y - 40 || by > view.y + view.h + 40) continue;
    const flap = Math.sin(G.t * 9 + b.seed * 2.2) * 7;
    const heading = b.a + Math.PI / 2;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(heading);
    ctx.beginPath();
    ctx.moveTo(-15, flap);
    ctx.quadraticCurveTo(-6, -4, 0, 0);
    ctx.quadraticCurveTo(6, -4, 15, flap);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // ---- Lighting: dusk warmth, night blue, then lantern glows on top.
  const duskWarm = clamp(1 - Math.abs(G.hour - 18.3) / 1.7, 0, 1)
    + clamp(1 - Math.abs(G.hour - 6.2) / 1.4, 0, 1) * 0.7;
  if (duskWarm > 0.02) {
    ctx.fillStyle = `rgba(255,138,64,${duskWarm * 0.17})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (dark > 0.02) {
    ctx.fillStyle = `rgba(22,30,72,${dark * 0.5})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.globalCompositeOperation = 'lighter';
    const glowAt = (wx, wy, r, strength) => {
      const sx = wx - view.x, sy = wy - view.y;
      if (sx < -r || sx > VIEW_W + r || sy < -r || sy > VIEW_H + r) return;
      const g = ctx.createRadialGradient(sx, sy, 3, sx, sy, r);
      g.addColorStop(0, `rgba(255,205,110,${strength * dark})`);
      g.addColorStop(1, 'rgba(255,205,110,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    };
    for (const [lx, ly] of lamps) glowAt(lx, ly - 62, 118, 0.4);
    glowAt(G.hero.x, G.hero.y - 44, 168, 0.5);
    glowAt(3075, 1605 - 262, 210, 0.55);
    glowAt(920, 1265 - 70, 150, 0.34);
    ctx.globalCompositeOperation = 'source-over';
  }
  // Vignette.
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.52, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.72);
  vig.addColorStop(0, 'rgba(20,16,30,0)');
  vig.addColorStop(1, 'rgba(20,16,30,0.30)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

// ---- HUD ---------------------------------------------------------------------------
function drawMinimap() {
  const cx = VIEW_W - 122, cy = VIEW_H - 140, r = 102;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(43,32,24,0.88)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,140,0.7)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  const sx = (wx) => cx - r + (wx / WORLD.w) * r * 2;
  const sy = (wy) => cy - r + (wy / WORLD.h) * r * 2;
  ctx.fillStyle = '#79b657';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  for (const b of BIOMES) {
    ctx.fillStyle = b.fill;
    ctx.beginPath();
    ctx.ellipse(sx(b.x), sy(b.y), (b.rx / WORLD.w) * r * 2, (b.ry / WORLD.h) * r * 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#3a9bc4';
  ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(sx(RIVER[0][0]), sy(RIVER[0][1]));
  for (const [x, y] of RIVER) ctx.lineTo(sx(x), sy(y));
  ctx.stroke();
  ctx.fillStyle = '#3a9bc4';
  ctx.beginPath();
  ctx.ellipse(sx(LAKE.x), sy(LAKE.y), (LAKE.rx / WORLD.w) * r * 2, (LAKE.ry / WORLD.h) * r * 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(sx(POOL.x), sy(POOL.y), (POOL.rx / WORLD.w) * r * 2, (POOL.ry / WORLD.h) * r * 2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Route + objective + landmarks.
  if (G.route.length > 1) {
    ctx.strokeStyle = '#ffd66e';
    ctx.lineWidth = 3.4;
    ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = -G.t * 22;
    ctx.beginPath();
    ctx.moveTo(sx(G.route[0][0]), sy(G.route[0][1]));
    for (const [x, y] of G.route) ctx.lineTo(sx(x), sy(y));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const lm of LANDMARKS) {
    ctx.fillStyle = '#fff6e0';
    ctx.beginPath(); ctx.arc(sx(lm.x), sy(lm.y), 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(90,58,20,0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  const target = questTarget();
  if (target) {
    ctx.fillStyle = '#ffd66e';
    drawStar(ctx, sx(target.x), sy(target.y), 9 + Math.sin(G.t * 4) * 2, G.t * 1.4);
  }
  // Hero arrow.
  ctx.save();
  ctx.translate(sx(G.hero.x), sy(G.hero.y));
  const heading = G.ride === 'scooter' ? G.scooter.angle
    : G.ride === 'boat' ? G.boat.angle : (G.hero.dir > 0 ? 0 : Math.PI);
  ctx.rotate(heading);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#c94f4f'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(11, 0); ctx.lineTo(-8, -7); ctx.lineTo(-4, 0); ctx.lineTo(-8, 7);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  text('M — Map', cx, cy + r + 26, 15, '#ffe9b8', 'center', true);
}

function drawHud() {
  const q = currentQuest();
  const target = questTarget();
  // Quest card.
  panel(18, 16, 438, 118);
  ctx.fillStyle = '#ffd66e';
  drawStar(ctx, 48, 46, 15, G.t * 0.9);
  text(q ? q.title : 'Free Roam', 72, 54, 23, '#ffe9b8', 'left', true);
  if (q && target) {
    const metres = Math.round(dist(G.hero.x, G.hero.y, target.x, target.y) / 9);
    const line = G.stage === 'pickup'
      ? `Pick up: ${q.item}`
      : `Deliver: ${q.item}`;
    text(line, 34, 86, 18.5, '#fff6e0', 'left', true);
    text(`→ ${target.place}  ·  ${metres} m  ·  reward ${q.coins} coins`, 34, 112, 16.5, '#ffd9a0');
  }
  // Story progress pips.
  for (let i = 0; i < QUESTS.length; i++) {
    ctx.fillStyle = i < G.questIdx ? '#ffd66e' : 'rgba(255,246,224,0.28)';
    ctx.beginPath(); ctx.arc(392 + i * 11, 40, 4.2, 0, Math.PI * 2); ctx.fill();
  }
  // Wallet / level / clock card.
  panel(VIEW_W - 366, 16, 348, 92);
  const hh = Math.floor(G.hour), mm = Math.floor((G.hour % 1) * 60);
  const clock = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const phase = G.hour < 5.5 || G.hour > 19.6 ? 'Night'
    : G.hour < 8 ? 'Dawn' : G.hour < 16.8 ? 'Day' : 'Dusk';
  ctx.fillStyle = '#ffd66e';
  ctx.beginPath(); ctx.arc(VIEW_W - 334, 44, 12, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a86f28'; ctx.lineWidth = 2.6; ctx.stroke();
  text(`${G.coins}`, VIEW_W - 314, 52, 22, '#ffe9b8', 'left', true);
  ctx.fillStyle = '#ffd66e';
  drawStar(ctx, VIEW_W - 232, 44, 11, G.t);
  text(`${G.shardsTaken.size}/40`, VIEW_W - 214, 52, 19, '#fff6e0', 'left', true);
  text(`${phase} ${clock}`, VIEW_W - 34, 52, 19, '#fff6e0', 'right', true);
  const lvl = levelOf(G.xp);
  const lvlBase = 55 * (lvl - 1) * (lvl - 1);
  const lvlNext = 55 * lvl * lvl;
  const frac = clamp((G.xp - lvlBase) / (lvlNext - lvlBase), 0, 1);
  text(`Courier Lv ${lvl}`, VIEW_W - 348, 90, 16.5, '#ffd9a0', 'left', true);
  ctx.fillStyle = 'rgba(255,246,224,0.22)';
  ctx.beginPath(); ctx.roundRect(VIEW_W - 232, 78, 198, 13, 7); ctx.fill();
  ctx.fillStyle = '#7ac74f';
  if (frac > 0.02) {
    ctx.beginPath(); ctx.roundRect(VIEW_W - 232, 78, 198 * frac, 13, 7); ctx.fill();
  }
  // Controls hint.
  panel(18, VIEW_H - 52, 560, 38, 'rgba(43,32,24,0.66)');
  text('WASD / click — move · Shift — hurry · E — interact · M — map · H — help',
    34, VIEW_H - 27, 15.5, '#f2e2c4');
  // Ride indicator.
  if (G.ride !== 'foot') {
    panel(18, VIEW_H - 102, 210, 40, 'rgba(43,32,24,0.72)');
    text(G.ride === 'scooter' ? 'Riding: Scooter' : 'Sailing: Boat',
      34, VIEW_H - 76, 17, '#ffe9b8', 'left', true);
  }
  // Interact prompt.
  if (G.prompt) {
    ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
    const tw = ctx.measureText(G.prompt).width + 44;
    panel(VIEW_W / 2 - tw / 2, VIEW_H - 118, tw, 46, 'rgba(58,42,26,0.92)');
    text(G.prompt, VIEW_W / 2, VIEW_H - 88, 19, '#ffe9b8', 'center', true);
  }
  // Off-screen objective arrow.
  if (target) {
    const sx = target.x - (G.cam.x - VIEW_W / 2);
    const sy = target.y - (G.cam.y - VIEW_H / 2);
    if (sx < 30 || sx > VIEW_W - 30 || sy < 30 || sy > VIEW_H - 30) {
      const ang = Math.atan2(sy - VIEW_H / 2, sx - VIEW_W / 2);
      const ex = clamp(sx, 56, VIEW_W - 56);
      const ey = clamp(sy, 150, VIEW_H - 150);
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(ang);
      ctx.fillStyle = '#ffd66e';
      ctx.strokeStyle = '#a86f28'; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(24, 0); ctx.lineTo(-12, -14); ctx.lineTo(-5, 0); ctx.lineTo(-12, 14);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      const metres = Math.round(dist(G.hero.x, G.hero.y, target.x, target.y) / 9);
      text(`${metres} m`, ex, ey + 38, 16, '#ffe9b8', 'center', true);
    }
  }
  // Banner toast.
  if (G.banner && G.t < G.banner.until) {
    const remain = G.banner.until - G.t;
    ctx.globalAlpha = clamp(remain / 0.5, 0, 1);
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    const tw = Math.max(
      ctx.measureText(G.banner.title).width,
      ctx.measureText(G.banner.sub).width * 0.72,
    ) + 64;
    const bx = VIEW_W / 2 - tw / 2;
    panel(bx, 146, tw, G.banner.sub ? 92 : 62, 'rgba(58,42,26,0.93)');
    text(G.banner.title, VIEW_W / 2, 184, 26, '#ffe9b8', 'center', true);
    if (G.banner.sub) text(G.banner.sub, VIEW_W / 2, 216, 17.5, '#fff6e0', 'center');
    ctx.globalAlpha = 1;
  }
  drawMinimap();
}

// ---- Full map ------------------------------------------------------------------------
function drawFullMap() {
  ctx.fillStyle = 'rgba(24,20,36,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const mx = 110, my = 46, mw = 1060, mh = 628;
  const sx = (wx) => mx + 36 + (wx / WORLD.w) * (mw - 72);
  const sy = (wy) => my + 78 + (wy / WORLD.h) * (mh - 150);
  const px = (mw - 72) / WORLD.w, py = (mh - 150) / WORLD.h;
  // Parchment.
  const parch = ctx.createLinearGradient(mx, my, mx, my + mh);
  parch.addColorStop(0, '#f6e8c4');
  parch.addColorStop(1, '#ecd9ac');
  ctx.fillStyle = parch;
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 20); ctx.fill();
  ctx.strokeStyle = '#a86f28'; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = 'rgba(168,111,40,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(mx + 12, my + 12, mw - 24, mh - 24, 14); ctx.stroke();
  text('Emberfall Vale', mx + mw / 2, my + 52, 34, '#6a4a1e', 'center', true);
  ctx.fillStyle = '#c94f4f';
  drawStar(ctx, mx + mw / 2 - 168, my + 42, 13, G.t * 0.7);
  drawStar(ctx, mx + mw / 2 + 168, my + 42, 13, -G.t * 0.7);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(mx + 30, my + 72, mw - 60, mh - 144, 12);
  ctx.clip();
  ctx.fillStyle = '#9ccb70';
  ctx.fillRect(mx + 30, my + 72, mw - 60, mh - 144);
  for (const b of BIOMES) {
    ctx.fillStyle = b.fill;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.ellipse(sx(b.x), sy(b.y), b.rx * px, b.ry * py, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Roads.
  ctx.strokeStyle = '#e8d29a';
  ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const roadsDraw = [
    [[920, 1260], [1560, 1195], [2070, 1180], [2360, 1580], [2360, 1835]],
    [[920, 1260], [1280, 730], [1490, 575]],
    [[920, 1260], [730, 1820], [665, 1975]],
    [[920, 1260], [1520, 1830], [1745, 2075]],
    [[2070, 1180], [2315, 800]],
    [[2315, 800], [2705, 615]],
    [[2360, 1835], [2480, 1680], [2750, 1615], [3000, 1640], [3075, 1660]],
  ];
  for (const road of roadsDraw) {
    ctx.beginPath();
    ctx.moveTo(sx(road[0][0]), sy(road[0][1]));
    for (const [x, y] of road) ctx.lineTo(sx(x), sy(y));
    ctx.stroke();
  }
  // Water.
  ctx.strokeStyle = '#3a9bc4';
  ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.moveTo(sx(RIVER[0][0]), sy(RIVER[0][1]));
  for (const [x, y] of RIVER) ctx.lineTo(sx(x), sy(y));
  ctx.stroke();
  ctx.fillStyle = '#3a9bc4';
  ctx.beginPath();
  ctx.ellipse(sx(LAKE.x), sy(LAKE.y), LAKE.rx * px, LAKE.ry * py, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(sx(POOL.x), sy(POOL.y), POOL.rx * px, POOL.ry * py, 0, 0, Math.PI * 2);
  ctx.fill();
  // Biome labels.
  const biomeLabels = [
    ['Pinewood', 600, 360], ['Crystal Highlands', 2900, 275],
    ['Observatory Hill', 2030, 1010], ['Sunken Fields', 1060, 2245],
    ['Amber Dunes', 1760, 2340], ['Mirror Lake', 2920, 2140],
    ['Lantern River', 1690, 860],
  ];
  // Little inked trees and crystals so the parchment feels surveyed.
  ctx.fillStyle = 'rgba(46,107,62,0.75)';
  for (let i = 0; i < 42; i++) {
    const tx = 180 + ((i * 389) % 1250), ty = 130 + ((i * 271) % 700);
    ctx.beginPath();
    ctx.moveTo(sx(tx), sy(ty) - 8);
    ctx.lineTo(sx(tx) + 6, sy(ty) + 5);
    ctx.lineTo(sx(tx) - 6, sy(ty) + 5);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(90,200,230,0.9)';
  for (let i = 0; i < 14; i++) {
    const tx = 2480 + ((i * 197) % 720), ty = 160 + ((i * 149) % 560);
    drawStar(ctx, sx(tx), sy(ty), 5.4, i);
  }
  for (const [name, x, y] of biomeLabels) {
    ctx.font = 'italic bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(70,52,26,0.78)';
    ctx.fillText(name, sx(x), sy(y));
  }
  // Route.
  if (G.route.length > 1) {
    ctx.strokeStyle = '#c94f4f';
    ctx.lineWidth = 4.6;
    ctx.setLineDash([11, 9]);
    ctx.lineDashOffset = -G.t * 36;
    ctx.beginPath();
    ctx.moveTo(sx(G.route[0][0]), sy(G.route[0][1]));
    for (const [x, y] of G.route) ctx.lineTo(sx(x), sy(y));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // Landmark pins + names.
  for (const lm of LANDMARKS) {
    if (lm.kind === 'fountain') continue;
    ctx.fillStyle = '#fff6e0';
    ctx.beginPath(); ctx.arc(sx(lm.x), sy(lm.y), 6.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#c94f4f';
    ctx.beginPath(); ctx.arc(sx(lm.x), sy(lm.y), 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.font = 'bold 14.5px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(246,232,196,0.85)';
    const tw = ctx.measureText(lm.name).width + 12;
    ctx.fillRect(sx(lm.x) - tw / 2, sy(lm.y) + 9, tw, 19);
    ctx.fillStyle = '#5a3d1a';
    ctx.fillText(lm.name, sx(lm.x), sy(lm.y) + 23.5);
  }
  // Objective star + hero marker.
  const target = questTarget();
  if (target) {
    ctx.fillStyle = '#e8a83a';
    drawStar(ctx, sx(target.x), sy(target.y), 15 + Math.sin(G.t * 4) * 2.6, G.t * 1.2);
    ctx.strokeStyle = '#8a5a14'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx(target.x), sy(target.y), 19, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#c94f4f';
  ctx.beginPath(); ctx.arc(sx(G.hero.x), sy(G.hero.y), 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4; ctx.stroke();
  text('You', sx(G.hero.x), sy(G.hero.y) - 16, 15, '#a83e3e', 'center', true);
  // Compass.
  const compX = mx + mw - 74, compY = my + 136;
  ctx.strokeStyle = '#a86f28'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(compX, compY, 30, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#c94f4f';
  ctx.beginPath();
  ctx.moveTo(compX, compY - 27); ctx.lineTo(compX - 8, compY + 4); ctx.lineTo(compX + 8, compY + 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5a2a';
  ctx.beginPath();
  ctx.moveTo(compX, compY + 27); ctx.lineTo(compX - 8, compY - 4); ctx.lineTo(compX + 8, compY - 4);
  ctx.closePath(); ctx.fill();
  text('N', compX, compY - 38, 17, '#6a4a1e', 'center', true);
  // Footer: objective + legend.
  const q = currentQuest();
  ctx.fillStyle = '#6a4a1e';
  if (q && target) {
    ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${q.title} — ${G.stage === 'pickup' ? 'pick up at' : 'deliver to'} ${target.place}`,
      mx + 40, my + mh - 34);
  }
  ctx.font = '16px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8a6a3a';
  ctx.fillText('★ objective   ● you   —  M / Esc to close', mx + mw - 40, my + mh - 34);
}

// ---- Help + title ---------------------------------------------------------------------
function drawHelp() {
  ctx.fillStyle = 'rgba(24,20,36,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(VIEW_W / 2 - 330, 96, 660, 528, 'rgba(58,42,26,0.95)');
  text('How to play', VIEW_W / 2, 152, 34, '#ffe9b8', 'center', true);
  const lines = [
    ['Move', 'WASD / arrow keys, or click where to go'],
    ['Hurry', 'Hold Shift (run, ride and sail faster)'],
    ['Interact', 'E — pick up, deliver, ride, sail, talk'],
    ['Map', 'M — full map of Emberfall Vale'],
    ['Sound', 'N — mute / unmute'],
    ['', ''],
    ['Your job', 'Carry parcels between the vale’s landmarks.'],
    ['', 'Follow the golden route; the star marks your goal.'],
    ['Travel', 'On foot, by scooter from the market, or by'],
    ['', 'sailboat from the harbor dock across Mirror Lake.'],
    ['Explore', '40 star shards hide in the vale. Landmarks,'],
    ['', 'villagers and a full day-night cycle await.'],
  ];
  lines.forEach(([a, b], i) => {
    const y = 202 + i * 34;
    if (a) text(a, VIEW_W / 2 - 290, y, 18, '#ffd66e', 'left', true);
    if (b) text(b, VIEW_W / 2 - 150, y, 18, '#fff6e0');
  });
  text('H / Esc to close', VIEW_W / 2, 596, 16, '#ffd9a0', 'center');
}

function drawTitle() {
  const t = G.t;
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#2b3a6e');
  sky.addColorStop(0.45, '#7a5a9e');
  sky.addColorStop(0.72, '#e8865c');
  sky.addColorStop(1, '#f2b13d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Stars fading into dawn.
  for (let i = 0; i < 90; i++) {
    const x = (i * 173.3) % VIEW_W;
    const y = (i * 97.7) % 300;
    ctx.globalAlpha = (0.35 + 0.6 * Math.abs(Math.sin(t * 1.4 + i))) * (1 - y / 340);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Sun.
  const sunGlow = ctx.createRadialGradient(640, 512, 20, 640, 512, 330);
  sunGlow.addColorStop(0, 'rgba(255,236,180,0.95)');
  sunGlow.addColorStop(0.35, 'rgba(255,190,110,0.55)');
  sunGlow.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(280, 160, 720, 560);
  ctx.fillStyle = '#ffeec2';
  ctx.beginPath(); ctx.arc(640, 512, 62, 0, Math.PI * 2); ctx.fill();
  // Layered hills with landmark silhouettes.
  const hill = (baseY, amp, color, seed) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H);
    for (let x = 0; x <= VIEW_W; x += 32) {
      ctx.lineTo(x, baseY + Math.sin(x * 0.004 + seed) * amp + Math.sin(x * 0.011 + seed * 2) * amp * 0.4);
    }
    ctx.lineTo(VIEW_W, VIEW_H);
    ctx.closePath(); ctx.fill();
  };
  hill(478, 42, '#5a4a7e', 1.3);
  // Windmill silhouette.
  ctx.save();
  ctx.translate(212, 470);
  ctx.fillStyle = '#463a66';
  ctx.beginPath();
  ctx.moveTo(-26, 60); ctx.lineTo(-15, -70); ctx.lineTo(15, -70); ctx.lineTo(26, 60);
  ctx.closePath(); ctx.fill();
  ctx.translate(0, -86);
  ctx.rotate(t * 0.42);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillRect(-3, -86, 6, 86);
    ctx.fillRect(4, -84, 26, 56);
  }
  ctx.restore();
  // Lighthouse silhouette.
  ctx.save();
  ctx.translate(1072, 452);
  ctx.fillStyle = '#463a66';
  ctx.beginPath();
  ctx.moveTo(-20, 90); ctx.lineTo(-12, -88); ctx.lineTo(12, -88); ctx.lineTo(20, 90);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(-17, -112, 34, 26);
  ctx.beginPath();
  ctx.moveTo(-22, -110); ctx.lineTo(0, -140); ctx.lineTo(22, -110);
  ctx.closePath(); ctx.fill();
  const beamA = Math.sin(t * 0.55) * 0.5;
  ctx.rotate(beamA);
  const beam = ctx.createLinearGradient(0, -99, -330, -99);
  beam.addColorStop(0, 'rgba(255,236,170,0.65)');
  beam.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, -99); ctx.lineTo(-330, -140); ctx.lineTo(-330, -58);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  hill(548, 36, '#3e5a4e', 4.1);
  hill(624, 28, '#2e4a3a', 7.7);
  // Pine silhouettes on the near hill.
  ctx.fillStyle = '#223c2e';
  for (let i = 0; i < 16; i++) {
    const x = 30 + i * 82 + Math.sin(i * 7.3) * 18;
    const y = 648 + Math.sin(x * 0.004 + 7.7) * 28;
    const s = 0.8 + (i % 4) * 0.22;
    ctx.beginPath();
    ctx.moveTo(x, y - 74 * s);
    ctx.lineTo(x + 24 * s, y);
    ctx.lineTo(x - 24 * s, y);
    ctx.closePath(); ctx.fill();
  }
  // Fireflies.
  for (let i = 0; i < 26; i++) {
    const x = (i * 211.7 + Math.sin(t * 0.7 + i * 2.4) * 46) % VIEW_W;
    const y = 470 + ((i * 67.3) % 210) + Math.cos(t * 0.9 + i) * 16;
    ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(t * 2.2 + i * 1.7));
    ctx.fillStyle = '#fff0a8';
    ctx.beginPath(); ctx.arc(x, y, 2.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Title block.
  text('EMBERFALL VALE', VIEW_W / 2, 196, 86, '#fff3d6', 'center', true);
  ctx.strokeStyle = 'rgba(255,214,140,0.85)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2 - 300, 228);
  ctx.lineTo(VIEW_W / 2 - 42, 228);
  ctx.moveTo(VIEW_W / 2 + 42, 228);
  ctx.lineTo(VIEW_W / 2 + 300, 228);
  ctx.stroke();
  ctx.fillStyle = '#ffd66e';
  drawStar(ctx, VIEW_W / 2, 228, 17, t * 0.8);
  text('—  S T A R L I G H T   C O U R I E R  —', VIEW_W / 2, 276, 27, '#ffe9b8', 'center', true);
  text('Cross the vale on foot, by scooter and by sailboat,',
    VIEW_W / 2, 322, 20.5, '#fff6e0', 'center');
  text('carrying parcels between market, windmill, lighthouse and falls.',
    VIEW_W / 2, 352, 20.5, '#fff6e0', 'center');
  const pulse = 0.72 + 0.28 * Math.sin(t * 3.2);
  ctx.globalAlpha = pulse;
  panel(VIEW_W / 2 - 238, 392, 476, 58, 'rgba(58,42,26,0.9)');
  text(hadSave ? 'Click or press Enter to continue' : 'Click or press Enter to begin',
    VIEW_W / 2, 429, 23, '#ffe9b8', 'center', true);
  ctx.globalAlpha = 1;
  text('WASD / click — move · E — interact · M — map · H — help',
    VIEW_W / 2, 492, 17, '#f2e2c4', 'center');
}

// ---- Main loop ---------------------------------------------------------------------------
let lastTs = performance.now();
function frame(ts) {
  const dt = clamp((ts - lastTs) / 1000, 0, 0.05);
  lastTs = ts;
  update(dt);
  if (G.mode === 'title') {
    drawTitle();
  } else {
    drawWorld();
    drawHud();
    if (G.mapOpen) drawFullMap();
    if (G.helpOpen) drawHelp();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Handle for automated play-testing in a headless browser.
window.__vale = { G, startGame, questTarget, currentQuest, darknessAt };
