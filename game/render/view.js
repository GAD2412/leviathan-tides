// Frame composition: reads the simulation state and draws the whole scene back to front. Owns only animation clocks.
import { W, H, WATER_Y, toScreen, tipScreen } from './space.js';
import { drawWaterLayers, drawKelp, drawSurface, drawWeather, paletteOf } from './scene.js';
import { drawFish, fishLen, hookPoint } from './fish.js';
import { rodState, drawBoat, drawFisher, drawRod, drawLine, drawLure } from './rig.js';
import { drawFxBack, drawFxFront } from './fx.js';
import { clamp, lerp } from '../sim/rng.js';
import { advanceCast, castVelocity, STEP } from '../sim/game.js';
import { TIP_HEIGHT, MAX_LINE } from '../sim/data.js';

export function makeView() {
  return { t: 0, reelAngle: 0, castFrom: -2, motion: new Map(), landStart: null, lineMid: null, gaugeA: 0 };
}

export function stepView(view, g, inp, dt) {
  view.t += dt;
  const reeling = g.phase === 'fight' ? g.fight?.reeling : g.phase === 'fishing' && inp.reel;
  if (reeling) view.reelAngle += dt * 14;
  if (g.phase === 'charge') view.castFrom = lerp(-.1, -2, .25 + g.aim.power * .75);
  const active = new Set();
  for (const a of g.fish) {
    active.add(a.id);
    const m = view.motion.get(a.id) ?? { ph: a.phase, pitch: 0, face: a.face, turn: 0 };
    const speed = Math.hypot(a.vx, a.vy);
    const beat = a.sp.legend ? 1.6 : a.sp.school > 1 ? 5 : a.sp.zone === 'deep' ? 2.1 : 3.2;
    m.ph += dt * (beat + speed * (a.sp.legend ? .65 : 1.08) + (a.state === 'hooked' ? 2.3 : 0));
    m.pitch = lerp(m.pitch, Math.atan2(a.vy, Math.abs(a.vx) + 1) * .62, 1 - Math.exp(-dt * 8));
    m.turn = lerp(m.turn, clamp((a.face - m.face) * 1.7, -.65, .65), 1 - Math.exp(-dt * 7));
    m.face = lerp(m.face, a.face, 1 - Math.exp(-dt * 12));
    view.motion.set(a.id, m);
  }
  for (const id of view.motion.keys()) if (!active.has(id)) view.motion.delete(id);
}

function poseOf(g, view, a) {
  const sp = a.sp;
  const P = toScreen(g.region, a.x, a.y);
  const f = g.fight;
  const hooked = f && f.fish === a;
  const speed = Math.hypot(a.vx, a.vy);
  const m = view.motion.get(a.id);
  let pitch = m?.pitch ?? 0;
  let amp = 0.35 + Math.min(0.5, speed * 0.1);
  let bend = m?.turn ?? 0, mouth = 0;
  if (hooked) {
    amp = f.act?.kind === 'rest' ? 0.35 : 1.15;
    bend += Math.sin((m?.ph ?? 0) - .9) * .44 * (f.r + .3);
    mouth = 1;
    if (f.air) {
      pitch = Math.atan2(f.airVy * .5, 4 + Math.abs(a.vx) * .32) * .97;
      bend += Math.sin(f.airT * 7) * .17;
    }
    if (f.stamina < f.max * 0.2) amp = 0.3;
  }
  if (a.state === 'investigate' || a.state === 'approach') mouth = 0.6 + Math.sin(view.t * 7) * 0.4;
  return { x: P.x, y: P.y, face: a.face, len: fishLen(sp, a.kg) * (hooked && f.air && sp.legend ? .84 + .16 * Math.min(1, Math.abs(a.vx) * .2) : 1), ph: m?.ph ?? 0, amp, pitch: pitch * a.face, bend, mouth, fl: 0 };
}

