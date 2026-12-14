// Procedural, articulated fish: a spine of linked segments carries the body outline, wagging tail, ray fins and species details.
// drawFish consumes only a pose; the simulation never reads anything drawn here.
import { drawMonarch } from './sanctuary.js';
import { drawSeriph } from './seriph.js';
import { clamp } from '../sim/rng.js';

const N = 14; // spine segments

// Per-species look. len = pixels at the species' mid weight; prof = half-height by position (head -> tail root), as fraction of len.
const LOOK = {
  silverling: { len: 40, prof: [[0, 0.02], [0.1, 0.1], [0.4, 0.15], [0.75, 0.08], [1, 0.04]], top: '#9fb7c4', belly: '#f2f6f4', fin: 'rgba(210,225,235,0.8)', tail: 'fork', tailLen: 0.26, dorsal: [0.38, 0.14, 0.12], eye: 0.045, stripe: '#4d6f88' },
  coralParrot: { len: 72, prof: [[0, 0.05], [0.12, 0.2], [0.4, 0.25], [0.75, 0.16], [1, 0.06]], top: '#17a99b', belly: '#f08aa6', fin: '#ff9f5c', tail: 'round', tailLen: 0.2, dorsal: [0.2, 0.62, 0.17], eye: 0.04, beak: true, scale: '#ffe27a' },
  kelpGrouper: { len: 124, prof: [[0, 0.04], [0.08, 0.16], [0.35, 0.22], [0.7, 0.17], [1, 0.07]], top: '#6a7c3e', belly: '#c9b673', fin: '#5a6a35', tail: 'round', tailLen: 0.2, dorsal: [0.2, 0.7, 0.14], eye: 0.03, mottle: '#3d4a24', bigMouth: true },
  sandSkate: { len: 150, prof: [[0, 0.02], [0.2, 0.08], [0.45, 0.1], [0.85, 0.04], [1, 0.01]], top: '#c7a46c', belly: '#efe0b8', fin: '#b99358', tail: 'whip', tailLen: 0.5, dorsal: null, eye: 0.02, wing: true, mottle: '#8a6a3a' },
  needleBarracuda: { len: 162, prof: [[0, 0.01], [0.06, 0.04], [0.3, 0.07], [0.7, 0.06], [1, 0.025]], top: '#5f7f8c', belly: '#e4eef0', fin: '#8fa9b3', tail: 'fork', tailLen: 0.14, dorsal: [0.62, 0.2, 0.09], eye: 0.016, jaw: true, stripe: '#31454e' },
  skipjack: { len: 138, prof: [[0, 0.02], [0.14, 0.12], [0.4, 0.18], [0.78, 0.09], [1, 0.03]], top: '#1d3f66', belly: '#d9e6ec', fin: '#27537f', tail: 'lunate', tailLen: 0.2, dorsal: [0.34, 0.2, 0.1], eye: 0.025, bands: '#0e2a46', finlets: true },
  lanternAngler: { len: 112, prof: [[0, 0.05], [0.12, 0.3], [0.38, 0.38], [0.7, 0.22], [1, 0.05]], top: '#3a2f55', belly: '#7a6aa6', fin: '#53437d', tail: 'round', tailLen: 0.2, dorsal: [0.4, 0.4, 0.2], eye: 0.04, lantern: true, bigMouth: true },
  glassMinnow: { len:54, prof:[[0,.028],[.14,.18],[.4,.20],[.73,.07],[1,.026]], top:'#50ab9d', belly:'#e0fbf2', fin:'#a9eed7b0', tail:'fork', tailLen:.28, dorsal:[.47,.18,.14], eye:.041, stripe:'#5463a1' },
  ribbonEel: { len:181, prof:[[0,.055],[.1,.068],[.44,.045],[.82,.027],[1,.003]], top:'#6556a9', belly:'#e9b1d1', fin:'#d68cbc', tail:'whip', tailLen:.21, dorsal:[.18,.15,.75], eye:.024, stripe:'#d3aff0', ribbon:true },
  roseBatfish: { len:104, prof:[[0,.025],[.12,.26],[.4,.42],[.67,.23],[1,.055]], top:'#a6436d', belly:'#ffd09b', fin:'#dd7e69', tail:'round', tailLen:.18, dorsal:[.24,.42,.21], eye:.045, scale:'#ffd191' },
  ventSturgeon: { len:169, prof:[[0,.017],[.21,.1],[.42,.16],[.72,.115],[1,.039]], top:'#47738a', belly:'#c7d9c4', fin:'#426b79', tail:'lunate', tailLen:.22, dorsal:[.62,.26,.14], eye:.023, mottle:'#8cd0bc', finlets:true },
  dawnMackerel: { len:82, prof:[[0,.024],[.14,.098],[.48,.145],[.83,.063],[1,.028]], top:'#317aab', belly:'#f7e5b5', fin:'#9cd5ba', tail:'lunate', tailLen:.3, dorsal:[.2,.23,.20], eye:.034, bands:'#285b72', finlets:true },
  pagodaLionfish: { len:91, prof:[[0,.041],[.18,.25],[.44,.295],[.72,.12],[1,.046]], top:'#cd634e', belly:'#ffe0bf', fin:'#f5ac8f', tail:'round', tailLen:.31, dorsal:[.15,.95,.51], eye:.043, bands:'#7d254d', lion:true },
  lanternSole: { len:125, prof:[[0,.026],[.18,.23],[.5,.29],[.83,.19],[1,.035]], top:'#883f55', belly:'#f1a689', fin:'#c87079', tail:'whip', tailLen:.21, dorsal:[.04,.17,.77], eye:.024, mottle:'#ffeabb' },
  abyssalMonarch: { len:385, prof:[[0,.019],[.11,.075],[.32,.113],[.66,.063],[1,.009]], legend:true, monarch:true },
  seriphLeviathan: { len: 462, prof: [[0, 0.034], [0.08, 0.082], [0.28, 0.17], [0.55, 0.134], [0.82, 0.07], [1, 0.022]], top: '#6b4b12', belly: '#f1c65c', fin: '#d9a63c', legend: true },
};
export const lookOf = (id) => LOOK[id];

