// Backdrop painter: sky, far sea, painterly underwater terraces, coral, ruins. Static layers are painted once per region
// and cached; the per-frame pass adds waves, god-rays, caustics, kelp and surface refraction on top.
import { W, H, WATER_Y, BOAT_X, PX_PER_M_X, hash, makeLayer } from './space.js';
import { paintSanctuarySky, paintVentCity, drawVentLight } from './sanctuary.js';
import { floorAt } from '../sim/data.js';

const PAL = {
  shoals: {
    skyTop: '#294b74', skyMid: '#93b5bd', skyLow: '#ffd39f', sea: '#39babb', seaFar: '#397f8e',
    water: ['#51cfb8', '#239ca1', '#16677f', '#184761', '#1b3451'], sand: ['#f3d9a0', '#d8b274', '#8a7a5c'],
    ray: 'rgba(255,230,160,', rayAmt: 0.19, coral: ['#ff7a59', '#ff9ec2', '#ffc94a', '#b86bd6', '#fb5a7a'], kelp: ['#3f9a4d', '#6bbf55', '#2c7a47'], wave: 3,
  },
  drop: {
    skyTop: '#181f37', skyMid: '#44546b', skyLow: '#94878f', sea: '#3d6170', seaFar: '#334558',
    water: ['#457982', '#265e6f', '#193e59', '#172d48', '#191c36'], sand: ['#70808a', '#46545f', '#222d3a'],
    ray: 'rgba(170,230,230,', rayAmt: 0.1, coral: ['#31e6c7', '#6a8cff', '#b86bd6', '#ffd36a', '#31e6c7'], kelp: ['#1f6e5d', '#2b8c70', '#164e4a'], wave: 6,
  },
  abyss: {
    skyTop:'#2b244a', skyMid:'#78547c', skyLow:'#f8a57e', sea:'#516c82', seaFar:'#997684',
    water:['#539d9e','#367886','#315971','#2b405e','#27263e'],
    sand:['#9d7781','#755970','#6e516a'], ray:'rgba(232,166,183,', rayAmt:.12,
    coral:['#f0a7a5','#81ead2','#c49bea','#f5bb71','#8d9bd7'],
    kelp:['#4c9994','#76bdb2','#386e7a'],wave:4,
  },
};

const cache = {};

export function paletteOf(id) {
  return PAL[id];
}

export function backdrop(region) {
  return (cache[region.id] ??= paintAll(region));
}

function paintAll(region) {
  const P = PAL[region.id];
  const sky = makeLayer();
  paintSky(sky.x, region, P);
  const sea = makeLayer();
  paintSea(sea.x, region, P);
  const floor = makeLayer();
  const path = floorPath(region);
  paintFloor(floor.x, region, P, path);
  return { sky: sky.c, sea: sea.c, floor: floor.c, floorPath: path };
}

export function floorPath(region) {
  const p = new Path2D();
  p.moveTo(-10, H + 10);
  for (let x = -10; x <= W + 10; x += 8) {
    const wx = Math.max(0, (x - BOAT_X) / PX_PER_M_X);
    const nearShore = x < BOAT_X ? (BOAT_X - x) * 0.05 : 0;
    p.lineTo(x, WATER_Y + (floorAt(region, wx) - nearShore) * region.pxPerM);
  }
  p.lineTo(W + 10, H + 10);
  p.closePath();
  return p;
}