function drawFishAll(ctx, g, view) {
  const hookedFish = g.fight?.fish ?? g.landing?.fish;
  const sorted = g.fish.filter((a) => a !== hookedFish).sort((p, q) => p.sp.kg[1] - q.sp.kg[1]);
  for (const a of sorted) drawFish(ctx, a.sp, poseOf(g, view, a));
  view.hook = hookedFish ? drawHooked(ctx, g, view, hookedFish) : null;
}

function drawHooked(ctx, g, view, a) {
  const pose = poseOf(g, view, a);
  const L = g.landing;
  if (L) {
    view.landStart ??= { x: pose.x, y: pose.y, face: a.face };
    const k = clamp(L.t / (L.legend ? 2.6 : 1.5), 0, 1);
    const e = 1 - (1 - k) ** 3;
    const T = tipScreen();
    if (!L.legend) {
      // The fish is lifted on the line to the rod tip and hangs there head-up.
      pose.x = lerp(view.landStart.x, T.x + 8, e);
      pose.y = lerp(view.landStart.y, T.y + 40 + pose.len * 0.5, e) - Math.sin(k * Math.PI) * 60;
      pose.pitch = (Math.PI / 2) * -a.face * e;
      pose.amp = 1.3 * (1 - k * 0.5);
    } else {
      // The Leviathan rises beside the hull and lies in the swell, gold armour lit.
      pose.x = lerp(view.landStart.x, 560, e);
      pose.y = lerp(view.landStart.y, WATER_Y + 40, e);
      pose.pitch = -0.2 * a.face * e;
      pose.amp = 0.4;
    }
  }
  drawFish(ctx, a.sp, pose);
  return hookPoint(a.sp, pose);
}

function lightPool(ctx, g, view) {
  // The Leviathan's glow lights the water around it and tints nearby terraces.
  const l = g.fish.find((a) => a.sp.legend);
  if (!l) return;
  const P = toScreen(g.region, l.x, l.y);
  const r = 340 + Math.sin(view.t * 1.1) * 20;
  const gr = ctx.createRadialGradient(P.x, P.y, 20, P.x, P.y, r);
  gr.addColorStop(0, 'rgba(255,214,110,0.30)');
  gr.addColorStop(0.5, 'rgba(120,255,230,0.10)');
  gr.addColorStop(1, 'rgba(120,255,230,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = gr;
  ctx.fillRect(P.x - r, P.y - r, r * 2, r * 2);
  ctx.restore();
}

function surgeBands(ctx, g, view) {
  const f = g.fight;
  if (!f?.surgeActive) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < 36; i++) {
    const y = WATER_Y + 40 + ((i * 53) % 420);
    const x = W - (((view.t * 900 + i * 197) % (W + 300)) - 150);
    ctx.strokeStyle = `rgba(160,255,235,${0.1 + (i % 4) * 0.05})`;
    ctx.lineWidth = 1.6 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 120 + (i % 5) * 30, y + 3);
    ctx.stroke();
  }
  ctx.restore();
}

