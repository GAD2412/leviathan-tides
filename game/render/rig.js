// The angler's side: wooden boat, fisherman, rod, line and lure. Pose is derived from the simulation phase and tension,
// so the rod bends only when the line is actually loaded and the line sags only when it is actually slack.
import { WATER_Y, BOAT_X, tipScreen, toScreen } from './space.js';
import { waveY } from './scene.js';
import { clamp, lerp } from '../sim/rng.js';
import { TIP_HEIGHT } from '../sim/data.js';

const REST = -0.1; // rod angle at rest (screen radians, y down)
const HAND = { x: 150, y: 0 }; // y set per frame from the deck
const ROD_LEN = 88;
const ease = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;

export function rodState(g, view) {
  const t = view.t;
  const bob = Math.sin(t * 1.3) * 2.2 + Math.sin(t * 2.7) * 0.8;
  const deck = WATER_Y - 28 + bob;
  let hx = HAND.x, hy = deck - 38;
  let ang = REST, lean = 0, bend = 0, vib = 0, tipTarget = null;
  const f = g.fight;
  if (g.phase === 'charge') ang = lerp(REST, -2.0, 0.25 + g.aim.power * 0.75);
  else if (g.phase === 'cast') ang = lerp(view.castFrom ?? -2, REST + 0.28, ease(g.phaseT / 0.3));
  else if (g.phase === 'ready') ang = REST - (g.aim.ang - 0.78) * 0.25;
  else if (g.phase === 'fight' && f) {
    const lift = f.air ? 0.55 : f.act?.kind === 'dive' ? -0.1 : 0.3;
    ang = REST - .42 - lift * f.r * .77;
    bend = clamp(f.r, 0, 1.25);
    lean = -.055 - bend * .32 + f.lean * .11;
    hx -= bend * 15 - f.lean * 6;
    hy -= bend * 11;
    vib = f.r > 0.7 ? (f.r - 0.7) * 3.3 : 0;
    if (f.act?.kind === 'surge') lean -= 0.04;
  } else if (g.phase === 'landing') ang = REST - 0.5;
  else if (g.phase === 'bite') ang = REST - 0.08 + Math.sin(t * 38) * 0.03;
  const tip0 = { x: hx + Math.cos(ang) * ROD_LEN, y: hy + Math.sin(ang) * ROD_LEN };
  // In steady states the tip is the simulation's tip, so the drawn line starts where the physics say it does.
  const T = tipScreen();
  let tip = g.phase === 'ready' || g.phase === 'fishing' || g.phase === 'flight' || g.phase === 'bite' ? { x: T.x, y: T.y + (g.phase === 'ready' ? (g.aim.ang - 0.78) * -6 : 0) } : tip0;
  if (g.phase === 'bite') tip = { x: tip.x + Math.sin(t * 40) * 1.2, y: tip.y + 6 + Math.sin(t * 33) * 3 };
  if (bend > 0 && g.lure) {
    const L = view.hook ?? toScreen(g.region, g.lure.x, g.lure.y);
    const dx = L.x - tip0.x, dy = L.y - tip0.y, d = Math.hypot(dx, dy) || 1;
    const mag = bend * 38 + Math.sin(t * 70) * vib * 2.4;
    tipTarget = { x: tip0.x + (dx / d) * mag * 0.9, y: tip0.y + (dy / d) * mag };
    tip = tipTarget;
  }
  return { hx, hy, ang, tip, tip0, lean, bend, deck, bob };
}

