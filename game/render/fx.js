// Water and impact effects. Each effect is spawned from a real simulation event (or the real fight state) and is drawn
// with its own physics: ripples expand along the surface, droplets fly ballistically, curtains fall as streaks.
import { WATER_Y, toScreen } from './space.js';
import { waveY } from './scene.js';

const MAX = 900;

export function makeFx() {
  return { ripples: [], drops: [], bubbles: [], streaks: [], wakes: [], flashes: [], shake: 0 };
}

const rnd = (a, b) => a + Math.random() * (b - a); // visual-only randomness; never touches the simulation seed

function splash(fx, sx, big, vx, kind) {
  const n = big ? 70 : kind === 'lure' ? 12 : 26;
  for (let i = 0; i < n; i++) {
    // Droplets leave in a cone leaning with the object's horizontal motion, not as a radial burst.
    const a = -Math.PI / 2 + rnd(-0.5, 0.5) + Math.max(-0.5, Math.min(0.5, (vx || 0) * 0.04));
    const sp = (big ? rnd(160, 420) : rnd(60, 180)) * (kind === 'lure' ? 0.7 : 1);
    fx.drops.push({ x: sx + rnd(-8, 8), y: WATER_Y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(0.6, 1.1), r: big ? rnd(1.5, 3.4) : rnd(1, 2) });
  }
  fx.ripples.push({ x: sx, t: 0, max: big ? 190 : 60, life: big ? 2.2 : 1.2, w: big ? 3 : 1.6 });
  fx.ripples.push({ x: sx, t: -0.18, max: big ? 120 : 36, life: big ? 1.8 : 1, w: 1.2 });
  if (big) fx.wakes.push({ x: sx, t: 0, big: true, skew: Math.sign(vx || 0) });
  if (big) fx.shake = Math.max(fx.shake, 0.5);
  for (let i = 0; i < (big ? 30 : 6); i++) fx.bubbles.push({ x: sx + rnd(-20, 20), y: WATER_Y + rnd(4, 40), vy: -rnd(20, 60), r: rnd(1.5, 4), life: rnd(1, 2.4) });
}

export function consume(fx, g, events) {
  for (const e of events) {
    if (e.type === 'splash') splash(fx, toScreen(g.region, e.x, 0).x, e.big, e.vx, e.kind);
    else if (e.type === 'nibble') fx.ripples.push({ x: toScreen(g.region, e.x, 0).x, t: 0, max: 22, life: 0.8, w: 1, sub: toScreen(g.region, e.x, e.y).y });
    else if (e.type === 'bite') {
      const p = toScreen(g.region, e.x, e.y);
      fx.flashes.push({ x: p.x, y: p.y, t: 0, life: 0.35, kind: 'bite' });
      for (let i = 0; i < 7; i++) fx.bubbles.push({ x: p.x + rnd(-6, 6), y: p.y, vy: -rnd(30, 70), r: rnd(1.5, 3), life: 1.2 });
    } else if (e.type === 'hook') {
      const p = toScreen(g.region, e.x, e.y);
      fx.flashes.push({ x: p.x, y: p.y, t: 0, life: 0.5, kind: 'hook' });
      for (let i = 0; i < 16; i++) fx.bubbles.push({ x: p.x + rnd(-10, 10), y: p.y + rnd(-6, 6), vy: -rnd(40, 110), r: rnd(1.5, 4), life: 1.5 });
    } else if (e.type === 'leap') {
      if (e.y > 0.5) fx.wakes.push({ x: toScreen(g.region, e.x, 0).x, t: 0, big: e.big });
      fx.shake = Math.max(fx.shake, e.big ? 0.8 : 0.25);
    } else if (e.type === 'armor') {
      const p = toScreen(g.region, e.x, e.y);
      fx.flashes.push({ x: p.x, y: p.y, t: 0, life: 0.6, kind: 'armor' });
      for (let i = 0; i < 18; i++) fx.drops.push({ x: p.x, y: p.y, vx: rnd(-160, 160), vy: rnd(-200, 40), life: rnd(0.3, 0.7), r: rnd(1, 2.2), gold: true, under: true });
      fx.shake = Math.max(fx.shake, 0.5);
    } else if (e.type === 'lost') {
      const p = toScreen(g.region, e.x, e.y);
      for (let i = 0; i < 12; i++) fx.bubbles.push({ x: p.x + rnd(-8, 8), y: p.y, vy: -rnd(30, 90), r: rnd(1.5, 3.4), life: 1.4 });
    }
  }
}