const prof = (L, t) => {
  const p = L.prof;
  for (let i = 1; i < p.length; i++) {
    if (t <= p[i][0]) {
      const k = (t - p[i - 1][0]) / (p[i][0] - p[i - 1][0] || 1);
      return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k;
    }
  }
  return p[p.length - 1][1];
};

/** Pixel length for a catch: grows with the cube root of weight inside the species' range. */
export const fishLen = (sp, kg) => {
  const L = LOOK[sp.id];
  const mid = (sp.kg[0] + sp.kg[1]) / 2;
  return L.len * clamp(Math.cbrt(kg / mid), 0.7, 1.35);
};

/**
 * pose: { x, y, face(+1 right), len, ph (swim phase), amp (wag 0..1), pitch (rad), bend (body curl, -1..1), fl (hook flash), glow, mouth }
 */
export function drawFish(ctx, sp, pose) {
  const L = LOOK[sp.id];
  const len = pose.len;
  const amp = pose.amp ?? 0.4;
  const ph = pose.ph;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const w = Math.sin(ph - t * 3.4) * amp * len * 0.092 * (t * t * 1.35);
    const ribbon = L.ribbon ? Math.sin(ph * .9 - t * 5.8) * len * t * .095 : 0;
    const c = (pose.bend ?? 0) * len * 0.22 * Math.sin(t * Math.PI * 0.9) * t;
    pts.push({ x: -t * len, y: w + c + ribbon, h: prof(L, t) * len });
  }
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.pitch ?? 0);
  ctx.scale(pose.face, 1);

  if (L.legend) {
    if (L.monarch) drawMonarch(ctx, pts, pose);
    else drawSeriph(ctx, pts, pose);
    ctx.restore();
    return;
  }

  if (L.lantern) lantern(ctx, pts, len, ph, pose);
  fins(ctx, L, pts, len, ph, pose, true);

  // Body outline: upper edge head -> tail, lower edge back.
  const up = pts.map((p) => ({ x: p.x, y: p.y - p.h }));
  const lo = pts.map((p) => ({ x: p.x, y: p.y + p.h * (L.wing ? 1 : 0.9) }));
  const body = new Path2D();
  body.moveTo(0, pts[0].y);
  smoothEdge(body, up);
  tail(ctx, body, L, pts, len, ph, pose, up, lo);
  smoothEdge(body, [...lo].reverse());
  body.closePath();

  const height = Math.max(...pts.map(p => p.h));
  const g = ctx.createLinearGradient(0, -height, 0, height);
  g.addColorStop(0, mix(L.top, '#102b3d', 0.58));
  g.addColorStop(0.27, L.top);
  g.addColorStop(0.53, mix(L.top, L.belly, 0.58));
  g.addColorStop(0.78, L.belly);
  g.addColorStop(1, mix(L.belly, '#244452', 0.45));
  ctx.fillStyle = g;
  ctx.fill(body);
  ctx.save();
  ctx.clip(body);
  surfaceDetail(ctx, L, pts, len);
  const sheen = ctx.createLinearGradient(0, -height * .65, 0, height * .2);
  sheen.addColorStop(0, 'rgba(225,255,247,0)');
  sheen.addColorStop(.47, 'rgba(232,254,248,.44)');
  sheen.addColorStop(1, 'rgba(225,255,247,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-len, -height*.65, len, height*.85);
  // Top highlight and belly shade give the body volume.
  const hg = ctx.createLinearGradient(0, -len * 0.3, 0, len * 0.3);
  hg.addColorStop(0, 'rgba(255,255,255,0.28)');
  hg.addColorStop(0.35, 'rgba(255,255,255,0)');
  hg.addColorStop(0.8, 'rgba(0,10,30,0)');
  hg.addColorStop(1, 'rgba(0,10,30,0.28)');
  ctx.fillStyle = hg;
  ctx.fillRect(-len * 1.4, -len * 0.5, len * 1.6, len);
  if (pose.fl > 0) {
    ctx.fillStyle = `rgba(255,255,255,${pose.fl * 0.5})`;
    ctx.fillRect(-len * 1.4, -len * 0.5, len * 1.6, len);
  }
  ctx.restore();
  ctx.lineWidth = Math.max(1, len * 0.008);
  ctx.strokeStyle = 'rgba(10,25,40,0.45)';
  ctx.stroke(body);

  head(ctx, L, pts, len, pose);
  fins(ctx, L, pts, len, ph, pose, false);
  ctx.restore();
}

