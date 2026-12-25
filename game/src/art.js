// Emberfall Vale — all artwork is drawn in code: ground, buildings, people,
// vehicles. A warm storybook palette with soft shadows and lantern light.

import { WORLD, BIOMES, RIVER, RIVER_HALF, LAKE, POOL, BRIDGE, ROADS, makeRng, clamp } from './world.js';

const TAU = Math.PI * 2;

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function blob(ctx, x, y, rx, ry, color, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ellipse(ctx, x, y, rx, ry);
  ctx.globalAlpha = 1;
}

// Soft cast shadow, offset away from the sun.
export function shadow(ctx, x, y, rx, ry, sun) {
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#1d2b1a';
  ellipse(ctx, x + sun.dx * rx * 0.55, y + ry * 0.35, rx, ry);
  ctx.globalAlpha = 1;
}

function strokePath(ctx, pts, width, color, dash) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash(dash || []);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
  ctx.setLineDash([]);
}

// ---- Static ground, painted once -------------------------------------------
export function paintGround() {
  const c = document.createElement('canvas');
  c.width = WORLD.w; c.height = WORLD.h;
  const g = c.getContext('2d');
  const rng = makeRng(777001);

  const base = g.createLinearGradient(0, 0, 0, WORLD.h);
  base.addColorStop(0, '#7fb85c');
  base.addColorStop(0.55, '#74ad54');
  base.addColorStop(1, '#6aa34e');
  g.fillStyle = base;
  g.fillRect(0, 0, WORLD.w, WORLD.h);

  // Biome washes with feathered edges.
  for (const b of BIOMES) {
    blob(g, b.x, b.y, b.rx * 1.12, b.ry * 1.12, b.edge, 0.45);
    blob(g, b.x, b.y, b.rx, b.ry, b.fill, 0.85);
    blob(g, b.x - b.rx * 0.25, b.y - b.ry * 0.25, b.rx * 0.55, b.ry * 0.55, b.edge, 0.35);
  }

  // Observatory hill contour rings.
  g.strokeStyle = 'rgba(255,255,240,0.20)';
  for (let i = 1; i <= 4; i++) {
    g.lineWidth = 7;
    g.beginPath();
    g.ellipse(2320, 780, 110 + i * 85, 82 + i * 64, 0, 0, TAU);
    g.stroke();
  }

  // Sunken Fields paddies: a grid of flooded plots.
  g.save();
  g.beginPath();
  g.ellipse(760, 2060, 620, 385, 0, 0, TAU);
  g.clip();
  for (let px = 150; px < 1400; px += 128) {
    for (let py = 1680; py < 2450; py += 104) {
      const wet = rng() < 0.55;
      g.fillStyle = wet ? 'rgba(120,205,200,0.55)' : 'rgba(140,200,110,0.5)';
      g.fillRect(px + 5, py + 5, 118, 94);
      g.fillStyle = 'rgba(255,255,255,0.20)';
      if (wet) g.fillRect(px + 14, py + 14, 60, 10);
      g.strokeStyle = 'rgba(70,110,70,0.65)';
      g.lineWidth = 5;
      g.strokeRect(px + 3, py + 3, 122, 98);
      // rice shoots
      g.strokeStyle = 'rgba(60,140,70,0.8)';
      g.lineWidth = 2.4;
      for (let s = 0; s < 9; s++) {
        const sx = px + 16 + rng() * 96, sy = py + 18 + rng() * 70;
        g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - 3, sy - 11);
        g.moveTo(sx, sy); g.lineTo(sx + 3, sy - 12); g.stroke();
      }
    }
  }
  g.restore();

  // Amber Dunes ripples.
  g.strokeStyle = 'rgba(190,140,70,0.45)';
  g.lineWidth = 4;
  for (let i = 0; i < 46; i++) {
    const x = 1300 + rng() * 1000, y = 1900 + rng() * 540;
    g.beginPath();
    g.arc(x, y, 34 + rng() * 60, Math.PI * 1.08, Math.PI * 1.72);
    g.stroke();
  }
  // Crystal Highlands cracks.
  g.strokeStyle = 'rgba(70,70,110,0.4)';
  g.lineWidth = 3;
  for (let i = 0; i < 40; i++) {
    let x = 2300 + rng() * 1050, y = 90 + rng() * 700;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (rng() - 0.5) * 90; y += (rng() - 0.5) * 60; g.lineTo(x, y); }
    g.stroke();
  }

  // Texture speckle everywhere: grass tufts, pebbles, petals.
  const speckleCols = ['rgba(255,255,230,0.16)', 'rgba(40,90,40,0.18)', 'rgba(255,220,150,0.14)'];
  for (let i = 0; i < 11000; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    g.fillStyle = speckleCols[i % 3];
    g.fillRect(x, y, 3 + rng() * 5, 2 + rng() * 3);
  }
  g.strokeStyle = 'rgba(50,110,50,0.5)';
  g.lineWidth = 2;
  for (let i = 0; i < 2600; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    g.beginPath();
    g.moveTo(x, y); g.lineTo(x - 3, y - 8);
    g.moveTo(x + 3, y); g.lineTo(x + 6, y - 9);
    g.stroke();
  }
  // Flower meadows.
  const flowerCols = ['#ff8fab', '#ffd66e', '#ffffff', '#c39bff', '#ff9d5c'];
  for (let i = 0; i < 70; i++) {
    const cx = 200 + rng() * 3000, cy = 150 + rng() * 2200;
    for (let k = 0; k < 16; k++) {
      g.fillStyle = flowerCols[Math.floor(rng() * flowerCols.length)];
      ellipse(g, cx + (rng() - 0.5) * 130, cy + (rng() - 0.5) * 90, 3.4, 3.4);
    }
  }

  // Market town: warm earth disc, cobbled plaza.
  blob(g, 920, 1260, 455, 415, '#cbb27a', 0.55);
  blob(g, 920, 1265, 265, 240, '#e3cf9e', 0.95);
  for (let ring = 0; ring < 6; ring++) {
    const r = 46 + ring * 38;
    const n = 10 + ring * 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + ring * 0.4;
      g.fillStyle = ring % 2 ? 'rgba(190,165,115,0.8)' : 'rgba(215,190,140,0.8)';
      ellipse(g, 920 + Math.cos(a) * r, 1265 + Math.sin(a) * r * 0.9, 15, 11);
    }
  }

  // Roads: bordered sandy tracks with a worn centre line.
  for (const road of ROADS) {
    strokePath(g, road, 80, 'rgba(160,125,80,0.85)');
    strokePath(g, road, 66, '#e2c78f');
    strokePath(g, road, 46, '#ecd49f');
    strokePath(g, road, 5, 'rgba(255,248,225,0.55)', [16, 22]);
  }

  // Shores then water.
  strokePath(g, RIVER, RIVER_HALF * 2 + 44, '#e8d29a');
  blob(g, LAKE.x, LAKE.y, LAKE.rx + 34, LAKE.ry + 30, '#e8d29a', 1);
  blob(g, POOL.x, POOL.y, POOL.rx + 26, POOL.ry + 22, '#cfd4e8', 1);

  const waterGrad = g.createLinearGradient(0, 0, 0, WORLD.h);
  waterGrad.addColorStop(0, '#4fb3c9');
  waterGrad.addColorStop(0.5, '#3a9bc4');
  waterGrad.addColorStop(1, '#2e86b8');
  strokePath(g, RIVER, RIVER_HALF * 2, waterGrad);
  strokePath(g, RIVER, RIVER_HALF * 1.25, 'rgba(140,220,235,0.35)');
  const lakeGrad = g.createRadialGradient(LAKE.x - 160, LAKE.y - 130, 80, LAKE.x, LAKE.y, LAKE.rx);
  lakeGrad.addColorStop(0, '#63c2d4');
  lakeGrad.addColorStop(1, '#2e86b8');
  g.fillStyle = lakeGrad;
  ellipse(g, LAKE.x, LAKE.y, LAKE.rx, LAKE.ry);
  const poolGrad = g.createRadialGradient(POOL.x, POOL.y - 40, 30, POOL.x, POOL.y, POOL.rx);
  poolGrad.addColorStop(0, '#a8ecf2');
  poolGrad.addColorStop(1, '#4fb3c9');
  g.fillStyle = poolGrad;
  ellipse(g, POOL.x, POOL.y, POOL.rx, POOL.ry);

  // Lily pads and stepping stones.
  for (let i = 0; i < 26; i++) {
    const a = rng() * TAU, d = 0.35 + rng() * 0.55;
    const x = LAKE.x + Math.cos(a) * LAKE.rx * d, y = LAKE.y + Math.sin(a) * LAKE.ry * d;
    g.fillStyle = '#4d9a5c';
    ellipse(g, x, y, 15 + rng() * 12, 11 + rng() * 8);
    if (rng() < 0.4) { g.fillStyle = '#ff8fab'; ellipse(g, x + 6, y - 4, 5, 5); }
  }
  for (let i = 0; i < 9; i++) {
    g.fillStyle = 'rgba(150,155,175,0.9)';
    ellipse(g, 1870 + (rng() - 0.5) * 90, 640 + i * 46, 20, 13);
  }

  // Falls cliff face behind the pool.
  g.fillStyle = '#8d8fb8';
  g.beginPath();
  g.roundRect(POOL.x - 300, 150, 600, 300, 60);
  g.fill();
  g.fillStyle = '#7a7ca6';
  g.beginPath();
  g.roundRect(POOL.x - 300, 330, 600, 120, 50);
  g.fill();
  g.strokeStyle = 'rgba(60,60,100,0.45)';
  g.lineWidth = 5;
  for (let i = 0; i < 7; i++) {
    g.beginPath();
    g.moveTo(POOL.x - 290, 195 + i * 36);
    g.bezierCurveTo(POOL.x - 120, 180 + i * 36, POOL.x + 120, 215 + i * 36, POOL.x + 290, 195 + i * 36);
    g.stroke();
  }
  // Moss on the cliff.
  for (let i = 0; i < 30; i++) {
    blob(g, POOL.x - 280 + rng() * 560, 165 + rng() * 260, 16 + rng() * 26, 10 + rng() * 14, '#5d9a6a', 0.5);
  }

  // Lantern Bridge deck: planks, rails, stone piers.
  g.fillStyle = '#9a8a7a';
  g.fillRect(BRIDGE.x0 + 30, BRIDGE.y0 - 26, 44, BRIDGE.y1 - BRIDGE.y0 + 52);
  g.fillRect(BRIDGE.x1 - 74, BRIDGE.y0 - 26, 44, BRIDGE.y1 - BRIDGE.y0 + 52);
  g.fillStyle = '#b07a4a';
  g.fillRect(BRIDGE.x0, BRIDGE.y0, BRIDGE.x1 - BRIDGE.x0, BRIDGE.y1 - BRIDGE.y0);
  for (let x = BRIDGE.x0 + 8; x < BRIDGE.x1; x += 30) {
    g.fillStyle = (x / 30) % 2 ? 'rgba(140,90,50,0.55)' : 'rgba(200,145,90,0.55)';
    g.fillRect(x, BRIDGE.y0 + 4, 24, BRIDGE.y1 - BRIDGE.y0 - 8);
  }
  g.fillStyle = '#7a4f2a';
  g.fillRect(BRIDGE.x0, BRIDGE.y0, BRIDGE.x1 - BRIDGE.x0, 13);
  g.fillRect(BRIDGE.x0, BRIDGE.y1 - 13, BRIDGE.x1 - BRIDGE.x0, 13);
  for (let x = BRIDGE.x0 + 16; x < BRIDGE.x1; x += 62) {
    g.fillRect(x, BRIDGE.y0 - 8, 11, 26);
    g.fillRect(x, BRIDGE.y1 - 18, 11, 26);
  }

  // Harbor dock planks reaching into the lake.
  g.fillStyle = '#a5713f';
  g.fillRect(2330, 1935, 250, 46);
  g.fillRect(2400, 1981, 46, 130);
  for (let x = 2340; x < 2570; x += 34) {
    g.fillStyle = 'rgba(120,75,40,0.6)';
    g.fillRect(x, 1939, 4, 38);
  }
  g.fillStyle = '#7a4f2a';
  for (const [x, y] of [[2350, 1945], [2520, 1945], [2410, 2080], [2435, 2080]]) {
    ellipse(g, x, y, 9, 9);
  }

  // World edge: a soft dark rim of far hills.
  const rim = g.createRadialGradient(1700, 1250, 1250, 1700, 1250, 2150);
  rim.addColorStop(0, 'rgba(30,50,40,0)');
  rim.addColorStop(1, 'rgba(30,50,40,0.5)');
  g.fillStyle = rim;
  g.fillRect(0, 0, WORLD.w, WORLD.h);

  return c;
}