// Distinct far landmarks per region, hazed so they sit behind the islands: limestone arch, lighthouse and sail on the
// Shoals; a drowned sea-gate and storm-lit spires over the Drop.
function paintLandmarks(c, storm) {
  const base = WATER_Y - 18;
  const haze = (y0, col, a) => {
    const g = c.createLinearGradient(0, y0, 0, base + 14);
    g.addColorStop(0, col.replace('A', '0'));
    g.addColorStop(1, col.replace('A', String(a)));
    c.fillStyle = g;
    c.fillRect(0, y0, W, base + 14 - y0);
  };
  if (!storm) {
    // Limestone karst stack with a natural arch.
    const kx = 745;
    const stack = (x, w, h, col, top) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(x - w, base);
      c.bezierCurveTo(x - w * 0.9, base - h * 0.5, x - w * 0.7, base - h * 0.9, x - w * 0.3, base - h);
      c.lineTo(x + w * 0.35, base - h * 0.97);
      c.bezierCurveTo(x + w * 0.8, base - h * 0.85, x + w * 0.95, base - h * 0.4, x + w, base);
      c.closePath();
      c.fill();
      c.fillStyle = top;
      c.beginPath();
      c.ellipse(x, base - h * 0.98, w * 0.38, h * 0.07, 0, 0, 6.3);
      c.fill();
    };
    stack(kx, 52, 108, '#86b0b0', '#4f8a6a');
    stack(kx + 78, 30, 70, '#7ea9ab', '#4a8566');
    c.fillStyle = '#f7e6c0'; // the arch opening shows the golden horizon haze
    c.beginPath();
    c.ellipse(kx + 4, base - 4, 17, 30, 0, Math.PI, 0);
    c.fill();
    // Headland and striped lighthouse with a warm lantern.
    c.fillStyle = '#5f9a92';
    c.beginPath();
    c.moveTo(1010, base);
    c.bezierCurveTo(1040, base - 34, 1090, base - 46, 1130, base - 40);
    c.bezierCurveTo(1190, base - 34, 1230, base - 12, 1280, base - 14);
    c.lineTo(1280, base);
    c.fill();
    const lx = 1112, ly = base - 40;
    c.fillStyle = '#f4ecd8';
    c.beginPath(); c.moveTo(lx - 7, ly); c.lineTo(lx - 4.5, ly - 58); c.lineTo(lx + 4.5, ly - 58); c.lineTo(lx + 7, ly); c.fill();
    c.fillStyle = '#d4553d';
    for (const k of [0, 2]) c.fillRect(lx - 6 + k * 0.4, ly - 14 - k * 13, 12 - k * 0.8, 8);
    c.fillStyle = '#3a4a52';
    c.fillRect(lx - 7, ly - 66, 14, 8);
    c.fillStyle = '#ffd98a';
    c.fillRect(lx - 4, ly - 64, 8, 5);
    const gl = c.createRadialGradient(lx, ly - 62, 0, lx, ly - 62, 46);
    gl.addColorStop(0, 'rgba(255,220,140,0.55)');
    gl.addColorStop(1, 'rgba(255,220,140,0)');
    c.fillStyle = gl;
    c.fillRect(lx - 46, ly - 108, 92, 92);
    // Distant sail.
    c.fillStyle = '#fbf6e8';
    c.beginPath(); c.moveTo(560, base + 10); c.lineTo(560, base - 20); c.lineTo(574, base + 8); c.fill();
    c.fillStyle = '#e8dcc0';
    c.beginPath(); c.moveTo(557, base + 10); c.lineTo(557, base - 12); c.lineTo(548, base + 8); c.fill();
    c.fillStyle = '#5a3c2c';
    c.fillRect(548, base + 9, 28, 3);
    haze(base - 130, 'rgba(255,226,170,A)', 0.34);
  } else {
    // Drowned sea-gate: two broken columns and a lintel against a storm-lit sky.
    const gx = 800;
    const lit = c.createRadialGradient(gx, base - 70, 0, gx, base - 70, 190);
    lit.addColorStop(0, 'rgba(150,200,210,0.34)');
    lit.addColorStop(1, 'rgba(150,200,210,0)');
    c.fillStyle = lit;
    c.fillRect(gx - 190, base - 260, 380, 280);
    c.fillStyle = '#1b2a36';
    c.fillRect(gx - 70, base - 118, 22, 120);
    c.fillRect(gx + 50, base - 92, 22, 94);
    c.beginPath(); c.moveTo(gx - 80, base - 118); c.lineTo(gx - 38, base - 118); c.lineTo(gx - 44, base - 130); c.lineTo(gx - 74, base - 126); c.fill();
    c.fillRect(gx - 84, base - 138, 66, 10);
    c.fillRect(gx - 10, base - 128, 58, 9);
    c.beginPath(); c.moveTo(gx - 30, base - 138); c.lineTo(gx + 10, base - 128); c.lineTo(gx - 30, base - 128); c.fill();
    c.fillStyle = '#243645';
    for (const [x, h, w] of [[560, 64, 18], [585, 96, 14], [1010, 80, 20], [1040, 128, 12], [1075, 58, 22]]) {
      c.beginPath(); c.moveTo(x - w, base); c.lineTo(x - w * 0.2, base - h); c.lineTo(x + w * 0.3, base - h * 0.7); c.lineTo(x + w, base); c.fill();
    }
    // Pale beam sweeping from a distant light.
    const bm = c.createLinearGradient(1040, base - 128, 1280, base - 60);
    bm.addColorStop(0, 'rgba(210,235,235,0.38)');
    bm.addColorStop(1, 'rgba(210,235,235,0)');
    c.fillStyle = bm;
    c.beginPath(); c.moveTo(1040, base - 128); c.lineTo(1280, base - 150); c.lineTo(1280, base - 40); c.fill();
    haze(base - 140, 'rgba(120,150,160,A)', 0.3);
  }
}