export function drawBoat(ctx, view, rs, region) {
  const bob = rs.bob, wl = WATER_Y;
  ctx.save();
  ctx.translate(0, bob * 0.5);
  if (region === 'abyss') {
    const lantern=ctx.createRadialGradient(217,wl-43,1,217,wl-43,75);
    lantern.addColorStop(0,'#ffc99175');
    lantern.addColorStop(.35,'#ffc48b36');
    lantern.addColorStop(1,'#ffc48b00');
    ctx.fillStyle=lantern;
    ctx.fillRect(142,wl-118,150,150);
  }
  // Hull shadow in the water, then planks with rim light.
  ctx.fillStyle = 'rgba(0,25,50,0.28)';
  ctx.beginPath();
  ctx.ellipse(150, wl + 34, 130, 9, 0, 0, 6.28);
  ctx.fill();
  const hull = new Path2D();
  hull.moveTo(8, wl - 26);
  hull.quadraticCurveTo(12, wl + 22, 70, wl + 30);
  hull.lineTo(228, wl + 28);
  hull.quadraticCurveTo(262, wl + 6, 272, wl - 34);
  hull.lineTo(240, wl - 26);
  hull.closePath();
  const g = ctx.createLinearGradient(0, wl - 34, 0, wl + 30);
  g.addColorStop(0, '#b4743c');
  g.addColorStop(0.45, '#7e4a26');
  g.addColorStop(1, '#3d2314');
  ctx.fillStyle = g;
  ctx.fill(hull);
  ctx.save();
  ctx.clip(hull);
  for (let i = 0; i < 6; i++) {
    ctx.strokeStyle = i % 2 ? 'rgba(30,12,4,0.45)' : 'rgba(255,214,150,0.16)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, wl - 26 + i * 10);
    ctx.quadraticCurveTo(140, wl - 20 + i * 10 + 4, 280, wl - 34 + i * 10 - 6);
    ctx.stroke();
  }
  // Curved wood grain follows each strake as it rises toward the bow.
  for (let i = 0; i < 27; i++) {
    const x = 18 + (i * 61 % 241), y = wl - 20 + (i * 17 % 47);
    ctx.strokeStyle = i % 3 === 0 ? '#f7ce9658' : '#2a151a53';
    ctx.lineWidth = i % 3 === 0 ? .85 : .65;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + 11, y + .8, x + 20, y - 3, x + 37 + i % 19, y - 4);
    ctx.stroke();
  }
  // Brass stripe and a cream gunwale.
  ctx.strokeStyle = '#d8b25e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(10, wl - 14);
  ctx.quadraticCurveTo(150, wl - 5, 266, wl - 22);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#f0e2bc';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(8, wl - 26);
  ctx.lineTo(240, wl - 26);
  ctx.lineTo(272, wl - 34);
  ctx.stroke();
  // Tackle: bucket, coiled rope, lantern, bait crate.
  ctx.fillStyle = '#41576b';
  ctx.beginPath();
  ctx.moveTo(32, wl - 26);
  ctx.lineTo(36, wl - 52);
  ctx.lineTo(62, wl - 52);
  ctx.lineTo(66, wl - 26);
  ctx.fill();
  ctx.fillStyle = '#c9d4db';
  ctx.fillRect(34, wl - 53, 30, 4);
  ctx.fillStyle = '#6a4326';
  ctx.fillRect(200, wl - 42, 30, 16);
  ctx.strokeStyle = '#2a190e';
  ctx.strokeRect(200, wl - 42, 30, 16);
  ctx.fillStyle = '#ff9f5c';
  ctx.beginPath();
  ctx.arc(208, wl - 44, 3.2, 0, 6.28);
  ctx.arc(217, wl - 45, 3, 0, 6.28);
  ctx.fill();
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.ellipse(86, wl - 31, 14, 5, 0, 0, 6.28);
  ctx.fill();
  ctx.restore();
  // Waterline foam ring around the hull.
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 6; x < 280; x += 6) {
    const y = WATER_Y + waveY(x, view.t, 3) - 1;
    if (x === 6) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function limb(ctx, a, b, c, w, col) {
  // Two-bone arm/leg: shoulder a -> hand c, elbow b.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.stroke();
}

function elbow(a, c, len, side) {
  const dx = c.x - a.x, dy = c.y - a.y;
  const d = Math.min(Math.hypot(dx, dy), len * 1.95) || 1;
  const h = Math.sqrt(Math.max(0, len * len - (d / 2) ** 2));
  return { x: a.x + dx / 2 + (-dy / d) * h * side, y: a.y + dy / 2 + (dx / d) * h * side };
}

export function drawFisher(ctx, view, rs, g) {
  const { hx, hy, ang, lean, deck } = rs;
  const fx = 138, fy = deck;
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(lean);
  // Legs braced; the stance widens under load.
  const brace = (rs.bend ?? 0) * 10;
  limb(ctx, { x: -3, y: -42 }, { x: -9 - brace * 0.3, y: -22 }, { x: -12 - brace, y: -3 }, 11, '#26344a');
  limb(ctx, { x: 6, y: -42 }, { x: 11 + brace * 0.4, y: -22 }, { x: 14 + brace * 0.5, y: -3 }, 11, '#2f3f58');
  ctx.fillStyle = '#17110e';
  ctx.beginPath();
  ctx.roundRect(-20 - brace, -8, 18, 9, 3);
  ctx.roundRect(6 + brace * 0.5, -8, 20, 9, 3);
  ctx.fill();
  // Torso: mustard oilskin with a lit shoulder edge.
  const torso = new Path2D();
  torso.moveTo(-12, -44);
  torso.quadraticCurveTo(-16, -78, -6, -92);
  torso.lineTo(10, -92);
  torso.quadraticCurveTo(18, -76, 14, -44);
  torso.closePath();
  const tg = ctx.createLinearGradient(-14, 0, 16, 0);
  tg.addColorStop(0, '#9a6d1f');
  tg.addColorStop(0.5, '#e0a93a');
  tg.addColorStop(1, '#f4cf75');
  ctx.fillStyle = tg;
  ctx.fill(torso);
  ctx.strokeStyle = 'rgba(60,35,5,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke(torso);
  ctx.save();
  ctx.clip(torso);
  ctx.strokeStyle = '#fff0b98f';
  ctx.lineWidth = 1.3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 6, -90);
    ctx.quadraticCurveTo(side * 14, -78, side * 9, -54);
    ctx.stroke();
  }
  ctx.strokeStyle = '#583d207e';
  ctx.beginPath();
  ctx.moveTo(1, -87);
  ctx.lineTo(0, -51);
  ctx.moveTo(-10, -63);
  ctx.lineTo(-3, -60);
  ctx.moveTo(4, -60);
  ctx.lineTo(12, -63);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#5a3a14';
  ctx.fillRect(-12, -52, 26, 4);
  ctx.fillStyle = '#d8b25e';
  ctx.fillRect(-1, -52, 5, 4);
  // Head, hat and face detail.
  ctx.fillStyle = '#d9a378';
  ctx.beginPath();
  ctx.arc(2, -102, 10, 0, 6.28);
  ctx.fill();
  ctx.fillStyle = '#b97e58';
  ctx.beginPath();
  ctx.arc(7, -100, 4, -1, 1.5);
  ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(6, -103, 1.4, 0, 6.28);
  ctx.fill();
  ctx.fillStyle = '#1e3350';
  ctx.beginPath();
  ctx.ellipse(1, -109, 12, 7, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#16263c';
  ctx.beginPath();
  ctx.ellipse(11, -107, 9, 2.4, 0.08, 0, 6.28);
  ctx.fill();
  ctx.fillStyle = '#d8b25e';
  ctx.beginPath();
  ctx.arc(3, -111, 2.2, 0, 6.28);
  ctx.fill();
  ctx.restore();
  // Arms reach the rod grip, in world space so the grip sits exactly on the rod.
  const sh = { x: fx + Math.cos(lean) * 3 + Math.sin(lean) * 84,
    y: fy + Math.sin(lean) * 3 - Math.cos(lean) * 84 };
  const front = { x: hx + Math.cos(ang) * 12, y: hy + Math.sin(ang) * 12 };
  const rear = { x: hx - Math.cos(ang) * 22, y: hy - Math.sin(ang) * 22 + 4 };
  limb(ctx, sh, elbow(sh, rear, 28, -1), rear, 8, '#c58f1f');
  limb(ctx, { x: sh.x + 3, y: sh.y + 1 }, elbow({ x: sh.x + 3, y: sh.y + 1 }, front, 28, -1), front, 8.5, '#e8b949');
  ctx.fillStyle = '#d9a378';
  ctx.beginPath();
  ctx.arc(front.x, front.y, 4.4, 0, 6.28);
  ctx.arc(rear.x, rear.y, 4.2, 0, 6.28);
  ctx.fill();
  void g;
}