// Animated sparkle strokes on the water, clipped to river + lake + pool.
export function drawWaterFx(ctx, t, view) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, TAU);
  ctx.ellipse(POOL.x, POOL.y, POOL.rx, POOL.ry, 0, 0, TAU);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const seed = i * 137.5;
    const x = view.x + ((seed * 7 + t * 26) % (view.w + 160)) - 80;
    const y = view.y + ((seed * 13) % view.h);
    const w = 18 + (i % 5) * 9;
    ctx.globalAlpha = 0.16 + 0.22 * (0.5 + 0.5 * Math.sin(t * 2 + i * 1.7));
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w / 2, y - 5, x + w, y);
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  // River glints follow the current.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3.4;
  for (let i = 0; i < 22; i++) {
    const p = ((i / 22) + t * 0.012) % 1;
    const seg = p * (RIVER.length - 1);
    const idx = Math.floor(seg), f = seg - idx;
    const [ax, ay] = RIVER[idx], [bx, by] = RIVER[Math.min(idx + 1, RIVER.length - 1)];
    const x = ax + (bx - ax) * f + Math.sin(i * 9.3) * 34;
    const y = ay + (by - ay) * f;
    if (x < view.x - 60 || x > view.x + view.w + 60 || y < view.y - 60 || y > view.y + view.h + 60) continue;
    ctx.globalAlpha = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(t * 3 + i * 2.1));
    ctx.beginPath();
    ctx.moveTo(x - 16, y);
    ctx.quadraticCurveTo(x, y - 6, x + 16, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// ---- Props -------------------------------------------------------------------
function roofPrism(ctx, x, y, w, h, color, dark) {
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 14, y);
  ctx.lineTo(x, y - h);
  ctx.lineTo(x + w / 2 + 14, y);
  ctx.lineTo(x + w / 2 - 6, y + 16);
  ctx.lineTo(x - w / 2 + 6, y + 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 14, y);
  ctx.lineTo(x, y - h);
  ctx.lineTo(x + 6, y + 14);
  ctx.lineTo(x - w / 2 + 6, y + 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 3;
  for (let i = 1; i < 4; i++) {
    const yy = y - (h * i) / 4;
    ctx.beginPath();
    ctx.moveTo(x - (w / 2) * (1 - i / 4.6), yy + i * 3);
    ctx.lineTo(x + (w / 2) * (1 - i / 4.6), yy + i * 3);
    ctx.stroke();
  }
}

function windowGlow(ctx, x, y, w, h, dark) {
  ctx.fillStyle = '#5a3d24';
  ctx.fillRect(x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6);
  ctx.fillStyle = dark > 0.25 ? '#ffd66e' : '#bfe3ee';
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.strokeStyle = '#5a3d24';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x, y - h / 2); ctx.lineTo(x, y + h / 2);
  ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y);
  ctx.stroke();
}

const PINE_GREENS = ['#2e6b3e', '#35784a', '#2a5f38'];
const LEAF_GREENS = ['#4d9448', '#5da854', '#43853f', '#6cb45c'];