function paintSky(c, region, P) {
  const g = c.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, P.skyTop);
  g.addColorStop(0.62, P.skyMid);
  g.addColorStop(1, P.skyLow);
  c.fillStyle = g;
  c.fillRect(0, 0, W, WATER_Y + 4);
  if (region.id === 'abyss') { paintSanctuarySky(c); return; }
  const storm = region.id === 'drop';
  // Long strokes break up banding and catch the light along the edge of the weather bank.
  for (let i = 0; i < 380; i++) {
    const x=hash(90+i*2.37)*W, y=28+hash(170+i*3.17)*239;
    const wash=storm ? '197,192,221' : '255,227,197';
    c.fillStyle=`rgba(${wash},${.016 + hash(i*3.8)*.034})`;
    c.beginPath();
    c.ellipse(x,y,18+hash(i*5.3)*100,.6+hash(i*7.1)*8,-.08,0,Math.PI*2);
    c.fill();
  }
  if (!storm) {
    // Sun with a bright bloom, low over the right of the horizon.
    const sx = 980, sy = 150;
    const bloom = c.createRadialGradient(sx, sy, 0, sx, sy, 300);
    bloom.addColorStop(0, 'rgba(255,248,214,1)');
    bloom.addColorStop(0.08, 'rgba(255,240,190,0.95)');
    bloom.addColorStop(0.3, 'rgba(255,224,160,0.35)');
    bloom.addColorStop(1, 'rgba(255,224,160,0)');
    c.fillStyle = bloom;
    c.fillRect(sx - 300, sy - 300, 600, 600);
    c.fillStyle = '#ffeac1';
    c.beginPath();
    c.arc(sx, sy, 29, 0, Math.PI * 2);
    c.fill();
    // Faint warm shafts fanning from the sun through the haze, and a golden horizon wash.
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 9; k++) {
      const a0 = 1.95 + k * 0.17 + hash(k) * 0.06, wd = 0.05 + hash(k * 3) * 0.04;
      const sh = c.createRadialGradient(sx, sy, 20, sx, sy, 620);
      sh.addColorStop(0, 'rgba(255,230,160,0.16)');
      sh.addColorStop(1, 'rgba(255,230,160,0)');
      c.fillStyle = sh;
      c.beginPath();
      c.moveTo(sx, sy);
      c.arc(sx, sy, 620, a0, a0 + wd);
      c.closePath();
      c.fill();
    }
    const wash = c.createLinearGradient(0, 180, 0, WATER_Y);
    wash.addColorStop(0, 'rgba(255,200,120,0)');
    wash.addColorStop(1, 'rgba(255,196,110,0.22)');
    c.fillStyle = wash;
    c.fillRect(0, 180, W, WATER_Y - 180);
    c.restore();
  }
  // Layered clouds: soft lit tops, shaded undersides.
  for (let i = 0; i < (storm ? 16 : 9); i++) {
    const cx = hash(i + (storm ? 40 : 0)) * W, cy = 24 + hash(i * 3.3) * (storm ? 130 : 110), s = 60 + hash(i * 7.7) * 90;
    for (let k = 0; k < 7; k++) {
      const ox = (k - 3) * s * 0.34, oy = Math.sin(k * 1.9) * s * 0.1, r = s * (0.28 + hash(i * 9 + k) * 0.22);
      const g2 = c.createRadialGradient(cx + ox, cy + oy - r * 0.3, 0, cx + ox, cy + oy, r);
      g2.addColorStop(0, storm ? 'rgba(120,145,160,0.75)' : 'rgba(255,255,255,0.85)');
      g2.addColorStop(1, storm ? 'rgba(40,58,74,0)' : 'rgba(255,230,215,0)');
      c.fillStyle = g2;
      c.beginPath();
      c.arc(cx + ox, cy + oy, r, 0, 6.28);
      c.fill();
    }
  }
  // Far horizon: islands as layered silhouettes, then a strip of foreshortened sea.
  for (let layer = 0; layer < 3; layer++) {
    c.fillStyle = storm ? ['#2d4452', '#243846', '#1b2c38'][layer] : ['#8fc0c7', '#5da0a5', '#3d8a7d'][layer];
    c.beginPath();
    c.moveTo(0, WATER_Y);
    for (let x = 0; x <= W; x += 10) {
      const base = 286 + layer * 8;
      const h = (hash(Math.floor(x / 70) + layer * 11) * 38 + Math.sin(x * 0.011 + layer) * 10) * (0.5 + layer * 0.3);
      const mask = Math.max(0, Math.sin((x / W) * 3.2 + layer * 1.1)) ** 1.5;
      c.lineTo(x, base - h * mask);
    }
    c.lineTo(W, WATER_Y);
    c.fill();
  }
  paintLandmarks(c, storm);
  const sg = c.createLinearGradient(0, 284, 0, WATER_Y);
  sg.addColorStop(0, P.seaFar);
  sg.addColorStop(1, P.sea);
  c.fillStyle = sg;
  c.fillRect(0, 292, W, WATER_Y - 292);
  // Sun glitter on the far sea.
  if (!storm) {
    for (let i = 0; i < 120; i++) {
      c.fillStyle = `rgba(255,246,210,${0.15 + hash(i) * 0.5})`;
      c.fillRect(840 + hash(i * 1.3) * 280, 294 + hash(i * 2.9) * 22, 6 + hash(i * 5) * 18, 1.4);
    }
  }
}

