// Headless play: scripted fishing policies drive the real simulation step by step with seeded randomness.
import { createGame, step, STEP, castRange } from '../game/sim/game.js';
import { counterQuality } from '../game/sim/fight.js';
import { gearFor } from '../game/sim/data.js';

const IDLE = { aimTo: null, aimDelta: 0, charge: false, reel: false, strike: false, lean: 0 };

// Fight policies read only what the player can see: the active/telegraphed action, tension and the air state.
export const policies = {
  adaptive(g) {
    const f = g.fight;
    const a = f.act;
    const lean = a.kind === 'run' ? -a.side : f.surgeActive ? -1 : 0;
    let reel = true;
    if (a.kind === 'dive' || a.kind === 'leap' || f.air) reel = false;
    if (f.r > 0.86) reel = false;
    if (f.surgeActive && a.kind === 'surge') reel = f.r < 0.55;
    if (f.dist > 48 && a.kind !== 'dive' && !f.air) reel = f.r < 0.8;
    return { ...IDLE, reel, lean };
  },
  aggressive(g) {
    return { ...IDLE, reel: true, lean: 0 };
  },
  conservative(g) {
    const f = g.fight;
    const a = f.act;
    const lean = a.kind === 'run' ? -a.side : 0;
    return { ...IDLE, reel: f.r < 0.55 && a.kind !== 'dive' && !f.air, lean };
  },
  wrongWay(g) {
    const f = g.fight;
    const a = f.act;
    return { ...IDLE, reel: f.r < 0.86 && a.kind !== 'dive' && !f.air, lean: a.kind === 'run' ? a.side : 0 };
  },
};

// One cast: aim for a distance, wait, strike, fight. Returns what happened.
export function castOnce(g, { dist, policy = 'adaptive', hold = 14, strikeDelay = 0.25, maxSeconds = 150 }) {
  const out = { phase: 'none' };
  const fightPolicy = typeof policy === 'string' ? policies[policy] : policy;
  g.aim.ang = 0.78;
  // find power that lands at dist
  let power = 0;
  while (power < 1 && castRange(g, g.aim.ang, power) < dist) power += 0.01;
  let t = 0;
  let waited = 0;
  let biteT = 0;
  let charging = true;
  while (t < maxSeconds) {
    t += STEP;
    let inp = IDLE;
    const ph = g.phase;
    if (ph === 'ready' || ph === 'charge') {
      if (charging && g.aim.power < power) inp = { ...IDLE, charge: true };
      else charging = false;
    } else if (ph === 'fishing') {
      waited += STEP;
      if (g.bait === 'spoon' && g.lure.y > 0.5 && g.lure.x > 6) inp = { ...IDLE, reel: true };
      if (waited > hold) { out.phase = 'nobite'; g.lure = null; g.phase = 'ready'; return out; }
    } else if (ph === 'bite') {
      biteT += STEP;
      if (biteT > strikeDelay) inp = { ...IDLE, strike: true };
    } else if (ph === 'fight') inp = fightPolicy(g);
    else if (ph === 'result') {
      out.phase = g.result.kind;
      out.result = g.result;
      out.time = t;
      return out;
    }
    step(g, inp, STEP);
    g.events.length = 0;
  }
  out.phase = 'timeout';
  return out;
}

export function runFights({ seed, policy, bait, dist, region = 'shoals', casts = 12, tide = null, hold = 20, upgrades = {} }) {
  const stats = { caught: 0, lost: 0, nobite: 0, byReason: {}, bySpecies: {}, secs: 0, casts: 0 };
  const g = createGame({ seed, region });
  g.progress.upgrades = { ...upgrades };
  g.gear = gearFor(g.progress.upgrades);
  for (let i = 0; i < casts; i++) {
    g.bait = bait;
    const r = castOnce(g, { dist, policy, hold });
    stats.casts++;
    if (r.phase === 'caught') {
      stats.caught++;
      const id = r.result.entry.id;
      stats.bySpecies[id] = (stats.bySpecies[id] || 0) + 1;
      stats.secs += r.time;
    } else if (r.phase === 'lost') {
      stats.lost++;
      stats.byReason[r.result.reason] = (stats.byReason[r.result.reason] || 0) + 1;
    } else stats.nobite++;
    // let the result clear
    for (let k = 0; k < 120 && g.phase === 'result'; k++) { step(g, { ...IDLE, charge: k > 60 }, STEP); g.events.length = 0; }
    if (g.phase !== 'ready') { g.phase = 'ready'; g.result = null; }
  }
  return { stats, g };
}

export { counterQuality };
