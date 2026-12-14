// The fight: species-specific actions (telegraphed first) push on the line; reel, release and lean decide tension, stamina and distance.
import { clamp } from './rng.js';
import { LAND_RANGE, MAX_LINE, TIP_HEIGHT, floorAt } from './data.js';
import { nearestKelp, inKelp, alarmNeighbours } from './ecosystem.js';

// Lean opposite the run: lean = -side gives 1, lean 0 gives 0.15, leaning with the fish gives 0.
export const counterQuality = (lean, side) => clamp(1 - Math.abs(lean + side) * 0.85, 0, 1);

export const lineDistance = (a) => Math.hypot(a.x, a.y + TIP_HEIGHT);

const PHASE3_PATTERN = { run: 0.3, turn: 0.3, rest: 0.4 };
const SURGE_SEQUENCE = ['surge', 'dive', 'leap', 'rest', 'dive', 'leap', 'rest'];

export function startFight(g, a, quality) {
  const sp = a.sp;
  const rel = (a.kg - sp.kg[0]) / (sp.kg[1] - sp.kg[0]);
  const sizeF = 0.85 + 0.35 * rel;
  a.state = 'hooked';
  a.vx = a.vy = 0;
  alarmNeighbours(g, a);
  const f = {
    fish: a, sp, sizeF, stamina: sp.stamina * sizeF, max: sp.stamina * sizeF, T: 0.3, over: 0, slack: 0,
    slackLimit: quality === 'deep' ? 1.8 : 0.9, quality, act: null, lean: 0, reeling: false, armor: sp.legend ? 3 : 0, sealT: 0,
    phase: 1, seq: [], cqSum: 0, cqT: 0, air: false, airVy: 0, airT: 0, surgeActive: false, lastKind: '', t: 0,
    cause: '', boatCool: 0, leaps: 0,
    // Finite from the first frame: the hook lands before stepFight has run, and the renderer reads these at once.
    r: 0.3 / g.gear.strength, dist: lineDistance(a),
  };
  g.fight = f;
  nextAct(g, f);
  g.events.push({ type: 'hook', x: a.x, y: a.y, quality, species: sp.id });
  return f;
}

function runSide(g, f) {
  const a = f.fish;
  const bias = f.sp.runBias;
  if (bias === 'kelp') {
    const k = nearestKelp(g.region, a.x);
    if (k !== null && Math.abs(k - a.x) > 2) return Math.sign(k - a.x);
  }
  if (bias === 'open') return g.rng.chance(0.82) ? 1 : -1;
  return g.rng.chance(0.5) ? 1 : -1;
}

function nextAct(g, f) {
  const sp = f.sp;
  const a = f.fish;
  const fl = floorAt(g.region, a.x);
  let kind;
  if (f.seq.length) kind = f.seq.shift();
  else {
    const w = { ...(f.phase === 3 ? PHASE3_PATTERN : sp.pattern) };
    if (a.y > fl - 2) w.dive = 0;
    if (a.y > 14 && w.leap) w.leap *= 0.3;
    if (f.lastKind && w[f.lastKind]) w[f.lastKind] *= 0.4;
    kind = g.rng.weighted(w);
  }
  const act = { kind, t: 0, tele: 0.75, dur: 1.5, side: 0, intensity: f.phase === 3 ? 0.65 : 1, boat: false };
  if (sp.legend) act.tele = 1.15;
  if (sp.id === 'silverling') act.tele = 0.55;
  if (kind === 'run') {
    act.side = runSide(g, f);
    act.dur = g.rng.range(sp.runDur[0], sp.runDur[1]);
  } else if (kind === 'dive') act.dur = g.rng.range(1.5, 2.3);
  else if (kind === 'leap') { act.dur = 8; act.tele = 0.8; }
  else if (kind === 'turn') { act.tele = 0.3; act.dur = g.rng.range(1, 1.7); }
  else if (kind === 'rest') { act.tele = 0; act.dur = g.rng.range(1.2, 2.2); }
  else if (kind === 'surge') { act.tele = 2.2; act.dur = 1.8; f.surgeActive = true; }
  f.act = act;
  f.lastKind = kind;
  f.cqSum = f.cqT = 0;
  f.cause = '';
  if (act.tele > 0.25) g.events.push({ type: 'telegraph', kind, side: act.side, x: a.x, y: a.y, legend: !!sp.legend });
}