function paintSea(c, region, P) {
  const g = c.createLinearGradient(0, WATER_Y, 0, H);
  P.water.forEach((col, i) => g.addColorStop(i / (P.water.length - 1), col));
  c.fillStyle = g;
  c.fillRect(0, WATER_Y - 6, W, H - WATER_Y + 6);
  // Light fall-off to the left behind the boat and a darker pool far right: depth feels volumetric.
  const v = c.createRadialGradient(W * 0.7, WATER_Y, 80, W * 0.7, WATER_Y + 200, 900);
  v.addColorStop(0, 'rgba(255,255,255,0.10)');
  v.addColorStop(1, 'rgba(0,0,20,0.35)');
  c.fillStyle = v;
  c.fillRect(0, WATER_Y, W, H - WATER_Y);
  // Distant terraces and pillars sink into blue haze.
  const storm = region.id === 'drop';
  for (let layer = 0; layer < 3; layer++) {
    const haze = 0.16 + layer * 0.12;
    c.fillStyle = storm ? `rgba(8,26,46,${haze + 0.2})` : `rgba(10,70,110,${haze})`;
    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) {
      const y = WATER_Y + region.maxDepth * region.pxPerM * (0.62 - layer * 0.08) - Math.abs(Math.sin(x * 0.006 + layer * 2)) * 40 - hash(Math.floor(x / 90) + layer) * 40;
      c.lineTo(x, y);
    }
    c.lineTo(W, H);
    c.fill();
  }
  if (storm) ruins(c, region, true);
  if (region.id === 'abyss') paintVentCity(c);
  // Painterly brush flecks over the whole water body.
  for (let i = 0; i < 700; i++) {
    const x = hash(i) * W, y = WATER_Y + hash(i * 1.7) * (H - WATER_Y);
    c.strokeStyle = `rgba(${hash(i * 3) > 0.5 ? '255,255,255' : '0,20,50'},${0.02 + hash(i * 5) * 0.035})`;
    c.lineWidth = 2 + hash(i * 9) * 5;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 14 + hash(i * 11) * 40, y + hash(i * 13) * 4 - 2);
    c.stroke();
  }
}

// Drowned stone arches and columns on the Drop's shelf.
function ruins(c, region, far) {
  for (let i = 0; i < 6; i++) {
    const x = 380 + i * 150 + hash(i * 4) * 40;
    const baseY = WATER_Y + region.maxDepth * region.pxPerM * (far ? 0.55 : 0.7);
    const h = 90 + hash(i * 2) * 110;
    c.fillStyle = far ? 'rgba(14,38,62,0.85)' : '#1b2a3a';
    c.fillRect(x, baseY - h, 26, h + 200);
    c.fillRect(x - 6, baseY - h - 8, 38, 12);
    if (i % 2 === 0) {
      c.beginPath();
      c.arc(x + 70, baseY - h + 20, 44, Math.PI, 0);
      c.lineWidth = 22;
      c.strokeStyle = c.fillStyle;
      c.stroke();
      c.fillRect(x + 114, baseY - h + 20, 26, h + 200);
    }
  }
}