export function stepFx(fx, g, dt) {
  const fgt = g.fight;
  fx.shake = Math.max(0, fx.shake - dt * 1.4);
  // Curtain: while a fish is in the air, water sheets off its body in falling streaks, scaled by its size.
  if (fgt?.air && fgt.fish.y < -0.5) {
    const P = toScreen(g.region, fgt.fish.x, fgt.fish.y);
    const n = fgt.sp.legend ? 14 : 3;
    for (let i = 0; i < n && fx.streaks.length < MAX; i++) {
      const spread = fgt.sp.legend ? 220 : 30;
      fx.streaks.push({ x: P.x + rnd(-spread, spread), y: P.y + rnd(-26, 40), vx: rnd(-30, 30), vy: rnd(40, 140), life: rnd(0.5, 1.1), len: fgt.sp.legend ? rnd(14, 36) : rnd(5, 12) });
    }
  }
  for (const d of fx.drops) {
    d.vy += 900 * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.life -= dt;
    if (!d.under && d.y > WATER_Y && d.vy > 0) {
      d.life = 0;
      if (Math.random() < 0.3) fx.ripples.push({ x: d.x, t: 0, max: 14, life: 0.5, w: 1 });
    }
  }
  for (const s of fx.streaks) {
    s.vy += 600 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    if (s.y > WATER_Y) s.life = 0;
  }
  for (const b of fx.bubbles) {
    b.y += b.vy * dt;
    b.x += Math.sin(b.y * 0.1) * 6 * dt;
    b.life -= dt;
    if (b.y < WATER_Y + 2) b.life = 0;
  }
  for (const r of fx.ripples) r.t += dt;
  for (const w of fx.wakes) w.t += dt;
  for (const f of fx.flashes) f.t += dt;
  fx.drops = fx.drops.filter((d) => d.life > 0).slice(-MAX);
  fx.streaks = fx.streaks.filter((s) => s.life > 0);
  fx.bubbles = fx.bubbles.filter((b) => b.life > 0).slice(-MAX);
  fx.ripples = fx.ripples.filter((r) => r.t < r.life);
  fx.wakes = fx.wakes.filter((w) => w.t < 1.6);
  fx.flashes = fx.flashes.filter((f) => f.t < f.life);
}

export function drawFxBack(ctx, fx, view) {
  // Bubbles sit behind the fish.
  ctx.save();
  for (const b of fx.bubbles) {
    ctx.strokeStyle = `rgba(230,250,255,${Math.min(0.7, b.life)})`;
    ctx.fillStyle = 'rgba(200,240,255,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, 6.28);
    ctx.fill();
    ctx.stroke();
  }
  // Sub-surface ripples at the depth of a nibbling fish.
  for (const r of fx.ripples) {
    if (r.sub == null) continue;
    const k = r.t / r.life;
    ctx.strokeStyle = `rgba(230,255,255,${0.5 * (1 - k)})`;
    ctx.lineWidth = r.w;
    ctx.beginPath();
    ctx.ellipse(r.x, r.sub, r.max * k, r.max * k * 0.45, 0, 0, 6.28);
    ctx.stroke();
  }
  ctx.restore();
  void view;
}

export function drawFxFront(ctx, fx, view) {
  ctx.save();
  // Surface rings are flattened ellipses riding the wave line.
  for (const r of fx.ripples) {
    if (r.sub != null || r.t < 0) continue;
    const k = r.t / r.life;
    const y = WATER_Y + waveY(r.x, view.t, 3);
    ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`;
    ctx.lineWidth = r.w * (1 - k * 0.6);
    ctx.beginPath();
    ctx.ellipse(r.x, y + 1, r.max * Math.sqrt(k), 2 + r.max * 0.05 * k, 0, 0, 6.28);
    ctx.stroke();
  }
  // Wake foam peels out from the real water crossing, leaving a crest and a translucent trailing edge.
  for (const w of fx.wakes) {
    const k = w.t / 1.6;
    const spread=(w.big?125:38)*(.21+Math.sqrt(k));
    const peak=(w.big?26:6)*(1-k)*Math.sin(Math.PI*Math.min(1,k*3.2));
    const x=w.x+(w.skew??0)*k*14, y=WATER_Y+2;
    const crest=ctx.createLinearGradient(0,y-(w.big?32:9),0,y+7);
    crest.addColorStop(0,`rgba(239,255,255,${.95*(1-k)})`);
    crest.addColorStop(1,`rgba(99,213,225,${.25*(1-k)})`);
    ctx.beginPath();
    ctx.moveTo(x-spread,y);
    ctx.quadraticCurveTo(x-spread*.47,y-peak*.4,x-spread*.24,y-peak*.6);
    ctx.quadraticCurveTo(x,y-peak*1.55,x+spread*.2,y-peak*.4);
    ctx.quadraticCurveTo(x+spread*.55,y-peak*.1,x+spread,y);
    ctx.quadraticCurveTo(x+.08*spread,y+7,x-spread,y);
    ctx.fillStyle=crest;
    ctx.fill();
    ctx.strokeStyle=`rgba(232,253,249,${.6*(1-k)})`;
    ctx.lineWidth=w.big?1.7:1;
    ctx.stroke();
  }
  for (const d of fx.drops) {
    ctx.fillStyle = d.gold ? `rgba(255,220,120,${Math.min(1, d.life * 2)})` : `rgba(235,250,255,${Math.min(0.9, d.life * 1.6)})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, 6.28);
    ctx.fill();
  }
  // Curtain streaks: velocity-aligned strokes.
  ctx.lineCap = 'round';
  for (const s of fx.streaks) {
    ctx.strokeStyle = `rgba(225,248,255,${Math.min(0.75, s.life * 1.4)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 0.02, s.y - Math.min(s.len, s.vy * 0.07));
    ctx.stroke();
  }
  for (const f of fx.flashes) {
    const k = f.t / f.life;
    if (f.kind === 'bite') {
      ctx.strokeStyle = `rgba(255,236,160,${1 - k})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 6 + k * 26, 0, 6.28);
      ctx.stroke();
    } else if (f.kind === 'hook') {
      ctx.strokeStyle = `rgba(255,255,255,${1 - k})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(f.x - 14 - k * 16, f.y);
      ctx.lineTo(f.x + 14 + k * 16, f.y);
      ctx.moveTo(f.x, f.y - 10 - k * 12);
      ctx.lineTo(f.x, f.y + 10 + k * 12);
      ctx.stroke();
    } else if (f.kind === 'armor') {
      ctx.fillStyle = `rgba(255,214,110,${(1 - k) * 0.55})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 30 + k * 90, 0, 6.28);
      ctx.fill();
    }
  }
  ctx.restore();
}