function finishAct(g, f) {
  const act = f.act;
  if (act.kind === 'run' && f.sp.legend && !f.sp.pressure && f.armor > 0 && f.cqT > 0 && f.cqSum / f.cqT >= 0.55) {
    f.armor -= 1;
    g.events.push({ type: 'armor', left: f.armor, x: f.fish.x, y: f.fish.y });
  }
  if (f.sp.legend && f.phase === 1 && f.armor === 0 && f.stamina <= f.max * 0.62) {
    f.phase = 2;
    f.seq = [...(f.sp.sequence ?? SURGE_SEQUENCE)];
  }
  if (f.phase === 2 && !f.seq.length && act.kind !== 'surge') {
    f.phase = 3;
    f.surgeActive = false;
    g.events.push({ type: 'exhausted', x: f.fish.x, y: f.fish.y });
  }
  nextAct(g, f);
}

// Returns null while the fight goes on, else { end: 'land' | 'lost', reason, detail }.
export function stepFight(g, inp, dt) {
  const f = g.fight;
  const a = f.fish;
  const sp = f.sp;
  const gear = g.gear;
  const act = f.act;
  const P = sp.power * f.sizeF;
  f.t += dt;
  f.reeling = !!inp.reel;
  f.lean += (inp.lean - f.lean) * Math.min(1, dt * 8);
  act.t += dt;
  f.boatCool = Math.max(0, f.boatCool - dt);
  const active = act.t >= act.tele;
  const fl = floorAt(g.region, a.x);

  let svx = 0;
  let svy = 0;
  let load = (sp.steady ?? 0.12) * P;
  let cq = 0;

  if (act.kind === 'run') {
    if (active) {
      cq = counterQuality(f.lean, act.side);
      f.cqSum += cq * dt;
      f.cqT += dt;
      svx = act.side * sp.runSpeed * (0.7 + 0.3 * P) * (1.2 - 0.6 * cq); // leaning against the run shortens it
      svy = 0.25;
      load = P * act.intensity * (act.boat ? 1.1 : 1) * (1 - 0.6 * cq) + (cq < 0.05 ? 0.1 : 0);
      if (f.cqT > 0.2 && !act.warned && cq < 0.3) { act.warned = true; f.cause = 'run'; }
    } else load = 0.16 * P;
  } else if (act.kind === 'dive') {
    if (active) {
      svy = sp.diveSpeed * (0.8 + 0.2 * P);
      load = P * act.intensity * (f.reeling ? 1 : 0.38);
      if (f.reeling) f.cause = 'dive';
    }
  } else if (act.kind === 'leap') {
    if (!active) load = 0.2 * P;
    else if (!f.air) {
      svy = -(sp.legend ? 11 : 9);
      load = 0.45 * P;
      if (a.y <= 0.3) {
        f.air = true;
        f.airT = 0;
        f.airVy = -(sp.legend ? 16.5 : 5.5 + 4 * P);
        f.leaps++;
        g.events.push({ type: 'leap', x: a.x, y: a.y, big: !!sp.legend, species: sp.id });
      }
    }
  } else if (act.kind === 'turn') {
    if (active) {
      svx = -5 * (0.7 + 0.3 * P);
      load = 0.04;
    }
  } else if (act.kind === 'rest') load = 0.1 * P;
  else if (act.kind === 'surge') {
    load = active ? 0.2 * P : 0.1 * P;
    if (active) svx = 2.6;
  }

  if (f.air) {
    f.airT += dt;
    f.airVy += 20 * dt;
    a.y += f.airVy * dt;
    svy = 0;
    load = f.reeling ? 1.15 * P : 0.22 * P;
    if (f.reeling) f.cause = 'leap';
    if (a.y >= 0 && f.airVy > 0) {
      a.y = 0.3;
      f.air = false;
      f.stamina -= f.max * (sp.legend ? 0.07 : 0.1);
      g.events.push({ type: 'splash', x: a.x, y: 0, big: !!sp.legend, kind: 'reentry', vx: a.vx });
      act.t = act.tele + act.dur; // the leap is over
    }
  }

  // Habitat after the hook: kelp frays the line, a surge pushes toward open water.
  if (sp.runBias === 'kelp' && inKelp(g.region, a.x) && a.y > fl - 6) load += 0.1;
  let current = 0;
  if (f.surgeActive && act.kind !== 'surge') current = 0.34 * (1 + 0.9 * f.lean);
  else if (f.surgeActive && active) current = 0.2;
  load += Math.max(0, current);

  const reelLoad = f.reeling ? gear.reelLoad : 0;
  let target = load * gear.spike * (f.reeling ? 1 : 0.5) + reelLoad;
  f.T += (target - f.T) * (1 - Math.exp(-dt * 9 * gear.spike));
  const r = f.T / gear.strength;
  f.r = r;
  if (sp.pressure && f.armor > 0) {
    if (active && r >= .44 && r <= .78) f.sealT += dt;
    else f.sealT = Math.max(0, f.sealT - dt * .22);
    if (f.sealT >= 1.2) {
      f.sealT = 0;
      f.armor--;
      g.events.push({ type: 'armor', x: a.x, y: a.y, left: f.armor });
    }
  }

  // Reeling pulls the fish toward the rod unless the fish is pulling harder; a screaming drag slips.
  const dist0 = lineDistance(a);
  const ux = -a.x / dist0;
  const uy = (-TIP_HEIGHT - a.y) / dist0;
  let reelVel = f.reeling ? gear.reel * 4.6 * clamp(1 - (0.85 * load) / gear.strength, 0.05, 1) : 0;
  if (r > 0.9) reelVel *= 0.2;
  if (f.air) reelVel *= 0.4;
  a.vx = svx + ux * reelVel;
  a.vy = f.air ? 0 : svy + uy * reelVel;
  a.x = clamp(a.x + a.vx * dt, 1, 63);
  if (!f.air) a.y = clamp(a.y + a.vy * dt, 0.3, fl - 0.5);
  const dist = lineDistance(a);
  f.dist = dist;

  // Stamina: sweet tension drains, slack lets the fish recover.
  const sweet = r > 0.3 && r < 0.92;
  let drain = 0;
  if (f.reeling && sweet) drain = 1 + 0.8 * r;
  else if (sweet) drain = 0.3;
  if (act.kind === 'run' && active && sweet) drain *= 1 + 1.6 * cq;
  if (sp.legend && f.armor > 0) drain *= 0.1;
  if (f.phase === 3) drain *= 1.5;
  f.stamina -= drain * dt;
  if (r < 0.22 && !f.air) f.stamina = Math.min(f.max, f.stamina + 0.9 * dt);
  f.stamina = Math.max(0, f.stamina);

  // Failure: overload, slack, or running out of line.
  if (r > 1) f.over += dt * (r - 0.95) * 8;
  else f.over = Math.max(0, f.over - dt * 1.5);
  if (f.over > 0.45) return { end: 'lost', reason: 'break', detail: f.cause || act.kind };
  if (r < 0.1 && !f.air) f.slack += dt;
  else f.slack = Math.max(0, f.slack - dt * 2);
  if (f.slack > f.slackLimit) return { end: 'lost', reason: 'slack', detail: f.quality };
  if (dist > MAX_LINE) return { end: 'lost', reason: 'spool', detail: '' };

  if (!f.air && act.t >= act.tele + act.dur) finishAct(g, f);

  // Landing at the boat.
  if (dist <= LAND_RANGE && !f.air) {
    const ready = f.stamina <= f.max * 0.4 && (!sp.legend || f.phase === 3);
    if (ready) return { end: 'land' };
    if (f.boatCool <= 0 && f.act.kind !== 'surge') {
      f.act = { kind: 'run', t: 0, tele: 0.3, dur: 1.6, side: 1, intensity: 1.05, boat: true };
      f.boatCool = 2.5;
      g.events.push({ type: 'telegraph', kind: 'run', side: 1, x: a.x, y: a.y, legend: !!sp.legend, boat: true });
    }
  }
  return null;
}