function paintFloor(c, region, P, path) {
  const floorTop = WATER_Y + 3 * region.pxPerM;
  for (let layer = 3; layer >= 0; layer--) {
    // Far terraces first, shifted up and blue-tinted; the nearest is the real, playable floor line.
    c.save();
    c.translate(0, -layer * 26 * (region.id === 'drop' ? 1.2 : 1));
    c.globalAlpha = layer === 0 ? 1 : 0.55 - layer * 0.1;
    const g = c.createLinearGradient(0, floorTop, 0, H);
    g.addColorStop(0, P.sand[0]);
    g.addColorStop(0.35, P.sand[1]);
    g.addColorStop(1, P.sand[2]);
    c.fillStyle = g;
    c.fill(path);
    c.restore();
    if (layer > 0) {
      c.fillStyle = `rgba(8,60,100,${0.35 - layer * 0.05})`;
      c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'destination-over';
      c.globalCompositeOperation = 'source-over';
    }
  }
  c.save();
  c.clip(path);
  // Strata and sediment strokes for painterly terraces.
  for (let i = 0; i < 380; i++) {
    const x = hash(i) * W, y = WATER_Y + 60 + hash(i * 2.3) * (H - WATER_Y);
    c.strokeStyle = `rgba(${hash(i * 4) > 0.5 ? '255,240,200' : '40,30,20'},${0.04 + hash(i * 8) * 0.07})`;
    c.lineWidth = 1 + hash(i * 6) * 4;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 30, y - 4 + hash(i) * 8, x + 40 + hash(i * 3) * 50, y + hash(i * 9) * 6 - 3);
    c.stroke();
  }
  // Shadow where the terraces step down.
  const sh = c.createLinearGradient(0, WATER_Y, 0, H);
  sh.addColorStop(0, 'rgba(0,30,60,0)');
  sh.addColorStop(1, 'rgba(0,10,30,0.55)');
  c.fillStyle = sh;
  c.fillRect(0, WATER_Y, W, H - WATER_Y);
  c.restore();
  // Rim light along the top of the floor.
  c.save();
  c.strokeStyle = region.id === 'drop' ? 'rgba(150,230,225,0.5)' : 'rgba(255,240,190,0.65)';
  c.lineWidth = 2.5;
  c.stroke(path);
  c.restore();
  // Coral, rocks and sponges placed on the floor line; hash decides species and size, so each region differs.
  for (let i = 0; i < (region.id === 'drop' ? 20 : 34); i++) {
    const x = 20 + hash(i * 1.9 + region.pxPerM) * (W - 40);
    if (x > BOAT_X - 50 && x < BOAT_X + 70 && region.id === 'shoals') continue;
    const wx = Math.max(0, (x - BOAT_X) / PX_PER_M_X);
    const y = WATER_Y + (floorAt(region, wx) - (x < BOAT_X ? (BOAT_X - x) * 0.05 : 0)) * region.pxPerM + 3;
    const kind = Math.floor(hash(i * 5.1) * 5);
    const s = 0.7 + hash(i * 3.7) * 0.9;
    const col = P.coral[Math.floor(hash(i * 2.2) * P.coral.length)];
    if (region.id === 'drop') {
      if (kind < 2) boulder(c, x, y, 30 * s, i);
      else if (kind < 4) glowFan(c, x, y, 52 * s, col, i);
      else branching(c, x, y, 46 * s, col, i);
    } else if (kind === 0) branching(c, x, y, 62 * s, col, i);
    else if (kind === 1) brain(c, x, y, 28 * s, col, i);
    else if (kind === 2) fanCoral(c, x, y, 54 * s, col, i);
    else if (kind === 3) tubes(c, x, y, 40 * s, col, i);
    else boulder(c, x, y, 26 * s, i);
  }
}

function branching(c, x, y, len, col, seed) {
  const rec = (px, py, ang, l, d) => {
    if (d > 4 || l < 4) return;
    const nx = px + Math.cos(ang) * l, ny = py + Math.sin(ang) * l;
    c.strokeStyle = col;
    c.lineWidth = Math.max(1.5, l * 0.22);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(nx, ny);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.28)';
    c.lineWidth = Math.max(1, l * 0.07);
    c.beginPath();
    c.moveTo(px - 1, py);
    c.lineTo(nx - 1, ny);
    c.stroke();
    const sp = 0.45 + hash(seed + d * 3.3) * 0.4;
    rec(nx, ny, ang - sp, l * 0.72, d + 1);
    rec(nx, ny, ang + sp, l * 0.72, d + 1);
  };
  for (let k = -1; k <= 1; k++) rec(x + k * len * 0.18, y, -Math.PI / 2 + k * 0.35, len * 0.5, 0);
}