export function drawRod(ctx, view, rs, g) {
  const { hx, hy, ang, tip0, tip } = rs;
  const base = { x: hx - Math.cos(ang) * 32, y: hy - Math.sin(ang) * 32 };
  const mid = { x: lerp(hx, tip0.x, 0.5) + (tip.x - tip0.x) * 0.25, y: lerp(hy, tip0.y, 0.5) + (tip.y - tip0.y) * 0.55 };
  // Rod body: cork handle then a tapering blank that bows toward the load.
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.strokeStyle = '#d6b27a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(base.x + 1, base.y - 1);
  ctx.lineTo(hx, hy - 1.5);
  ctx.stroke();
  const stroke = (w, col, dx = 0, dy = 0) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(hx + dx, hy + dy);
    ctx.quadraticCurveTo(mid.x + dx, mid.y + dy, tip.x + dx * 0.2, tip.y + dy * 0.2);
    ctx.stroke();
  };
  stroke(4.2, '#1d1712');
  stroke(2.6, '#8a5b2f');
  stroke(1, 'rgba(255,230,170,0.75)', 0, -1);
  // Guides: brass rings along the blank.
  ctx.fillStyle = '#d8b25e';
  for (const t of [0.35, 0.6, 0.82]) {
    const x = (1 - t) ** 2 * hx + 2 * (1 - t) * t * mid.x + t * t * tip.x;
    const y = (1 - t) ** 2 * hy + 2 * (1 - t) * t * mid.y + t * t * tip.y;
    ctx.beginPath();
    ctx.arc(x, y + 2, 1.7, 0, 6.28);
    ctx.fill();
  }
  // Reel: spools as the line pays out or in.
  ctx.save();
  ctx.translate(hx + 6, hy + 9);
  ctx.fillStyle = '#c8a24f';
  ctx.beginPath();
  ctx.arc(0, 0, 7.5, 0, 6.28);
  ctx.fill();
  ctx.strokeStyle = '#3a2a10';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.rotate(view.reelAngle);
  ctx.strokeStyle = '#3a2a10';
  for (let k = 0; k < 3; k++) {
    ctx.rotate(2.094);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(6, 0);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#e9d9a0';
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 2.2, 0, 6.28);
  ctx.fill();
  void g;
}