export function drawProp(ctx, p, t, sun, dark) {
  const { x, y, s } = p;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  switch (p.kind) {
    case 'pine': {
      shadow(ctx, 0, 6, 34, 12, sun);
      ctx.fillStyle = '#6a4a2e';
      ctx.fillRect(-6, -26, 12, 34);
      const col = PINE_GREENS[p.v % 3];
      for (let i = 0; i < 3; i++) {
        const w = 76 - i * 19, top = -118 + i * 34;
        ctx.fillStyle = i === 2 ? '#3f8a52' : col;
        ctx.beginPath();
        ctx.moveTo(0, top);
        ctx.lineTo(w / 2, top + 62);
        ctx.quadraticCurveTo(0, top + 48, -w / 2, top + 62);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,220,0.25)';
      ctx.beginPath();
      ctx.moveTo(0, -118); ctx.lineTo(16, -84); ctx.lineTo(2, -80);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'tree': {
      shadow(ctx, 0, 8, 42, 14, sun);
      ctx.fillStyle = '#7a5230';
      ctx.beginPath();
      ctx.moveTo(-8, 8); ctx.lineTo(-4, -44); ctx.lineTo(5, -44); ctx.lineTo(9, 8);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7a5230';
      ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -38); ctx.lineTo(-26, -62);
      ctx.moveTo(0, -40); ctx.lineTo(28, -66);
      ctx.stroke();
      const sway = Math.sin(t * 1.1 + x * 0.01) * 2.4;
      const blobs = [[0, -88, 46], [-36, -64, 34], [36, -66, 36], [-14, -108, 32], [20, -104, 30]];
      blobs.forEach(([bx, by, r], i) => {
        ctx.fillStyle = LEAF_GREENS[(p.v + i) % 4];
        ellipse(ctx, bx + sway, by, r, r * 0.88);
      });
      ctx.fillStyle = 'rgba(255,255,215,0.17)';
      ellipse(ctx, -18 + sway, -106, 19, 12);
      if (p.v === 1) {
        ctx.fillStyle = '#e4572e';
        for (let i = 0; i < 7; i++) {
          ellipse(ctx, Math.sin(i * 2.4 + x) * 38 + sway, -84 + Math.cos(i * 3.1) * 26, 4.6, 4.6);
        }
      }
      break;
    }
    case 'bush': {
      ctx.fillStyle = LEAF_GREENS[p.v % 4];
      ellipse(ctx, 0, -10, 26, 17);
      ellipse(ctx, -18, -4, 17, 12);
      ellipse(ctx, 18, -5, 18, 13);
      ctx.fillStyle = '#ff8fab';
      for (let i = 0; i < 5; i++) ellipse(ctx, Math.sin(i * 2.7 + x) * 20, -14 + Math.cos(i * 1.9) * 8, 3.6, 3.6);
      break;
    }
    case 'rock': {
      shadow(ctx, 0, 6, 30, 10, sun);
      ctx.fillStyle = '#8d93a8';
      ctx.beginPath();
      ctx.moveTo(-30, 6); ctx.lineTo(-18, -26); ctx.lineTo(6, -38);
      ctx.lineTo(30, -14); ctx.lineTo(32, 6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a8aec2';
      ctx.beginPath();
      ctx.moveTo(-18, -26); ctx.lineTo(6, -38); ctx.lineTo(10, -8); ctx.lineTo(-8, -4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(93,154,106,0.7)';
      ellipse(ctx, -12, -22, 13, 7);
      break;
    }
    case 'crystal': {
      shadow(ctx, 0, 6, 26, 9, sun);
      const glow = ctx.createRadialGradient(0, -26, 4, 0, -26, 58);
      glow.addColorStop(0, 'rgba(140,240,255,0.5)');
      glow.addColorStop(1, 'rgba(140,240,255,0)');
      ctx.fillStyle = glow;
      ellipse(ctx, 0, -26, 58, 58);
      const shards = [[0, -64, 17], [-22, -42, 12], [22, -48, 13], [8, -30, 9]];
      for (const [sx, top, w] of shards) {
        ctx.fillStyle = '#7ad8f0';
        ctx.beginPath();
        ctx.moveTo(sx, top); ctx.lineTo(sx + w, -2); ctx.lineTo(sx - w, -2);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#c8f4ff';
        ctx.beginPath();
        ctx.moveTo(sx, top); ctx.lineTo(sx + w * 0.4, -2); ctx.lineTo(sx - w * 0.2, -2);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'cactus': {
      shadow(ctx, 0, 6, 24, 9, sun);
      ctx.fillStyle = '#3f8a5c';
      ctx.beginPath(); ctx.roundRect(-11, -72, 22, 78, 11); ctx.fill();
      ctx.beginPath(); ctx.roundRect(-32, -52, 13, 34, 7); ctx.fill();
      ctx.fillRect(-32, -26, 24, 11);
      ctx.beginPath(); ctx.roundRect(19, -62, 13, 40, 7); ctx.fill();
      ctx.fillRect(8, -32, 24, 11);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-4, -66); ctx.lineTo(-4, -4); ctx.stroke();
      ctx.fillStyle = '#ff8fab';
      ellipse(ctx, 0, -76, 7, 6);
      break;
    }
    case 'reed': {
      ctx.strokeStyle = '#4d8a5c';
      ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        const sway = Math.sin(t * 1.6 + x * 0.05 + i) * 4;
        ctx.beginPath();
        ctx.moveTo(i * 7, 4);
        ctx.quadraticCurveTo(i * 7 + sway * 0.4, -22, i * 9 + sway, -42 - Math.abs(i) * -4);
        ctx.stroke();
      }
      ctx.fillStyle = '#8a5a3a';
      ellipse(ctx, Math.sin(t * 1.6 + x * 0.05) * 4, -40, 4.5, 10);
      break;
    }
    case 'crate': {
      shadow(ctx, 0, 8, 26, 9, sun);
      ctx.fillStyle = '#b07a4a';
      ctx.fillRect(-24, -42, 48, 48);
      ctx.strokeStyle = '#7a4f2a'; ctx.lineWidth = 4;
      ctx.strokeRect(-24, -42, 48, 48);
      ctx.beginPath();
      ctx.moveTo(-24, -42); ctx.lineTo(24, 6);
      ctx.moveTo(24, -42); ctx.lineTo(-24, 6);
      ctx.stroke();
      break;
    }
    case 'barrel': {
      shadow(ctx, 0, 8, 22, 8, sun);
      ctx.fillStyle = '#9a6a3e';
      ctx.beginPath(); ctx.roundRect(-19, -48, 38, 54, 12); ctx.fill();
      ctx.fillStyle = '#6a4a2e';
      ctx.fillRect(-19, -38, 38, 6);
      ctx.fillRect(-19, -14, 38, 6);
      ctx.fillStyle = '#c49a68';
      ellipse(ctx, 0, -48, 19, 7);
      break;
    }
    case 'fence': {
      ctx.fillStyle = '#8a6238';
      ctx.fillRect(-30, -26, 60, 6);
      ctx.fillRect(-30, -12, 60, 6);
      for (const fx of [-26, 0, 26]) ctx.fillRect(fx - 4, -34, 8, 38);
      break;
    }
    case 'sign': {
      shadow(ctx, 0, 5, 14, 6, sun);
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(-4, -58, 8, 62);
      ctx.fillStyle = '#a5713f';
      ctx.beginPath();
      ctx.moveTo(-6, -58); ctx.lineTo(38, -58); ctx.lineTo(48, -48); ctx.lineTo(38, -38); ctx.lineTo(-6, -38);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(6, -34); ctx.lineTo(-34, -34); ctx.lineTo(-44, -25); ctx.lineTo(-34, -16); ctx.lineTo(6, -16);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe9b8';
      ellipse(ctx, 22, -48, 5, 5);
      ellipse(ctx, -20, -25, 5, 5);
      break;
    }
    case 'hay': {
      shadow(ctx, 0, 8, 34, 11, sun);
      ctx.fillStyle = '#e8c45c';
      ctx.beginPath(); ctx.arc(0, 4, 34, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#c49a30'; ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.arc(0, 4, 26 - i * 6, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      }
      break;
    }
    case 'mushroom': {
      ctx.fillStyle = '#f6ead2';
      ctx.fillRect(-5, -14, 10, 16);
      ctx.fillStyle = '#c94f4f';
      ctx.beginPath(); ctx.arc(0, -12, 17, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ellipse(ctx, -7, -20, 3.4, 3.4); ellipse(ctx, 6, -24, 2.8, 2.8); ellipse(ctx, 1, -15, 2.4, 2.4);
      break;
    }
    case 'lamp': {
      shadow(ctx, 0, 4, 12, 5, sun);
      ctx.fillStyle = '#3a3f52';
      ctx.fillRect(-3.4, -74, 6.8, 78);
      ctx.beginPath(); ctx.arc(0, -74, 13, Math.PI, 0); ctx.closePath(); ctx.fill();
      const lit = dark > 0.12;
      ctx.fillStyle = lit ? '#ffd66e' : '#cfd8e2';
      ctx.beginPath(); ctx.roundRect(-10, -74, 20, 26, 5); ctx.fill();
      ctx.strokeStyle = '#3a3f52'; ctx.lineWidth = 3;
      ctx.strokeRect(-10, -74, 20, 26);
      if (lit) {
        const glow = ctx.createRadialGradient(0, -61, 4, 0, -61, 74);
        glow.addColorStop(0, `rgba(255,205,110,${0.5 * dark + 0.18})`);
        glow.addColorStop(1, 'rgba(255,205,110,0)');
        ctx.fillStyle = glow;
        ellipse(ctx, 0, -61, 74, 74);
      }
      break;
    }
    case 'stall': {
      shadow(ctx, 0, 10, 58, 15, sun);
      ctx.fillStyle = '#8a6238';
      ctx.fillRect(-52, -34, 104, 40);
      ctx.fillStyle = '#a5713f';
      ctx.fillRect(-56, -42, 112, 12);
      const goods = ['#e4572e', '#ffd66e', '#7ac74f', '#ff8fab', '#c39bff'];
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = goods[(i + p.v) % goods.length];
        ellipse(ctx, -42 + i * 10.5, -46 - (i % 2) * 5, 6.4, 6.4);
      }
      ctx.fillStyle = '#6a4a2e';
      ctx.fillRect(-54, -96, 7, 58);
      ctx.fillRect(47, -96, 7, 58);
      // Striped scalloped awning.
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = i % 2 ? '#fff6e0' : p.roof;
        const ax = -63 + i * 18;
        ctx.beginPath();
        ctx.moveTo(ax, -92);
        ctx.lineTo(ax + 9, -116);
        ctx.lineTo(ax + 18, -92);
        ctx.arc(ax + 9, -92, 9, 0, Math.PI);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'house': case 'farmhouse': {
      const big = p.kind === 'farmhouse';
      const w = big ? 168 : 138, wallH = big ? 92 : 80;
      shadow(ctx, 6, 12, w * 0.58, 20, sun);
      ctx.fillStyle = big ? '#f2e2c4' : p.wall;
      ctx.beginPath(); ctx.roundRect(-w / 2, -wallH, w, wallH + 8, 7); ctx.fill();
      ctx.fillStyle = 'rgba(120,85,50,0.25)';
      ctx.fillRect(-w / 2, -14, w, 22);
      // Timber beams.
      ctx.strokeStyle = 'rgba(122,82,48,0.65)';
      ctx.lineWidth = 5;
      ctx.strokeRect(-w / 2 + 3, -wallH + 3, w - 6, wallH + 2);
      ctx.beginPath();
      ctx.moveTo(-w / 6, -wallH); ctx.lineTo(-w / 6, 6);
      ctx.moveTo(w / 6, -wallH); ctx.lineTo(w / 6, 6);
      ctx.stroke();
      roofPrism(ctx, 0, -wallH + 6, w + 16, big ? 74 : 66,
        big ? '#c98a3a' : p.roof, big ? '#a86f28' : shade(p.roof));
      // Chimney with drifting smoke puffs.
      ctx.fillStyle = '#9a8a7a';
      ctx.fillRect(w / 4 - 11, -wallH - 52, 22, 44);
      for (let i = 0; i < 3; i++) {
        const ph = (t * 0.22 + i / 3 + x * 0.001) % 1;
        ctx.globalAlpha = 0.34 * (1 - ph);
        ctx.fillStyle = '#ffffff';
        ellipse(ctx, w / 4 + ph * 26, -wallH - 58 - ph * 52, 9 + ph * 15, 7 + ph * 11);
      }
      ctx.globalAlpha = 1;
      // Door + windows + flower boxes.
      ctx.fillStyle = '#6a4a2e';
      ctx.beginPath(); ctx.roundRect(-17, -58, 34, 64, 15); ctx.fill();
      ctx.fillStyle = '#ffd66e';
      ellipse(ctx, 9, -28, 3.6, 3.6);
      windowGlow(ctx, -w / 3, -48, 30, 34, dark);
      windowGlow(ctx, w / 3, -48, 30, 34, dark);
      ctx.fillStyle = '#b8546e';
      ctx.fillRect(-w / 3 - 17, -26, 34, 9);
      ctx.fillRect(w / 3 - 17, -26, 34, 9);
      if (p.label) {
        ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        const tw = ctx.measureText(p.label).width + 22;
        ctx.fillStyle = 'rgba(58,42,26,0.88)';
        ctx.beginPath(); ctx.roundRect(-tw / 2, -wallH - 8, tw, 26, 8); ctx.fill();
        ctx.fillStyle = '#ffe9b8';
        ctx.fillText(p.label, 0, -wallH + 11);
      }
      break;
    }
    case 'clocktower': {
      shadow(ctx, 10, 14, 66, 20, sun);
      ctx.fillStyle = '#e8dcc0';
      ctx.beginPath();
      ctx.moveTo(-46, 10); ctx.lineTo(-36, -238); ctx.lineTo(36, -238); ctx.lineTo(46, 10);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d8c8a4';
      ctx.beginPath();
      ctx.moveTo(8, 10); ctx.lineTo(12, -238); ctx.lineTo(36, -238); ctx.lineTo(46, 10);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(140,115,80,0.5)';
      ctx.lineWidth = 3.4;
      for (let i = 1; i < 6; i++) {
        const yy = -i * 40, ww = 46 - i * 1.7;
        ctx.beginPath(); ctx.moveTo(-ww, yy); ctx.lineTo(ww, yy); ctx.stroke();
      }
      windowGlow(ctx, 0, -88, 26, 40, dark);
      // Clock face with live hands (sun.t carries the hour).
      ctx.fillStyle = '#8a5a3a';
      ellipse(ctx, 0, -196, 41, 41);
      ctx.fillStyle = '#fff6e0';
      ellipse(ctx, 0, -196, 35, 35);
      ctx.fillStyle = '#3a3f52';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        ellipse(ctx, Math.sin(a) * 29, -196 - Math.cos(a) * 29, 2.6, 2.6);
      }
      const hourA = ((sun.hour % 12) / 12) * TAU;
      const minA = ((sun.hour % 1) * TAU);
      ctx.strokeStyle = '#3a3f52'; ctx.lineCap = 'round';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, -196);
      ctx.lineTo(Math.sin(hourA) * 19, -196 - Math.cos(hourA) * 19); ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -196);
      ctx.lineTo(Math.sin(minA) * 28, -196 - Math.cos(minA) * 28); ctx.stroke();
      ctx.fillStyle = '#c94f4f';
      ellipse(ctx, 0, -196, 5, 5);
      // Belfry + spire + banner.
      ctx.fillStyle = '#6a4a2e';
      ctx.beginPath(); ctx.roundRect(-30, -292, 60, 56, 9); ctx.fill();
      ctx.fillStyle = '#ffd66e';
      ctx.beginPath();
      ctx.moveTo(-15, -244); ctx.quadraticCurveTo(-16, -278, 0, -282);
      ctx.quadraticCurveTo(16, -278, 15, -244); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c94f4f';
      ctx.beginPath();
      ctx.moveTo(-44, -290); ctx.lineTo(0, -368); ctx.lineTo(44, -290);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a83e3e';
      ctx.beginPath();
      ctx.moveTo(0, -368); ctx.lineTo(44, -290); ctx.lineTo(4, -290);
      ctx.closePath(); ctx.fill();
      const wave = Math.sin(t * 3.2) * 5;
      ctx.fillStyle = '#f2a03d';
      ctx.beginPath();
      ctx.moveTo(0, -368);
      ctx.quadraticCurveTo(24, -362 + wave, 44, -352 + wave);
      ctx.quadraticCurveTo(22, -348 + wave, 0, -350);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6a4a2e';
      ctx.beginPath(); ctx.roundRect(-19, -56, 38, 66, 17); ctx.fill();
      break;
    }
    case 'fountain': {
      shadow(ctx, 0, 16, 74, 20, sun);
      ctx.fillStyle = '#b8c4d4';
      ellipse(ctx, 0, 4, 76, 42);
      ctx.fillStyle = '#8fa4bc';
      ellipse(ctx, 0, -2, 76, 42);
      const wg = ctx.createRadialGradient(-18, -14, 8, 0, -2, 70);
      wg.addColorStop(0, '#a8ecf2'); wg.addColorStop(1, '#3a9bc4');
      ctx.fillStyle = wg;
      ellipse(ctx, 0, -4, 64, 34);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const rr = ((t * 22 + i * 20) % 58) + 8;
        ctx.globalAlpha = 0.55 * (1 - rr / 66);
        ctx.beginPath(); ctx.ellipse(0, -4, rr, rr * 0.52, 0, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#a8b8cc';
      ctx.fillRect(-10, -58, 20, 56);
      ellipse(ctx, 0, -58, 30, 15);
      ctx.fillStyle = '#c8d6e6';
      ellipse(ctx, 0, -62, 30, 15);
      ctx.fillStyle = '#ffd66e';
      ellipse(ctx, 0, -84, 9, 12);
      // Spray arcs.
      ctx.strokeStyle = 'rgba(210,245,255,0.85)';
      ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + t * 0.35;
        const ex = Math.cos(a) * 52, ey = -4 + Math.sin(a) * 26;
        ctx.beginPath();
        ctx.moveTo(0, -80);
        ctx.quadraticCurveTo(ex * 0.55, -104, ex, ey);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ellipse(ctx, ex, ey, 3.2, 3.2);
      }
      break;
    }
    case 'windmill': {
      shadow(ctx, 12, 14, 70, 20, sun);
      ctx.fillStyle = '#f6ead2';
      ctx.beginPath();
      ctx.moveTo(-52, 10); ctx.lineTo(-34, -168); ctx.lineTo(34, -168); ctx.lineTo(52, 10);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8d8b8';
      ctx.beginPath();
      ctx.moveTo(10, 10); ctx.lineTo(14, -168); ctx.lineTo(34, -168); ctx.lineTo(52, 10);
      ctx.closePath(); ctx.fill();
      roofPrism(ctx, 0, -164, 92, 62, '#b8546e', '#96455a');
      windowGlow(ctx, 0, -112, 26, 32, dark);
      ctx.fillStyle = '#6a4a2e';
      ctx.beginPath(); ctx.roundRect(-18, -62, 36, 72, 16); ctx.fill();
      // Flour sacks by the door.
      ctx.fillStyle = '#e8dcc0';
      ellipse(ctx, -46, -6, 17, 21);
      ellipse(ctx, 48, -4, 15, 19);
      ctx.strokeStyle = '#b89a6a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-58, -18); ctx.lineTo(-34, -18); ctx.stroke();
      // Four great sails, always turning in the breeze.
      ctx.save();
      ctx.translate(0, -196);
      ctx.rotate(t * 0.42);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(TAU / 4);
        ctx.fillStyle = '#8a6238';
        ctx.fillRect(-4, -148, 8, 148);
        ctx.fillStyle = 'rgba(255,248,230,0.94)';
        ctx.beginPath();
        ctx.moveTo(6, -146); ctx.lineTo(52, -128); ctx.lineTo(50, -34); ctx.lineTo(6, -44);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(160,130,90,0.6)'; ctx.lineWidth = 2.6;
        for (let k = 1; k < 4; k++) {
          ctx.beginPath();
          ctx.moveTo(6, -146 + k * 26); ctx.lineTo(51, -128 + k * 24);
          ctx.stroke();
        }
      }
      ctx.restore();
      ctx.fillStyle = '#6a4a2e';
      ellipse(ctx, 0, -196, 13, 13);
      ctx.fillStyle = '#ffd66e';
      ellipse(ctx, 0, -196, 6, 6);
      break;
    }
    case 'observatory': {
      shadow(ctx, 10, 16, 84, 22, sun);
      ctx.fillStyle = '#d8dce8';
      ctx.beginPath(); ctx.roundRect(-72, -96, 144, 106, 12); ctx.fill();
      ctx.fillStyle = '#c2c8dc';
      ctx.fillRect(28, -96, 44, 106);
      ctx.strokeStyle = 'rgba(110,120,160,0.55)';
      ctx.lineWidth = 3.4;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(-72, -96 + i * 27); ctx.lineTo(72, -96 + i * 27); ctx.stroke();
      }
      // Dome with an open slit and a brass telescope.
      const dome = ctx.createLinearGradient(-80, -190, 80, -90);
      dome.addColorStop(0, '#7a86c4'); dome.addColorStop(1, '#4b5796');
      ctx.fillStyle = dome;
      ctx.beginPath(); ctx.arc(0, -96, 82, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.ellipse(0, -96, Math.abs(i) * 30 + 6, 82, 0, Math.PI, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = '#232a4a';
      ctx.beginPath();
      ctx.moveTo(6, -178); ctx.lineTo(38, -168); ctx.lineTo(34, -96); ctx.lineTo(8, -96);
      ctx.closePath(); ctx.fill();
      ctx.save();
      ctx.translate(24, -140);
      ctx.rotate(-0.62);
      ctx.fillStyle = '#c49a3a';
      ctx.beginPath(); ctx.roundRect(-9, -92, 18, 104, 7); ctx.fill();
      ctx.fillStyle = '#8a6a24';
      ctx.fillRect(-12, -96, 24, 16);
      ctx.fillStyle = '#a8ecf2';
      ellipse(ctx, 0, -94, 9, 5);
      ctx.restore();
      ctx.fillStyle = '#ffd66e';
      drawStar(ctx, -46, -150, 11, t * 0.6);
      windowGlow(ctx, -40, -48, 28, 36, dark);
      ctx.fillStyle = '#4b3a7a';
      ctx.beginPath(); ctx.roundRect(16, -62, 36, 72, 16); ctx.fill();
      break;
    }
    case 'lighthouse': {
      shadow(ctx, 12, 16, 62, 18, sun);
      // Rocky islet base.
      ctx.fillStyle = '#8d93a8';
      ellipse(ctx, 0, 8, 74, 26);
      ctx.fillStyle = '#a8aec2';
      ellipse(ctx, -26, 0, 34, 16);
      ellipse(ctx, 34, 2, 30, 14);
      // Striped tower.
      for (let i = 0; i < 5; i++) {
        const yBot = 6 - i * 46, yTop = yBot - 46;
        const wBot = 44 - i * 3.4, wTop = 44 - (i + 1) * 3.4;
        ctx.fillStyle = i % 2 ? '#fff6e8' : '#d84f4f';
        ctx.beginPath();
        ctx.moveTo(-wBot, yBot); ctx.lineTo(-wTop, yTop);
        ctx.lineTo(wTop, yTop); ctx.lineTo(wBot, yBot);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.13)';
        ctx.beginPath();
        ctx.moveTo(wTop * 0.35, yTop); ctx.lineTo(wTop, yTop);
        ctx.lineTo(wBot, yBot); ctx.lineTo(wBot * 0.35, yBot);
        ctx.closePath(); ctx.fill();
      }
      windowGlow(ctx, 0, -128, 20, 28, dark);
      ctx.fillStyle = '#5a3d24';
      ctx.beginPath(); ctx.roundRect(-15, -52, 30, 58, 14); ctx.fill();
      // Gallery, lamp room, cap.
      ctx.fillStyle = '#3a3f52';
      ellipse(ctx, 0, -228, 40, 13);
      ctx.fillRect(-40, -244, 80, 8);
      for (let i = -3; i <= 3; i++) ctx.fillRect(i * 12 - 2, -244, 4, 18);
      const lampLit = dark > 0.08;
      ctx.fillStyle = lampLit ? '#ffe9a8' : '#cfe8f2';
      ctx.beginPath(); ctx.roundRect(-24, -282, 48, 40, 6); ctx.fill();
      ctx.strokeStyle = '#3a3f52'; ctx.lineWidth = 4;
      ctx.strokeRect(-24, -282, 48, 40);
      ctx.beginPath(); ctx.moveTo(0, -282); ctx.lineTo(0, -242); ctx.stroke();
      ctx.fillStyle = '#d84f4f';
      ctx.beginPath();
      ctx.moveTo(-36, -280); ctx.lineTo(0, -326); ctx.lineTo(36, -280);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd66e';
      ellipse(ctx, 0, -330, 6, 6);
      // Rotating beam after dusk.
      if (dark > 0.15) {
        const a = t * 0.55;
        ctx.save();
        ctx.translate(0, -262);
        ctx.rotate(a);
        const beam = ctx.createLinearGradient(0, 0, 430, 0);
        beam.addColorStop(0, `rgba(255,236,170,${0.5 * dark})`);
        beam.addColorStop(1, 'rgba(255,236,170,0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(430, -58); ctx.lineTo(430, 58);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'crane': {
      shadow(ctx, 8, 12, 66, 16, sun);
      ctx.strokeStyle = '#7a5230';
      ctx.lineCap = 'round';
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(-52, 8); ctx.lineTo(0, -196);
      ctx.moveTo(52, 8); ctx.lineTo(0, -196);
      ctx.stroke();
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(-34, -84); ctx.lineTo(34, -84);
      ctx.moveTo(-20, -142); ctx.lineTo(20, -142);
      ctx.stroke();
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(0, -196); ctx.lineTo(118, -238);
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#5a3d24';
      ctx.beginPath();
      ctx.moveTo(-52, 4); ctx.lineTo(118, -238);
      ctx.stroke();
      // Hanging crate, swaying over the dock.
      const sway = Math.sin(t * 0.9) * 9;
      ctx.strokeStyle = '#3a3f52';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(118, -238); ctx.lineTo(118 + sway, -128);
      ctx.stroke();
      ctx.save();
      ctx.translate(118 + sway, -128);
      ctx.rotate(Math.sin(t * 0.9) * 0.06);
      ctx.fillStyle = '#b07a4a';
      ctx.fillRect(-30, 0, 60, 56);
      ctx.strokeStyle = '#7a4f2a'; ctx.lineWidth = 4.4;
      ctx.strokeRect(-30, 0, 60, 56);
      ctx.beginPath();
      ctx.moveTo(-30, 0); ctx.lineTo(30, 56);
      ctx.moveTo(30, 0); ctx.lineTo(-30, 56);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#6a4a2e';
      ellipse(ctx, 0, -196, 12, 12);
      // Winch wheel.
      ctx.strokeStyle = '#8a5a3a';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(-40, -34, 24, 0, TAU); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = t * 0.4 + (i * TAU) / 4;
        ctx.beginPath();
        ctx.moveTo(-40, -34);
        ctx.lineTo(-40 + Math.cos(a) * 24, -34 + Math.sin(a) * 24);
        ctx.stroke();
      }
      break;
    }
    case 'arch': {
      shadow(ctx, 8, 12, 82, 18, sun);
      const stone = '#cdbb96', stoneDark = '#b3a07c';
      // Two weathered columns, one broken.
      for (const [cx, hgt] of [[-58, 168], [58, 118]]) {
        ctx.fillStyle = stone;
        ctx.beginPath(); ctx.roundRect(cx - 21, -hgt, 42, hgt + 8, 7); ctx.fill();
        ctx.fillStyle = stoneDark;
        ctx.fillRect(cx + 6, -hgt, 15, hgt + 8);
        ctx.strokeStyle = 'rgba(120,100,70,0.55)';
        ctx.lineWidth = 3.4;
        for (let i = 1; i < 5; i++) {
          ctx.beginPath();
          ctx.moveTo(cx - 21, -hgt + i * (hgt / 5));
          ctx.lineTo(cx + 21, -hgt + i * (hgt / 5));
          ctx.stroke();
        }
        ctx.fillStyle = stoneDark;
        ctx.fillRect(cx - 27, -16, 54, 24);
      }
      // Fallen lintel leaning across, carved sun disc.
      ctx.save();
      ctx.translate(0, -168);
      ctx.rotate(0.16);
      ctx.fillStyle = stone;
      ctx.beginPath(); ctx.roundRect(-92, -30, 184, 42, 9); ctx.fill();
      ctx.fillStyle = stoneDark;
      ctx.fillRect(-92, 2, 184, 10);
      ctx.fillStyle = '#e8a83a';
      ellipse(ctx, 0, -9, 15, 15);
      ctx.strokeStyle = '#c47f24'; ctx.lineWidth = 3.4;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 18, -9 + Math.sin(a) * 18);
        ctx.lineTo(Math.cos(a) * 26, -9 + Math.sin(a) * 26);
        ctx.stroke();
      }
      ctx.restore();
      // Vines and rubble.
      ctx.strokeStyle = '#4d8a5c'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const vx = -70 + i * 16, sway = Math.sin(t * 1.3 + i * 2) * 4;
        ctx.beginPath();
        ctx.moveTo(vx, -178);
        ctx.quadraticCurveTo(vx + sway, -120, vx + sway * 1.6, -72 - i * 9);
        ctx.stroke();
      }
      ctx.fillStyle = '#a8aec2';
      ellipse(ctx, -24, 2, 22, 12);
      ellipse(ctx, 30, 6, 17, 10);
      ellipse(ctx, 2, 10, 13, 8);
      break;
    }
    case 'scarecrow': {
      shadow(ctx, 4, 8, 30, 9, sun);
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(-4, -118, 8, 124);
      ctx.fillRect(-52, -96, 104, 8);
      // Straw stuffing poking out.
      ctx.strokeStyle = '#e8c45c'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      for (const [sx, sy] of [[-52, -92], [52, -92], [-14, -30], [14, -30]]) {
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + (i - 1.5) * 7, sy + 17);
          ctx.stroke();
        }
      }
      // Patchwork coat.
      ctx.fillStyle = '#7a6ab8';
      ctx.beginPath();
      ctx.moveTo(-30, -100); ctx.lineTo(30, -100); ctx.lineTo(38, -24); ctx.lineTo(-38, -24);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b8546e';
      ctx.fillRect(-24, -66, 20, 20);
      ctx.fillStyle = '#4a9a8a';
      ctx.fillRect(8, -44, 18, 18);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(-24, -66, 20, 20);
      ctx.strokeRect(8, -44, 18, 18);
      ctx.setLineDash([]);
      // Pumpkin head with a friendly grin.
      ctx.fillStyle = '#e8862e';
      ellipse(ctx, 0, -124, 25, 23);
      ctx.strokeStyle = 'rgba(160,90,30,0.6)'; ctx.lineWidth = 3;
      for (const off of [-13, 0, 13]) {
        ctx.beginPath();
        ctx.ellipse(off * 0.6, -124, 9, 21, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = '#4a2e14';
      ctx.beginPath();
      ctx.moveTo(-13, -130); ctx.lineTo(-5, -130); ctx.lineTo(-9, -120);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(5, -130); ctx.lineTo(13, -130); ctx.lineTo(9, -120);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -116, 11, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.lineWidth = 4; ctx.strokeStyle = '#4a2e14'; ctx.stroke();
      // Floppy hat + a crow that refuses to be scared.
      ctx.fillStyle = '#c49a3a';
      ellipse(ctx, 0, -144, 34, 10);
      ctx.beginPath(); ctx.arc(0, -144, 19, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e3248';
      ellipse(ctx, 44, -104, 13, 9);
      ellipse(ctx, 55, -112, 7.4, 7.4);
      ctx.fillStyle = '#e8a83a';
      ctx.beginPath();
      ctx.moveTo(61, -112); ctx.lineTo(71, -109); ctx.lineTo(61, -106);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ellipse(ctx, 57, -114, 2.2, 2.2);
      break;
    }
    case 'falls': {
      // The waterfall sheet pours off the cliff into the pool (cliff is in
      // the ground painting); animated streaks, foam and mist here.
      const w = 190;
      const sheet = ctx.createLinearGradient(0, -250, 0, 150);
      sheet.addColorStop(0, 'rgba(220,250,255,0.95)');
      sheet.addColorStop(0.7, 'rgba(150,225,245,0.9)');
      sheet.addColorStop(1, 'rgba(255,255,255,0.95)');
      ctx.fillStyle = sheet;
      ctx.beginPath();
      ctx.moveTo(-w / 2, -252);
      ctx.quadraticCurveTo(-w / 2 - 16, -40, -w / 2 - 34, 148);
      ctx.lineTo(w / 2 + 34, 148);
      ctx.quadraticCurveTo(w / 2 + 16, -40, w / 2, -252);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineCap = 'round';
      for (let i = 0; i < 16; i++) {
        const fx = -w / 2 + 12 + (i / 15) * (w - 24);
        const speed = 260 + (i % 4) * 60;
        const off = (t * speed + i * 97) % 400;
        ctx.lineWidth = 3 + (i % 3) * 2;
        ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 4 + i * 2.3);
        ctx.beginPath();
        ctx.moveTo(fx, -252 + off);
        ctx.lineTo(fx + (fx > 0 ? 5 : -5), -252 + off + 64);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // Foam collar + drifting mist.
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      for (let i = 0; i < 11; i++) {
        const fx = -120 + i * 24 + Math.sin(t * 2.2 + i * 1.8) * 7;
        ellipse(ctx, fx, 150 + Math.cos(t * 1.7 + i) * 6, 26, 13);
      }
      for (let i = 0; i < 6; i++) {
        const ph = (t * 0.16 + i / 6) % 1;
        ctx.globalAlpha = 0.30 * (1 - ph);
        ctx.fillStyle = '#ffffff';
        ellipse(ctx, Math.sin(i * 4.1) * 90 + ph * 60, 138 - ph * 90, 34 + ph * 46, 17 + ph * 22);
      }
      ctx.globalAlpha = 1;
      // A faint rainbow when the sun is up.
      if (dark < 0.35) {
        const cols = ['rgba(255,110,110,', 'rgba(255,190,90,', 'rgba(255,240,140,', 'rgba(130,220,140,', 'rgba(120,180,255,'];
        ctx.lineWidth = 9;
        cols.forEach((col, i) => {
          ctx.strokeStyle = col + (0.20 * (1 - dark / 0.35)) + ')';
          ctx.beginPath();
          ctx.arc(30, 150, 205 - i * 11, Math.PI * 1.12, Math.PI * 1.72);
          ctx.stroke();
        });
      }
      // Shrine stones at the pool edge.
      ctx.fillStyle = '#a8aec2';
      ellipse(ctx, -150, 196, 24, 15);
      ellipse(ctx, 152, 200, 20, 13);
      break;
    }
    case 'bridge': {
      // Deck and rails are painted in the ground; four lantern posts here.
      for (const [lx, ly] of [[-150, -66], [150, -66], [-150, 66], [150, 66]]) {
        ctx.fillStyle = '#5a3d24';
        ctx.fillRect(lx - 4, ly - 62, 8, 66);
        const lit = dark > 0.1;
        ctx.fillStyle = lit ? '#ffd66e' : '#cfd8e2';
        ctx.beginPath(); ctx.roundRect(lx - 11, ly - 86, 22, 27, 5); ctx.fill();
        ctx.strokeStyle = '#3a3f52'; ctx.lineWidth = 3;
        ctx.strokeRect(lx - 11, ly - 86, 22, 27);
        ctx.fillStyle = '#c94f4f';
        ctx.beginPath();
        ctx.moveTo(lx - 15, ly - 84); ctx.lineTo(lx, ly - 102); ctx.lineTo(lx + 15, ly - 84);
        ctx.closePath(); ctx.fill();
        if (lit) {
          const glow = ctx.createRadialGradient(lx, ly - 72, 4, lx, ly - 72, 80);
          glow.addColorStop(0, `rgba(255,205,110,${0.45 * dark + 0.15})`);
          glow.addColorStop(1, 'rgba(255,205,110,0)');
          ctx.fillStyle = glow;
          ellipse(ctx, lx, ly - 72, 80, 80);
        }
      }
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

// ---- People and vehicles -------------------------------------------------------
// The courier: big and readable — saffron hat, teal cloak, flowing scarf,
// parcel satchel and a hand lantern. Drawn with feet at (0,0).
export function drawHero(ctx, h, t, sun, dark) {
  const { dir, moving, walk } = h;
  shadow(ctx, h.x, h.y + 4, 30, 11, sun);
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.scale(dir, 1);
  const bob = moving ? Math.abs(Math.sin(walk)) * 5 : Math.sin(t * 2.1) * 1.6;
  const swing = moving ? Math.sin(walk) * 13 : 0;
  // Legs + boots.
  ctx.fillStyle = '#4a3a5c';
  ctx.beginPath(); ctx.roundRect(-11 + swing * 0.7, -26 - bob * 0.4, 10, 26, 5); ctx.fill();
  ctx.beginPath(); ctx.roundRect(2 - swing * 0.7, -26 - bob * 0.4, 10, 26, 5); ctx.fill();
  ctx.fillStyle = '#6a4a2e';
  ellipse(ctx, -6 + swing, -2, 9, 5.4);
  ellipse(ctx, 7 - swing, -2, 9, 5.4);
  ctx.translate(0, -bob);
  // Scarf streaming behind.
  const flutter = Math.sin(t * 6 + walk) * 5;
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(-6, -62);
  ctx.quadraticCurveTo(-34, -58 + flutter, -52 - (moving ? 16 : 0), -44 + flutter * 1.6);
  ctx.quadraticCurveTo(-30, -40 + flutter, -8, -46);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c94f2e';
  ctx.beginPath();
  ctx.moveTo(-6, -56);
  ctx.quadraticCurveTo(-28, -50 + flutter, -42 - (moving ? 12 : 0), -38 + flutter);
  ctx.quadraticCurveTo(-24, -36, -8, -42);
  ctx.closePath(); ctx.fill();
  // Cloak body.
  const cloak = ctx.createLinearGradient(0, -72, 0, -14);
  cloak.addColorStop(0, '#2e8a8a');
  cloak.addColorStop(1, '#1f6a72');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-19, -16);
  ctx.quadraticCurveTo(-23, -52, -13, -68);
  ctx.quadraticCurveTo(0, -76, 14, -68);
  ctx.quadraticCurveTo(23, -50, 19, -16);
  ctx.quadraticCurveTo(0, -9, -19, -16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(-13, -68);
  ctx.quadraticCurveTo(-19, -44, -15, -18);
  ctx.lineTo(-6, -15);
  ctx.quadraticCurveTo(-9, -44, -4, -70);
  ctx.closePath(); ctx.fill();
  // Belt + satchel with a parcel peeking out.
  ctx.fillStyle = '#8a5a3a';
  ctx.fillRect(-18, -38, 37, 8);
  ctx.fillStyle = '#ffd66e';
  ctx.fillRect(-4, -38, 9, 8);
  ctx.fillStyle = '#b07a4a';
  ctx.beginPath(); ctx.roundRect(-30, -44, 24, 26, 6); ctx.fill();
  ctx.fillStyle = '#8a5a3a';
  ctx.fillRect(-30, -44, 24, 9);
  ctx.fillStyle = '#f2e2c4';
  ctx.fillRect(-24, -52, 13, 10);
  ctx.strokeStyle = '#c94f4f'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-17.5, -52); ctx.lineTo(-17.5, -42);
  ctx.stroke();
  // Arms: back arm swings, front arm carries the lantern.
  ctx.strokeStyle = '#23707a';
  ctx.lineWidth = 10; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, -62);
  ctx.lineTo(-20 - swing * 0.5, -38);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(13, -62);
  ctx.lineTo(26, -44 + Math.sin(t * 3 + walk) * 2);
  ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ellipse(ctx, -20 - swing * 0.5, -36, 6, 6);
  ellipse(ctx, 27, -43 + Math.sin(t * 3 + walk) * 2, 6, 6);
  // Hand lantern.
  const lx = 31, ly = -30 + Math.sin(t * 3 + walk) * 2.6;
  ctx.strokeStyle = '#5a3d24'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(27, -43); ctx.lineTo(lx, ly - 13); ctx.stroke();
  if (dark > 0.08) {
    const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, 120);
    glow.addColorStop(0, `rgba(255,214,130,${0.55 * dark + 0.12})`);
    glow.addColorStop(1, 'rgba(255,214,130,0)');
    ctx.fillStyle = glow;
    ellipse(ctx, lx, ly, 120, 120);
  }
  ctx.fillStyle = dark > 0.08 ? '#ffd66e' : '#e8e2c8';
  ctx.beginPath(); ctx.roundRect(lx - 9, ly - 12, 18, 24, 5); ctx.fill();
  ctx.strokeStyle = '#5a3d24'; ctx.lineWidth = 3;
  ctx.strokeRect(lx - 9, ly - 12, 18, 24);
  ctx.fillStyle = '#c94f4f';
  ctx.beginPath();
  ctx.moveTo(lx - 12, ly - 11); ctx.lineTo(lx, ly - 22); ctx.lineTo(lx + 12, ly - 11);
  ctx.closePath(); ctx.fill();
  // Head, hair, wide saffron hat.
  ctx.fillStyle = '#f2c49b';
  ellipse(ctx, 2, -80, 15, 16);
  ctx.fillStyle = '#4a2e1a';
  ctx.beginPath(); ctx.arc(-2, -84, 14.5, Math.PI * 0.9, Math.PI * 1.95); ctx.fill();
  ellipse(ctx, -11, -72, 6, 10);
  ctx.fillStyle = '#2e2a3a';
  ellipse(ctx, 10, -80, 2.6, 3.4);
  ctx.fillStyle = 'rgba(240,140,120,0.65)';
  ellipse(ctx, 13, -73, 4.6, 3.4);
  ctx.strokeStyle = '#a86a4a'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(8, -72, 5, 0.2, Math.PI * 0.75); ctx.stroke();
  const hatGrad = ctx.createLinearGradient(0, -112, 0, -88);
  hatGrad.addColorStop(0, '#f2b13d');
  hatGrad.addColorStop(1, '#e08a2e');
  ctx.fillStyle = hatGrad;
  ellipse(ctx, 1, -93, 31, 10);
  ctx.beginPath(); ctx.arc(1, -94, 17, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b8546e';
  ctx.fillRect(-16, -99, 34, 7);
  ctx.fillStyle = '#ffd66e';
  drawStar(ctx, 15, -95, 6, t * 0.8);
  ctx.restore();
}

// A villager: coat, hat, gentle bob. Feet at (0,0).
export function drawNpc(ctx, n, t, sun) {
  shadow(ctx, n.x, n.y + 3, 22, 9, sun);
  ctx.save();
  ctx.translate(n.x, n.y);
  ctx.scale(n.dir, 1);
  const bob = n.moving ? Math.abs(Math.sin(n.walk)) * 4 : Math.sin(t * 1.8 + n.x * 0.01) * 1.3;
  const swing = n.moving ? Math.sin(n.walk) * 9 : 0;
  ctx.fillStyle = '#4a4238';
  ctx.beginPath(); ctx.roundRect(-9 + swing * 0.6, -20, 8.4, 20, 4); ctx.fill();
  ctx.beginPath(); ctx.roundRect(1.6 - swing * 0.6, -20, 8.4, 20, 4); ctx.fill();
  ctx.fillStyle = '#5a4632';
  ellipse(ctx, -5 + swing, -1.6, 7.4, 4.4);
  ellipse(ctx, 6 - swing, -1.6, 7.4, 4.4);
  ctx.translate(0, -bob);
  ctx.fillStyle = n.coat;
  ctx.beginPath();
  ctx.moveTo(-16, -12);
  ctx.quadraticCurveTo(-19, -44, -11, -58);
  ctx.quadraticCurveTo(0, -65, 12, -58);
  ctx.quadraticCurveTo(19, -42, 16, -12);
  ctx.quadraticCurveTo(0, -6, -16, -12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(-3, -60, 6, 46);
  ctx.strokeStyle = n.coat;
  ctx.lineWidth = 8.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, -54); ctx.lineTo(-17 - swing * 0.4, -32);
  ctx.moveTo(12, -54); ctx.lineTo(18 + swing * 0.4, -32);
  ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ellipse(ctx, 1, -70, 13, 14);
  ctx.fillStyle = '#2e2a3a';
  ellipse(ctx, 8.4, -70, 2.2, 3);
  ctx.fillStyle = 'rgba(240,140,120,0.55)';
  ellipse(ctx, 10.6, -64, 4, 3);
  ctx.fillStyle = n.hat;
  ellipse(ctx, 0, -81, 24, 8);
  ctx.beginPath(); ctx.arc(0, -82, 13.4, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// The courier scooter, coral red with a parcel box; rider seated on top.
// Drawn facing +x, rotated to the heading by the caller transform here.
export function drawScooter(ctx, s, t, sun, dark, riding) {
  shadow(ctx, s.x, s.y + 6, 52, 15, sun);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  const flip = Math.cos(s.angle) < 0 ? -1 : 1;
  ctx.scale(1, flip);
  // Wheels with spinning spokes.
  for (const wx of [-40, 42]) {
    ctx.fillStyle = '#2e3248';
    ellipse(ctx, wx, 0, 17, 17);
    ctx.fillStyle = '#c8d0dc';
    ellipse(ctx, wx, 0, 9.4, 9.4);
    ctx.strokeStyle = '#7a8494'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = s.wheel + (i * TAU) / 3;
      ctx.beginPath();
      ctx.moveTo(wx, 0);
      ctx.lineTo(wx + Math.cos(a) * 9, Math.sin(a) * 9);
      ctx.stroke();
    }
    ctx.fillStyle = '#5a6274';
    ellipse(ctx, wx, 0, 3.6, 3.6);
  }
  // Body: floorboard, leg shield, rear cowl.
  const body = ctx.createLinearGradient(0, -46, 0, 6);
  body.addColorStop(0, '#f06a4a');
  body.addColorStop(1, '#d84a34');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-46, -6);
  ctx.quadraticCurveTo(-52, -34, -26, -40);
  ctx.lineTo(6, -38);
  ctx.quadraticCurveTo(20, -36, 24, -18);
  ctx.lineTo(30, -4);
  ctx.quadraticCurveTo(0, 4, -46, -6);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(24, -16);
  ctx.quadraticCurveTo(34, -52, 46, -58);
  ctx.quadraticCurveTo(56, -56, 54, -40);
  ctx.quadraticCurveTo(50, -14, 42, -2);
  ctx.lineTo(28, -2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(38, -54);
  ctx.quadraticCurveTo(48, -52, 47, -38);
  ctx.lineTo(41, -38);
  ctx.quadraticCurveTo(41, -48, 38, -54);
  ctx.closePath(); ctx.fill();
  // Front fender + headlamp with a dusk beam.
  ctx.strokeStyle = '#d84a34'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(42, 0, 21, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  if (dark > 0.12) {
    const beam = ctx.createLinearGradient(56, -52, 240, -52);
    beam.addColorStop(0, `rgba(255,238,180,${0.5 * dark})`);
    beam.addColorStop(1, 'rgba(255,238,180,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(56, -52); ctx.lineTo(240, -96); ctx.lineTo(240, -8);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#f2e2c4';
  ellipse(ctx, 52, -52, 10, 10);
  ctx.fillStyle = dark > 0.12 ? '#ffe9a8' : '#cfe8f2';
  ellipse(ctx, 54, -52, 7, 7);
  // Seat, parcel box, handlebar.
  ctx.fillStyle = '#5a3d24';
  ctx.beginPath(); ctx.roundRect(-34, -52, 52, 15, 8); ctx.fill();
  ctx.fillStyle = '#b07a4a';
  ctx.beginPath(); ctx.roundRect(-66, -62, 34, 34, 6); ctx.fill();
  ctx.strokeStyle = '#7a4f2a'; ctx.lineWidth = 3.6;
  ctx.strokeRect(-66, -62, 34, 34);
  ctx.fillStyle = '#f2e2c4';
  ctx.fillRect(-58, -72, 18, 12);
  ctx.strokeStyle = '#c94f4f'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(-49, -72); ctx.lineTo(-49, -60); ctx.stroke();
  ctx.strokeStyle = '#3a3f52'; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(44, -58); ctx.lineTo(36, -74);
  ctx.moveTo(24, -76); ctx.lineTo(48, -72);
  ctx.stroke();
  ctx.fillStyle = '#c8d0dc';
  ellipse(ctx, 30, -84, 7, 5);
  if (riding) {
    // Seated courier: cloak, hat, scarf, arms to the bars, boots on board.
    const flutter = Math.sin(t * 7) * 5;
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.moveTo(-8, -102);
    ctx.quadraticCurveTo(-42, -98 + flutter, -66, -84 + flutter * 1.5);
    ctx.quadraticCurveTo(-40, -78 + flutter, -10, -86);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4a3a5c'; ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(-6, -56); ctx.lineTo(16, -46); ctx.lineTo(18, -22);
    ctx.stroke();
    ctx.fillStyle = '#6a4a2e';
    ellipse(ctx, 21, -19, 9, 5.4);
    const cloak = ctx.createLinearGradient(0, -116, 0, -48);
    cloak.addColorStop(0, '#2e8a8a');
    cloak.addColorStop(1, '#1f6a72');
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.moveTo(-24, -50);
    ctx.quadraticCurveTo(-28, -92, -14, -108);
    ctx.quadraticCurveTo(0, -116, 15, -108);
    ctx.quadraticCurveTo(26, -90, 20, -52);
    ctx.quadraticCurveTo(-2, -44, -24, -50);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#23707a'; ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(12, -100);
    ctx.quadraticCurveTo(28, -92, 36, -76);
    ctx.stroke();
    ctx.fillStyle = '#f2c49b';
    ellipse(ctx, 37, -74, 6, 6);
    ellipse(ctx, 3, -122, 15, 16);
    ctx.fillStyle = '#4a2e1a';
    ctx.beginPath(); ctx.arc(-1, -126, 14.5, Math.PI * 0.9, Math.PI * 1.95); ctx.fill();
    ctx.fillStyle = '#2e2a3a';
    ellipse(ctx, 11, -122, 2.6, 3.4);
    ctx.fillStyle = 'rgba(240,140,120,0.65)';
    ellipse(ctx, 14, -115, 4.6, 3.4);
    const hatGrad = ctx.createLinearGradient(0, -154, 0, -130);
    hatGrad.addColorStop(0, '#f2b13d');
    hatGrad.addColorStop(1, '#e08a2e');
    ctx.fillStyle = hatGrad;
    ellipse(ctx, 2, -135, 31, 10);
    ctx.beginPath(); ctx.arc(2, -136, 17, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b8546e';
    ctx.fillRect(-15, -141, 34, 7);
    ctx.fillStyle = '#ffd66e';
    drawStar(ctx, 16, -137, 6, t * 0.8);
  }
  ctx.restore();
}

// A little sailing boat for Mirror Lake and the river. Bow faces +x.
export function drawBoat(ctx, b, t, dark, riding) {
  ctx.save();
  ctx.translate(b.x, b.y + Math.sin(t * 1.8 + b.x * 0.01) * 2.4);
  ctx.rotate(b.angle);
  const flip = Math.cos(b.angle) < 0 ? -1 : 1;
  ctx.scale(1, flip);
  // Hull.
  const hull = ctx.createLinearGradient(0, -26, 0, 26);
  hull.addColorStop(0, '#a5713f');
  hull.addColorStop(1, '#7a4f2a');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(-58, -24);
  ctx.quadraticCurveTo(20, -34, 74, 0);
  ctx.quadraticCurveTo(20, 34, -58, 24);
  ctx.quadraticCurveTo(-68, 0, -58, -24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c49a68';
  ctx.beginPath();
  ctx.moveTo(-50, -17);
  ctx.quadraticCurveTo(16, -25, 60, 0);
  ctx.quadraticCurveTo(16, 25, -50, 17);
  ctx.quadraticCurveTo(-58, 0, -50, -17);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(122,79,42,0.65)'; ctx.lineWidth = 3;
  for (const off of [-11, 0, 11]) {
    ctx.beginPath();
    ctx.moveTo(-48, off);
    ctx.quadraticCurveTo(10, off * 1.5, 54, off * 0.4);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(-46, -17, 13, 34);
  ctx.fillRect(26, -14, 12, 28);
  // Crates and a coiled rope.
  ctx.fillStyle = '#b07a4a';
  ctx.fillRect(-44, -14, 24, 24);
  ctx.strokeStyle = '#7a4f2a'; ctx.lineWidth = 3;
  ctx.strokeRect(-44, -14, 24, 24);
  ctx.strokeStyle = '#d8c49a'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(44, 8, 9, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.arc(44, 8, 5, 0, TAU); ctx.stroke();
  // Mast, boom and a cream sail with a sun emblem.
  ctx.strokeStyle = '#6a4a2e'; ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(2, -128); ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(2, -18); ctx.lineTo(-52, -30); ctx.stroke();
  const billow = Math.sin(t * 2.2) * 5;
  const sail = ctx.createLinearGradient(0, -128, 0, -18);
  sail.addColorStop(0, '#fff8e8');
  sail.addColorStop(1, '#f2e2c4');
  ctx.fillStyle = sail;
  ctx.beginPath();
  ctx.moveTo(6, -124);
  ctx.quadraticCurveTo(-30 + billow, -78, -50, -32);
  ctx.lineTo(6, -22);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(180,150,100,0.7)'; ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.fillStyle = '#e8a83a';
  ellipse(ctx, -16 + billow * 0.5, -72, 13, 13);
  ctx.strokeStyle = '#c47f24'; ctx.lineWidth = 3.4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + t * 0.3;
    ctx.beginPath();
    ctx.moveTo(-16 + billow * 0.5 + Math.cos(a) * 16, -72 + Math.sin(a) * 16);
    ctx.lineTo(-16 + billow * 0.5 + Math.cos(a) * 23, -72 + Math.sin(a) * 23);
    ctx.stroke();
  }
  // Pennant + bow lantern.
  const wave = Math.sin(t * 5) * 4;
  ctx.fillStyle = '#c94f4f';
  ctx.beginPath();
  ctx.moveTo(2, -128);
  ctx.quadraticCurveTo(20, -124 + wave, 34, -116 + wave);
  ctx.quadraticCurveTo(18, -114 + wave, 2, -116);
  ctx.closePath(); ctx.fill();
  if (dark > 0.08) {
    const glow = ctx.createRadialGradient(62, -16, 4, 62, -16, 90);
    glow.addColorStop(0, `rgba(255,214,130,${0.5 * dark + 0.1})`);
    glow.addColorStop(1, 'rgba(255,214,130,0)');
    ctx.fillStyle = glow;
    ellipse(ctx, 62, -16, 90, 90);
  }
  ctx.fillStyle = dark > 0.08 ? '#ffd66e' : '#e8e2c8';
  ctx.beginPath(); ctx.roundRect(54, -28, 16, 22, 5); ctx.fill();
  ctx.strokeStyle = '#5a3d24'; ctx.lineWidth = 3;
  ctx.strokeRect(54, -28, 16, 22);
  if (riding) {
    // Courier at the stern, hand on the tiller.
    ctx.translate(-30, -6);
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.moveTo(-4, -58);
    ctx.quadraticCurveTo(-34, -54 + Math.sin(t * 6) * 4, -50, -42);
    ctx.quadraticCurveTo(-28, -38, -6, -44);
    ctx.closePath(); ctx.fill();
    const cloak = ctx.createLinearGradient(0, -72, 0, -10);
    cloak.addColorStop(0, '#2e8a8a');
    cloak.addColorStop(1, '#1f6a72');
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.moveTo(-17, -8);
    ctx.quadraticCurveTo(-20, -46, -11, -62);
    ctx.quadraticCurveTo(0, -69, 12, -62);
    ctx.quadraticCurveTo(20, -44, 17, -8);
    ctx.quadraticCurveTo(0, -2, -17, -8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#23707a'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(11, -56); ctx.lineTo(26, -34);
    ctx.stroke();
    ctx.fillStyle = '#f2c49b';
    ellipse(ctx, 2, -76, 14, 15);
    ctx.fillStyle = '#4a2e1a';
    ctx.beginPath(); ctx.arc(-2, -80, 13.6, Math.PI * 0.9, Math.PI * 1.95); ctx.fill();
    ctx.fillStyle = '#2e2a3a';
    ellipse(ctx, 9.4, -76, 2.4, 3.2);
    const hatGrad = ctx.createLinearGradient(0, -106, 0, -84);
    hatGrad.addColorStop(0, '#f2b13d');
    hatGrad.addColorStop(1, '#e08a2e');
    ctx.fillStyle = hatGrad;
    ellipse(ctx, 1, -89, 29, 9.4);
    ctx.beginPath(); ctx.arc(1, -90, 16, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b8546e';
    ctx.fillRect(-15, -95, 32, 6.6);
  }
  ctx.restore();
}

export function drawSheep(ctx, a, t, sun) {
  shadow(ctx, a.x, a.y + 3, 26, 9, sun);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.scale(a.dir, 1);
  const graze = a.moving ? 0 : Math.sin(t * 0.9 + a.seed) * 0.5 + 0.5;
  ctx.fillStyle = '#5a5248';
  for (const lx of [-16, -6, 10, 19]) ctx.fillRect(lx - 3, -16, 6, 17);
  ctx.fillStyle = '#fdf6e8';
  const puffs = [[0, -30, 27], [-20, -24, 19], [20, -25, 20], [-8, -42, 19], [12, -41, 18]];
  for (const [px, py, r] of puffs) ellipse(ctx, px, py, r, r * 0.82);
  ctx.fillStyle = '#e8dcc8';
  ellipse(ctx, -6, -20, 20, 11);
  const headY = -34 + graze * 22;
  ctx.fillStyle = '#5a5248';
  ellipse(ctx, 34, headY, 11, 9);
  ellipse(ctx, 28, headY - 8, 8, 6);
  ctx.fillStyle = '#ffffff';
  ellipse(ctx, 37, headY - 2, 2.6, 2.6);
  ctx.fillStyle = '#2e2a3a';
  ellipse(ctx, 38, headY - 2, 1.4, 1.4);
  ctx.restore();
}

export function drawDuck(ctx, a, t) {
  ctx.save();
  ctx.translate(a.x, a.y + Math.sin(t * 2.4 + a.seed) * 1.8);
  ctx.scale(a.dir, 1);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(-16, 4, 20 + Math.sin(t * 3 + a.seed) * 4, 6, 0, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#fdf6e8';
  ellipse(ctx, 0, 0, 19, 12);
  ctx.fillStyle = '#e8dcc8';
  ellipse(ctx, -4, -3, 12, 7);
  ctx.fillStyle = '#3a9a7a';
  ellipse(ctx, 16, -11, 8.4, 8.4);
  ctx.fillStyle = '#f2a03d';
  ctx.beginPath();
  ctx.moveTo(23, -12); ctx.lineTo(34, -9); ctx.lineTo(23, -6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2e2a3a';
  ellipse(ctx, 18, -13, 1.9, 1.9);
  ctx.restore();
}

export { clamp };


function shade(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, (n >> 16) - 34), g = Math.max(0, ((n >> 8) & 255) - 34), b = Math.max(0, (n & 255) - 34);
  return `rgb(${r},${g},${b})`;
}

export function drawStar(ctx, x, y, r, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = (i / 10) * TAU - Math.PI / 2;
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