function brain(c, x, y, r, col, seed) {
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.6, 2, x, y - r * 0.3, r * 1.3);
  g.addColorStop(0, '#fff4d0');
  g.addColorStop(0.3, col);
  g.addColorStop(1, 'rgba(60,20,50,0.9)');
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(x, y, r * 1.2, r * 0.85, 0, Math.PI, 0);
  c.fill();
  c.strokeStyle = 'rgba(70,20,40,0.3)';
  c.lineWidth = 1.5;
  for (let k = 0; k < 5; k++) {
    c.beginPath();
    c.arc(x + (k - 2) * r * 0.4, y - r * 0.25 - hash(seed + k) * r * 0.3, r * 0.3, 0.2, 3);
    c.stroke();
  }
}

function fanCoral(c, x, y, h, col, seed) {
  c.strokeStyle = col;
  c.lineWidth = 1.4;
  for (let k = -9; k <= 9; k++) {
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + k * 3, y - h * 0.6, x + k * 5.5 + Math.sin(seed) * 6, y - h * (0.85 - Math.abs(k) * 0.015));
    c.stroke();
  }
  c.strokeStyle = 'rgba(255,255,255,0.3)';
  c.beginPath();
  c.arc(x, y - h * 0.62, h * 0.38, Math.PI * 1.1, Math.PI * 1.9);
  c.stroke();
}

function tubes(c, x, y, h, col, seed) {
  for (let k = 0; k < 5; k++) {
    const hh = h * (0.5 + hash(seed + k) * 0.6), xx = x + (k - 2) * 8;
    c.fillStyle = col;
    c.beginPath();
    c.roundRect(xx - 4, y - hh, 9, hh, 4);
    c.fill();
    c.fillStyle = 'rgba(30,5,30,0.7)';
    c.beginPath();
    c.ellipse(xx, y - hh + 1, 3.5, 2, 0, 0, 6.28);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.3)';
    c.fillRect(xx - 3, y - hh + 3, 1.6, hh - 4);
  }
}

function boulder(c, x, y, r, seed) {
  const g = c.createLinearGradient(x - r, y - r, x + r, y);
  g.addColorStop(0, '#8d9aa0');
  g.addColorStop(0.5, '#4b5a63');
  g.addColorStop(1, '#222e38');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x - r * 1.3, y + 4);
  c.lineTo(x - r * 0.9, y - r * 0.7 - hash(seed) * 6);
  c.lineTo(x - r * 0.1, y - r * 1.1);
  c.lineTo(x + r * 0.7, y - r * 0.8);
  c.lineTo(x + r * 1.4, y + 4);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.14)';
  c.beginPath();
  c.moveTo(x - r * 0.9, y - r * 0.7);
  c.lineTo(x - r * 0.1, y - r * 1.1);
  c.lineTo(x - r * 0.2, y - r * 0.6);
  c.fill();
}

// Bioluminescent sea fan for the Drop: dark body with a glowing rim.
function glowFan(c, x, y, h, col, seed) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = col;
  c.shadowColor = col;
  c.shadowBlur = 12;
  c.lineWidth = 1.6;
  for (let k = -6; k <= 6; k++) {
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + k * 3, y - h * 0.5, x + k * 6 + Math.sin(seed) * 4, y - h * 0.9);
    c.stroke();
  }
  c.restore();
}

/** Dynamic water surface wave height at screen x. */
export const waveY = (x, t, amp) => Math.sin(x * 0.02 + t * 1.3) * amp * 0.55 + Math.sin(x * 0.053 - t * 1.9) * amp * 0.35 + Math.sin(x * 0.009 + t * 0.6) * amp * 0.6;

let causticTile = null;
export function caustics() {
  if (causticTile) return causticTile;
  const S = 256, l = makeLayer(S, S), img = l.x.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = (x / S) * 6.283, v = (y / S) * 6.283;
    const a = Math.sin(u * 2 + Math.sin(v * 3) * 1.3) + Math.sin(v * 2 + Math.sin(u * 2) * 1.5) + Math.sin((u + v) * 3 + Math.sin(u - v) * 1.1);
    const k = Math.max(0, 1 - Math.abs(a) * 0.9) ** 3;
    const i = (y * S + x) * 4;
    img.data[i] = 255; img.data[i + 1] = 255; img.data[i + 2] = 230; img.data[i + 3] = Math.floor(k * 255);
  }
  l.x.putImageData(img, 0, 0);
  return (causticTile = l.c);
}