// Warning cue ahead of a telegraphed action: chevrons in the direction of a run, a downward bar for a dive, and so on.
function telegraph(ctx, g, view) {
  const f = g.fight;
  if (!f?.act || f.act.t >= f.act.tele) return;
  const a = f.act;
  const P = toScreen(g.region, f.fish.x, f.fish.y);
  const pulse = 0.5 + 0.5 * Math.sin(view.t * 16);
  ctx.save();
  ctx.strokeStyle = `rgba(255,214,110,${0.55 + pulse * 0.4})`;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const len = f.sp.legend ? 200 : 46;
  if (a.kind === 'run' || a.kind === 'surge') {
    const s = a.side || 1;
    for (let k = 0; k < 3; k++) {
      const x = P.x + s * (len + 24 + k * 22);
      ctx.beginPath();
      ctx.moveTo(x - s * 9, P.y - 13);
      ctx.lineTo(x, P.y);
      ctx.lineTo(x - s * 9, P.y + 13);
      ctx.globalAlpha = 1 - k * 0.28;
      ctx.stroke();
    }
  } else if (a.kind === 'dive') {
    for (let k = 0; k < 3; k++) {
      const y = P.y + len * 0.5 + 14 + k * 18;
      ctx.beginPath();
      ctx.moveTo(P.x - 13, y - 9);
      ctx.lineTo(P.x, y);
      ctx.lineTo(P.x + 13, y - 9);
      ctx.globalAlpha = 1 - k * 0.28;
      ctx.stroke();
    }
  } else if (a.kind === 'leap') {
    for (let k = 0; k < 3; k++) {
      const y = P.y - len * 0.5 - 14 - k * 18;
      ctx.beginPath();
      ctx.moveTo(P.x - 13, y + 9);
      ctx.lineTo(P.x, y);
      ctx.lineTo(P.x + 13, y + 9);
      ctx.globalAlpha = 1 - k * 0.28;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function depthFog(ctx, region) {
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, 'rgba(0,30,70,0)');
  g.addColorStop(1, region.id === 'drop' ? 'rgba(0,8,26,0.42)' : 'rgba(0,25,70,0.3)');
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  const v = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.45, W / 2, H * 0.55, H * 1.0);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(2,10,24,0.5)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

// Brass tension gauge and stamina arc shown only while a fish is on: bottom-left, clear of the fishing action.
function gauge(ctx, g, view) {
  const f = g.fight;
  const want = f ? 1 : 0;
  view.gaugeA += (want - view.gaugeA) * 0.15;
  if (view.gaugeA < 0.02) return;
  const x = 36, y = 640, w = 228;
  ctx.save();
  ctx.globalAlpha = view.gaugeA;
  ctx.fillStyle = 'rgba(8,16,26,0.7)';
  ctx.beginPath();
  ctx.roundRect(x - 14, y - 66, w + 28, 144, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(216,178,94,0.8)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (f) {
    ctx.font = '600 11px "Iowan Old Style", Georgia, serif';
    ctx.fillStyle = '#d8b25e';
    ctx.fillText('LINE', x, y - 22);
    ctx.fillStyle = '#f7f1dc';
    ctx.font = '700 16px "Iowan Old Style", Georgia, serif';
    ctx.fillText(`${f.sp.name}  ·  ${f.fish.kg.toFixed(1)} kg`, x, y - 44);
    ctx.fillStyle = '#d8b25e';
    ctx.font = '600 11px "Iowan Old Style", Georgia, serif';
    ctx.fillText('STAMINA', x, y + 36);
    const zones = [[0, 0.18, '#58a6c8'], [0.18, 0.65, '#59c27a'], [0.65, 0.88, '#e5b23a'], [0.88, 1, '#e5523a']];
    for (const [a, b, c] of zones) {
      ctx.fillStyle = c;
      ctx.globalAlpha = view.gaugeA * 0.85;
      ctx.fillRect(x + a * w, y - 14, (b - a) * w, 18);
    }
    ctx.globalAlpha = view.gaugeA;
    const nx = x + clamp(f.r, 0, 1) * w;
    ctx.fillStyle = '#f7f1dc';
    ctx.beginPath();
    ctx.moveTo(nx, y + 8);
    ctx.lineTo(nx - 6, y + 17);
    ctx.lineTo(nx + 6, y + 17);
    ctx.fill();
    ctx.fillRect(nx - 1.5, y - 17, 3, 24);
    const st = clamp(f.stamina / f.max, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y + 42, w, 10);
    ctx.fillStyle = st > 0.35 ? '#f0d68a' : '#9ae8c2';
    ctx.fillRect(x, y + 42, w * st, 10);
    ctx.fillStyle = '#e8e0c6';
    ctx.font = '600 12px "Iowan Old Style", Georgia, serif';
    const left = Math.max(0, f.dist).toFixed(0);
    ctx.fillText(`${left} m of ${MAX_LINE} m`, x + w - 74, y + 36);
    if (f.sp.legend) {
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = k < f.armor ? '#f1c65c' : 'rgba(255,255,255,0.15)';
        ctx.beginPath();
        ctx.moveTo(x + 62 + k * 20, y - 24);
        ctx.lineTo(x + 68 + k * 20, y - 18);
        ctx.lineTo(x + 62 + k * 20, y - 12);
        ctx.lineTo(x + 56 + k * 20, y - 18);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function lureLabels(ctx, g, view) {
  const l = g.lure;
  if (!l || !l.inWater || g.phase === 'fight' || g.phase === 'landing') return;
  const P = toScreen(g.region, l.x, l.y);
  ctx.save();
  ctx.font = '600 12px "Iowan Old Style", Georgia, serif';
  ctx.fillStyle = 'rgba(240,232,205,0.85)';
  ctx.fillText(`${Math.max(0, l.y).toFixed(1)} m`, P.x + 14, P.y + 4);
  if (g.phase === 'bite') {
    // Bite signal: bright brass disc with a mark above the rod tip, mirrored at the lure.
    const T = tipScreen();
    ctx.fillStyle = '#ffd36a';
    ctx.beginPath();
    ctx.arc(T.x + 30, T.y - 40, 15 + Math.sin(view.t * 30) * 2, 0, 6.28);
    ctx.fill();
    ctx.fillStyle = '#2a1a05';
    ctx.font = '800 22px Georgia, serif';
    ctx.fillText('!', T.x + 26, T.y - 32);
  }
  ctx.restore();
}

function aimGuide(ctx, g, view, rs) {
  if (g.phase !== 'ready' && g.phase !== 'charge') return;
  const T = rs.tip;
  const ang = g.aim.ang, pw = g.phase === 'charge' ? g.aim.power : 0.45;
  const v = castVelocity(g, ang, pw);
  ctx.save();
  ctx.fillStyle = 'rgba(255,244,200,0.8)';
  const preview = { x: 0, y: -TIP_HEIGHT, vx: v.x, vy: v.y };
  for (let i = 0; i < 180 && preview.y < 0; i++) {
    advanceCast(preview, STEP);
    if (i % 6 === 0 && preview.y < 0) {
      const S = toScreen(g.region, preview.x, preview.y);
      ctx.globalAlpha = .65 - i / 360;
      ctx.beginPath();
      ctx.arc(S.x, S.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (g.phase === 'charge') {
    const target = toScreen(g.region, clamp(preview.x, 1.5, 61), 0);
    ctx.globalAlpha = .78;
    ctx.strokeStyle = '#ffe1a2';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(target.x, target.y, 13, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (g.phase === 'charge') {
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(8,16,26,0.7)';
    ctx.fillRect(T.x - 40, T.y - 62, 90, 9);
    ctx.fillStyle = g.aim.power > 0.9 ? '#ff8b5c' : '#ffd36a';
    ctx.fillRect(T.x - 39, T.y - 61, 88 * g.aim.power, 7);
  }
  ctx.restore();
  void view;
}

export function render(ctx, g, view, fx) {
  const region = g.region;
  ctx.save();
  if (fx.shake > 0) ctx.translate((Math.random() - 0.5) * fx.shake * 7, (Math.random() - 0.5) * fx.shake * 7);
  drawWaterLayers(ctx, region, view.t);
  drawKelp(ctx, region, view.t, false);
  lightPool(ctx, g, view);
  drawFxBack(ctx, fx, view);
  drawFishAll(ctx, g, view);
  drawKelp(ctx, region, view.t, true);
  surgeBands(ctx, g, view);
  depthFog(ctx, region);
  telegraph(ctx, g, view);
  const rs = rodState(g, view);
  drawSurface(ctx, region, view.t);
  drawWeather(ctx, region, view.t);
  drawBoat(ctx, view, rs, region.id);
  drawLine(ctx, view, rs, g);
  drawLure(ctx, view, g);
  drawFisher(ctx, view, rs, g);
  drawRod(ctx, view, rs, g);
  aimGuide(ctx, g, view, rs);
  lureLabels(ctx, g, view);
  drawFxFront(ctx, fx, view);
  gauge(ctx, g, view);
  ctx.restore();
  if (!g.landing) view.landStart = null;
  void paletteOf;
}