function smoothEdge(path, edge) {
  path.lineTo(edge[0].x, edge[0].y);
  for (let i = 0; i < edge.length - 1; i++) {
    const a = edge[i], b = edge[i + 1];
    path.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
  }
  path.lineTo(edge.at(-1).x, edge.at(-1).y);
}

export function hookPoint(sp, pose) {
  const lip = LOOK[sp.id].jaw ? pose.len * .03 : 0;
  return {
    x: pose.x + Math.cos(pose.pitch) * pose.face * lip,
    y: pose.y + Math.sin(pose.pitch) * pose.face * lip,
  };
}

function mix(a, b, k) {
  const pa = hex(a), pb = hex(b);
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * k)).join(',')})`;
}
function hex(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function tail(ctx, body, L, pts, len, ph, pose, up, lo) {
  const e = pts[N];
  const tl = L.tailLen * len;
  const sw = Math.sin(ph - 3.4) * (pose.amp ?? 0.4) * len * 0.1; // tail swings further than the body
  const x0 = e.x, y0 = e.y;
  if (L.tail === 'fork' || L.tail === 'lunate') {
    const spread = L.tail === 'lunate' ? 0.5 : 0.36;
    body.lineTo(x0 - tl * 0.45, y0 + sw - tl * spread * 0.6);
    body.lineTo(x0 - tl, y0 + sw * 1.4 - tl * spread);
    body.lineTo(x0 - tl * 0.62, y0 + sw * 1.1);
    body.lineTo(x0 - tl, y0 + sw * 1.4 + tl * spread);
    body.lineTo(x0 - tl * 0.45, y0 + sw + tl * spread * 0.6);
  } else if (L.tail === 'round') {
    body.quadraticCurveTo(x0 - tl * 0.7, y0 + sw - tl * 0.5, x0 - tl, y0 + sw * 1.2 - tl * 0.35);
    body.quadraticCurveTo(x0 - tl * 1.15, y0 + sw * 1.3, x0 - tl, y0 + sw * 1.2 + tl * 0.35);
    body.quadraticCurveTo(x0 - tl * 0.7, y0 + sw + tl * 0.5, x0, y0);
  } else if (L.tail === 'whip') {
    body.quadraticCurveTo(x0 - tl * 0.5, y0 + sw * 0.6, x0 - tl, y0 + sw * 2);
    body.quadraticCurveTo(x0 - tl * 0.5, y0 + sw * 0.6 + 2, x0, y0 + 2);
  }
}

function fins(ctx, L, pts, len, ph, pose, behind) {
  const col = L.fin;
  ctx.fillStyle = col;
  ctx.strokeStyle = 'rgba(10,25,40,0.35)';
  ctx.lineWidth = 1;
  if (behind) {
    // Dorsal ray fin (and pelvic) sit behind the body so the body overlaps their roots.
    if (L.dorsal) {
      const [t0, hh, w] = L.dorsal;
      const i0 = Math.round(t0 * N), i1 = Math.round(Math.min(1, t0 + w) * N);
      const a = pts[i0], b = pts[i1];
      const ph2 = Math.sin(ph * 0.7) * len * 0.015;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - a.h);
      ctx.quadraticCurveTo((a.x + b.x) / 2 + len * 0.04 + ph2, Math.min(a.y, b.y) - a.h - len * hh * 0.45, b.x, b.y - b.h);
      ctx.closePath();
      ctx.fill();
      rays(ctx, a.x, a.y - a.h, b.x, b.y - b.h, (a.x + b.x) / 2 + len * 0.04, Math.min(a.y, b.y) - a.h - len * hh * 0.45, 6);
    }
    if (L.lion) {
      for (let i=0;i<9;i++) {
        const a=pts[Math.round((.13+i*.066)*N)];
        const fan=(1-Math.abs(i-3)/9)*len*.33;
        ctx.strokeStyle=i%2?'#ffe0a9be':'#ff977ba0';
        ctx.lineWidth=1.45;
        ctx.beginPath();
        ctx.moveTo(a.x,a.y-a.h);
        ctx.quadraticCurveTo(a.x-len*.08,a.y-a.h-fan*.65,a.x-len*.155,a.y-a.h-fan);
        ctx.stroke();
      }
    }
    if (L.finlets) {
      ctx.fillStyle = '#e8cf4b';
      for (let k = 0; k < 5; k++) {
        const p = pts[Math.round((0.72 + k * 0.045) * N)];
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - p.h);
        ctx.lineTo(p.x - len * 0.02, p.y - p.h - len * 0.035);
        ctx.lineTo(p.x - len * 0.035, p.y - p.h);
        ctx.fill();
      }
    }
    if (L.wing) return;
    // Pelvic/anal fin below the belly.
    const p = pts[Math.round(0.55 * N)];
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + p.h * 0.8);
    ctx.quadraticCurveTo(p.x - len * 0.05, p.y + p.h + len * 0.07 + Math.sin(ph) * 2, p.x - len * 0.11, p.y + p.h * 0.8);
    ctx.fill();
  } else {
    // Pectoral fin drawn in front, fanning with the swim phase.
    const p = pts[Math.round(0.2 * N)];
    const flap = Math.sin(ph * 0.9 + 1) * 0.25;
    ctx.save();
    ctx.translate(p.x, p.y + p.h * 0.25);
    if (L.wing) {
      ctx.restore();
      wings(ctx, L, pts, len, ph);
      return;
    }
    ctx.rotate(0.9 + flap);
    const fl = len * 0.14;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-fl * 0.5, -fl * 0.15, -fl, fl * 0.2);
    ctx.quadraticCurveTo(-fl * 0.5, fl * 0.55, 0, fl * 0.12);
    ctx.fillStyle = L.fin;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,200,0.35)';
    for (let k = 0; k < 5; k++) {
      ctx.beginPath();
      ctx.moveTo(-fl * 0.05, fl * 0.05 * k / 5);
      ctx.lineTo(-fl * (0.5 + k * 0.12), fl * (-0.05 + k * 0.1));
      ctx.stroke();
    }
    ctx.restore();
  }
}

function rays(ctx, x0, y0, x1, y1, cx, cy, n) {
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 0.8;
  for (let k = 1; k < n; k++) {
    const t = k / n;
    const bx = x0 + (x1 - x0) * t, by = y0 + (y1 - y0) * t;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + (cx - bx) * 0.8, by + (cy - by) * 0.8);
    ctx.stroke();
  }
}

// The Seriph's asymmetric crown: long curved dorsal rays, tallest and swept hard toward one side of the skull.
function wings(ctx, L, pts, len, ph) {
  // Fanwing skate: two broad undulating pectoral wings flare out from the disc.
  ctx.fillStyle = L.fin;
  ctx.strokeStyle = 'rgba(60,40,10,0.4)';
  const p0 = pts[Math.round(0.15 * N)], p1 = pts[Math.round(0.75 * N)];
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    const wv = Math.sin(ph * 1.2 + (s > 0 ? 0 : 1.2)) * len * 0.05;
    ctx.quadraticCurveTo((p0.x + p1.x) / 2, p0.y + s * (len * 0.2 + wv), p1.x, p1.y + s * len * 0.015);
    ctx.quadraticCurveTo((p0.x + p1.x) / 2, p0.y + s * len * 0.04, p0.x, p0.y);
    ctx.globalAlpha = 0.9;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
  }
}

function lantern(ctx, pts, len, ph, pose) {
  // Glowing lure on a flexing stalk above the head.
  const p = pts[1];
  const tx = p.x + len * 0.16, ty = p.y - p.h - len * 0.36 + Math.sin(ph * 0.9) * 3;
  ctx.strokeStyle = '#2a2142';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + 2, p.y - p.h * 0.9);
  ctx.quadraticCurveTo(p.x + len * 0.04, p.y - p.h - len * 0.3, tx, ty);
  ctx.stroke();
  const r = len * 0.2;
  const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, r);
  g.addColorStop(0, 'rgba(255,250,200,0.95)');
  g.addColorStop(0.25, 'rgba(120,255,220,0.5)');
  g.addColorStop(1, 'rgba(60,220,200,0)');
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.fillRect(tx - r, ty - r, r * 2, r * 2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#fff6c4';
  ctx.beginPath();
  ctx.arc(tx, ty, 3.2, 0, 6.28);
  ctx.fill();
}

function surfaceDetail(ctx, L, pts, len) {
  const mid = pts[Math.round(0.45 * N)];
  if (L.stripe) {
    ctx.strokeStyle = L.stripe;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = len * 0.03;
    ctx.beginPath();
    ctx.moveTo(pts[2].x, pts[2].y - pts[2].h * 0.1);
    for (let i = 3; i <= N - 1; i++) ctx.lineTo(pts[i].x, pts[i].y - pts[i].h * 0.1);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (L.bands) {
    ctx.strokeStyle = L.bands;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = len * 0.018;
    for (let k = 0; k < 6; k++) {
      const p = pts[3 + k];
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - p.h);
      ctx.lineTo(p.x - len * 0.05, p.y + p.h * 0.1);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (L.mottle) {
    ctx.fillStyle = L.mottle;
    ctx.globalAlpha = 0.45;
    for (let k = 0; k < 10; k++) {
      const p = pts[1 + (k % 11)];
      ctx.beginPath();
      ctx.ellipse(p.x - ((k * 7) % 5), p.y + Math.sin(k * 2.1) * p.h * 0.6, len * 0.035, len * 0.022, 0, 0, 6.28);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (L.scale) {
    ctx.strokeStyle = L.scale;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1;
    for (let r = 0; r < 3; r++) for (let i = 2; i < 11; i++) {
      const p = pts[i];
      ctx.beginPath();
      ctx.arc(p.x, p.y - p.h * 0.4 + r * p.h * 0.45, len * 0.025, 0.3, 2.8);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

function head(ctx, L, pts, len, pose) {
  const h0 = pts[0], h1 = pts[1], h2 = pts[2];
  // Gill arc.
  ctx.strokeStyle = 'rgba(10,25,40,0.5)';
  ctx.lineWidth = Math.max(1, len * 0.012);
  ctx.beginPath();
  ctx.arc(h2.x + len * 0.02, h2.y, h2.h * 0.8, -1.2, 1.2);
  ctx.stroke();
  // Mouth.
  const open = pose.mouth ?? 0;
  ctx.strokeStyle = 'rgba(20,10,10,0.7)';
  ctx.lineWidth = Math.max(1, len * 0.01);
  ctx.beginPath();
  const my = h0.y;
  ctx.moveTo(h0.x + (L.jaw ? len * .03 : 0), my);
  ctx.lineTo(h1.x - len * (L.bigMouth ? 0.08 : 0.04), my + open * len * 0.02 + len * 0.01);
  ctx.stroke();
  if (L.jaw) {
    ctx.fillStyle = L.belly;
    ctx.beginPath();
    ctx.moveTo(h0.x + len * 0.03, h0.y - 1);
    ctx.lineTo(h2.x, h1.y + h1.h * 0.4);
    ctx.lineTo(h1.x, h1.y + 1);
    ctx.fill();
  }
  if (L.beak) {
    ctx.fillStyle = '#f7f1d8';
    ctx.fillRect(h0.x - 2, h0.y - h1.h * 0.1, 7, h1.h * 0.6);
  }
  // Eye with a bright catchlight.
  const er = Math.max(2, len * L.eye);
  ctx.fillStyle = '#f6efe0';
  ctx.beginPath();
  ctx.arc(h1.x + len * 0.01, h1.y - h1.h * 0.25, er * 1.25, 0, 6.28);
  ctx.fill();
  ctx.fillStyle = '#10151c';
  ctx.beginPath();
  ctx.arc(h1.x + len * 0.014, h1.y - h1.h * 0.25, er * 0.78, 0, 6.28);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(h1.x + len * 0.01 + er * 0.2, h1.y - h1.h * 0.25 - er * 0.3, er * 0.25, 0, 6.28);
  ctx.fill();
}