export function drawWaterLayers(ctx, region, t, calm) {
  const P = PAL[region.id];
  const B = backdrop(region);
  ctx.drawImage(B.sky, 0, 0);
  ctx.drawImage(B.sea, 0, 0);
  // Slow-moving far fish shoals and drifting plankton add life in the haze.
  ctx.fillStyle = 'rgba(200,240,255,0.5)';
  for (let i = 0; i < 40; i++) {
    const x = (hash(i * 1.3) * W + t * (6 + hash(i) * 8)) % W, y = WATER_Y + 40 + hash(i * 3.7) * (H - WATER_Y - 120) + Math.sin(t * 0.5 + i) * 6;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  drawRays(ctx, region, P, t);
  ctx.drawImage(B.floor, 0, 0);
  // Depth: the sand sinks into teal shadow the farther it lies below the surface and from the boat.
  ctx.save();
  ctx.clip(B.floorPath);
  const dg = ctx.createLinearGradient(0, WATER_Y, 0, H);
  dg.addColorStop(0, region.id === 'drop' ? 'rgba(4,22,40,0.30)' : 'rgba(10,70,92,0.22)');
  dg.addColorStop(0.55, region.id === 'drop' ? 'rgba(3,16,32,0.70)' : 'rgba(7,40,66,0.66)');
  dg.addColorStop(1, 'rgba(2,10,22,0.9)');
  ctx.fillStyle = dg;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  ctx.restore();
  drawCaustics(ctx, region, B, t);
  if (region.id === 'abyss') drawVentLight(ctx, t);
  void calm;
}

function drawRays(ctx, region, P, t) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const n = region.id === 'drop' ? 4 : 7;
  for (let i = 0; i < n; i++) {
    const cx = 330 + i * (W / n) * 0.95 + Math.sin(t * 0.18 + i * 1.7) * 36;
    const len = 520 + hash(i * 5) * 180, w0 = 14 + hash(i * 3) * 18, w1 = w0 * 4.5, sl = -90 - hash(i) * 40;
    const a = (P.rayAmt * (0.6 + 0.4 * Math.sin(t * 0.4 + i * 2.3)));
    const g = ctx.createLinearGradient(cx, WATER_Y, cx + sl, WATER_Y + len);
    g.addColorStop(0, `${P.ray}${a})`);
    g.addColorStop(1, `${P.ray}0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - w0, WATER_Y);
    ctx.lineTo(cx + w0, WATER_Y);
    ctx.lineTo(cx + sl + w1, WATER_Y + len);
    ctx.lineTo(cx + sl - w1, WATER_Y + len);
    ctx.fill();
  }
  ctx.restore();
}

let causticLayer = null;
function drawCaustics(ctx, region, B, t) {
  const tile = caustics();
  causticLayer ??= makeLayer();
  const c = causticLayer.x;
  c.clearRect(0, 0, W, H);
  c.globalCompositeOperation = 'source-over';
  c.save();
  c.clip(B.floorPath);
  // Two drifting fine tiles interfere; clipped to the floor so terraces catch the light.
  for (const [sc, dx, dy, a] of [[0.62, 14, 6, 0.26], [0.95, -9, 4, 0.18]]) {
    c.save();
    c.globalAlpha = a;
    c.translate((t * dx) % 256, (t * dy) % 256);
    c.scale(sc, sc * 0.7);
    c.fillStyle = c.createPattern(tile, 'repeat');
    c.fillRect(-256, -256, W / sc + 512, H / (sc * 0.7) + 512);
    c.restore();
  }
  c.restore();
  const fade = c.createLinearGradient(0, WATER_Y, 0, H);
  fade.addColorStop(0, region.id === 'drop' ? 'rgba(120,220,220,0.5)' : 'rgba(255,244,200,0.8)');
  fade.addColorStop(1, 'rgba(255,250,210,0)');
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = fade;
  c.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(causticLayer.c, 0, 0);
  ctx.restore();
}

/** Waving kelp: drawn per frame as tapered bezier ribbons that sway with the current. */
export function drawKelp(ctx, region, t, front) {
  const P = PAL[region.id];
  region.kelp.forEach(([a, b], bed) => {
    const count = Math.round((b - a) * 0.55);
    for (let i = 0; i < count; i++) {
      const wx = a + (i / count) * (b - a) + hash(bed * 40 + i) * 1.2;
      const isFront = hash(i * 3.1 + bed) > 0.6;
      if (isFront !== front) continue;
      const x = BOAT_X + wx * PX_PER_M_X;
      const y = WATER_Y + floorAt(region, wx) * region.pxPerM + 4;
      const h = (isFront ? 130 : 95) + hash(i * 7 + bed) * 80;
      const col = P.kelp[i % 3];
      const ph = t * 0.9 + i * 0.8;
      ctx.beginPath();
      ctx.moveTo(x - 4, y);
      const sx1 = Math.sin(ph) * 14 + region.current * 14, sx2 = Math.sin(ph + 1.2) * 24 + region.current * 30;
      ctx.bezierCurveTo(x - 6 + sx1 * 0.4, y - h * 0.35, x + sx1, y - h * 0.65, x + sx2, y - h);
      ctx.bezierCurveTo(x + sx1 + 7, y - h * 0.6, x + 8 + sx1 * 0.4, y - h * 0.3, x + 5, y);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.globalAlpha = isFront ? 0.95 : 0.7;
      ctx.fill();
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = '#d6ffb0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + sx1 * 0.4, y - h * 0.35, x + sx1, y - h * 0.65, x + sx2, y - h);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  });
}

/** Wavy surface, refraction bands below it and the rim of the cut-away. */
export function drawSurface(ctx, region, t, lureShade) {
  const P = PAL[region.id];
  const amp = P.wave;
  ctx.save();
  // Sky-coloured crest wedge hides the flat top of the cached water; waves modulate the boundary.
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y - 12);
  ctx.lineTo(W, WATER_Y - 12);
  for (let x = W; x >= 0; x -= 8) ctx.lineTo(x, WATER_Y + waveY(x, t, amp));
  ctx.closePath();
  const g = ctx.createLinearGradient(0, WATER_Y - 12, 0, WATER_Y + 4);
  g.addColorStop(0, P.sea);
  g.addColorStop(1, P.water[0]);
  ctx.fillStyle = g;
  ctx.fill();
  // Refraction bands: translucent streaks whose offset shifts with depth, as if the sky bends through the surface.
  ctx.globalCompositeOperation = 'lighter';
  for (let b = 0; b < 6; b++) {
    const y0 = WATER_Y + 6 + b * 11;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 10) {
      const y = y0 + Math.sin(x * 0.03 + t * (1.4 + b * 0.15) + b) * (2 + b * 0.7);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(230,255,255,${0.13 - b * 0.016})`;
    ctx.lineWidth = 3 + b * 0.6;
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  // Bright meniscus with foam crests.
  ctx.beginPath();
  for (let x = 0; x <= W; x += 6) {
    const y = WATER_Y + waveY(x, t, amp);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = region.id === 'drop' ? 'rgba(200,240,240,0.8)' : 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let x = 0; x < W; x += 24) {
    const y = WATER_Y + waveY(x, t, amp);
    if (Math.sin(x * 0.07 + t) > 0.55) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.ellipse(x, y - 1, 9, 2, 0, 0, 6.28);
      ctx.fill();
    }
  }
  // Wind breaks the reflected sun into individual facets instead of evenly spaced bands.
  for (let i=0; i<56; i++) {
    const k=hash(i*4.17), d=hash(i*7.57);
    const x=(region.id==='drop'?830:977)+(k-.5)*(54+d*196);
    const y=WATER_Y-16+d*46+Math.sin(t*.93+i*1.59)*2.3;
    const shimmer=.07+.24*Math.max(0,Math.sin(t*(.65+k)+i*6.1));
    ctx.strokeStyle=`rgba(${region.id==='drop'?'193,208,229':'255,228,178'},${shimmer*(1-d*.48)})`;
    ctx.lineWidth=.8+d*1.2;
    ctx.beginPath();
    ctx.moveTo(x-6*d,y);
    ctx.quadraticCurveTo(x+9,y-1.1,x+8+d*22,y);
    ctx.stroke();
  }
  void lureShade;
  ctx.restore();
}

/** Rain for the Stormgate Drop, plus a rare lightning wash tied to the clock. */
export function drawWeather(ctx, region, t) {
  if (region.id !== 'drop') return;
  ctx.save();
  ctx.strokeStyle = 'rgba(190,215,230,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = (hash(i) * (W + 200) - t * 90 + W * 2) % (W + 200), y = ((hash(i * 2.3) * 320 + t * 520) % 320);
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 20);
  }
  ctx.stroke();
  const flash = Math.max(0, Math.sin(t * 0.37) - 0.985) * 40;
  if (flash > 0) {
    ctx.fillStyle = `rgba(210,230,255,${flash * 0.35})`;
    ctx.fillRect(0, 0, W, WATER_Y);
  }
  ctx.restore();
}