/** Line from rod tip to lure. Sag follows real slack; tension tints it and makes it hum. */
export function drawLine(ctx, view, rs, g) {
  if (!g.lure || g.phase === 'ready' || g.phase === 'charge' || g.phase === 'cast') return;
  const tip = rs.tip;
  const L = view.hook ?? toScreen(g.region, g.lure.x, g.lure.y);
  const f = g.fight;
  const r = f ? f.r : 0;
  const slack = f ? clamp(0.3 - r, 0, 0.3) * (f.slack > 0 ? 1.6 : 1) : g.phase === 'flight' ? 0.1 : 0.16;
  const dx = L.x - tip.x, dy = L.y - tip.y, d = Math.hypot(dx, dy);
  const sag = slack * d * 0.35 + (g.phase === 'bite' ? Math.sin(view.t * 40) * 3 : 0);
  const hum = r > 0.75 ? Math.sin(view.t * 90) * (r - 0.75) * 10 : 0;
  const cx = (tip.x + L.x) / 2, cy = (tip.y + L.y) / 2 + sag + hum;
  const col = r > 0.88 ? '#ff6a4a' : r > 0.65 ? '#ffe3a0' : '#f4f1e6';
  const path = new Path2D();
  path.moveTo(tip.x, tip.y);
  path.quadraticCurveTo(cx, cy, L.x, L.y);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(20,40,60,0.35)';
  ctx.lineWidth = 2.6;
  ctx.stroke(path);
  ctx.strokeStyle = col;
  ctx.lineWidth = r > 0.65 ? 1.9 : 1.4;
  ctx.stroke(path);
  ctx.restore();
  view.lineMid = { x: cx, y: cy };
}

export function drawLure(ctx, view, g) {
  const l = g.lure;
  if (!l || g.phase === 'fight' || g.phase === 'landing') return;
  const P = toScreen(g.region, l.x, l.y);
  const spin = view.t * 12;
  ctx.save();
  ctx.translate(P.x, P.y);
  if (l.bait === 'krill') {
    ctx.rotate(0.5 + Math.sin(view.t * 3) * 0.1);
    ctx.fillStyle = '#ff8a5c';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 3.4, 0, 0, 6.28);
    ctx.fill();
    ctx.strokeStyle = '#ffd0b0';
    ctx.lineWidth = 1;
    for (let k = -1; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 2.4, 2);
      ctx.lineTo(k * 2.4 - 1.8, 6);
      ctx.stroke();
    }
    ctx.fillStyle = '#111';
    ctx.fillRect(5, -1.6, 1.6, 1.6);
  } else if (l.bait === 'spoon') {
    ctx.rotate(Math.sin(spin) * 0.4);
    const sg = ctx.createLinearGradient(-6, -4, 6, 4);
    sg.addColorStop(0, '#fff');
    sg.addColorStop(0.5, '#b8c8d6');
    sg.addColorStop(1, '#6e8396');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7.5, 3.8, 0, 0, 6.28);
    ctx.fill();
    if (Math.sin(spin * 1.7) > 0.7) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(-2, -1.5, 3.2, 0, 6.28);
      ctx.fill();
    }
  } else if (l.bait === 'pearl') {
    const bloom = ctx.createRadialGradient(0,0,2,0,0,22);
    bloom.addColorStop(0,'#ffd5acd9'); bloom.addColorStop(1,'#f7aa5600');
    ctx.fillStyle=bloom;ctx.fillRect(-22,-22,44,44);
    ctx.fillStyle='#ffe5bc';
    ctx.beginPath();ctx.ellipse(0,0,5,6,spin*.4,0,Math.PI*2);ctx.fill();
    for(let n=0;n<3;n++){
      ctx.strokeStyle=`rgba(255,204,158,${.34-n*.10})`;
      ctx.beginPath();ctx.arc(-3-n*3,1+n*2,7+n*5,1.1,4.1);ctx.stroke();
    }
  } else {
    const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, 20);
    gl.addColorStop(0, 'rgba(230,255,200,0.95)');
    gl.addColorStop(0.3, 'rgba(120,255,200,0.4)');
    gl.addColorStop(1, 'rgba(60,255,200,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = gl;
    ctx.fillRect(-20, -20, 40, 40);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#e9ffd0';
    ctx.beginPath();
    ctx.roundRect(-3, -5, 6, 10, 3);
    ctx.fill();
  }
  ctx.restore();
}

export { TIP_HEIGHT, BOAT_X };
