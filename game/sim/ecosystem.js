import { ventPlume } from './sanctuary.js';
// Living fish: habitat placement, cruising, schooling, and the approach -> investigate -> bite sequence around a lure.
import { SPECIES_BY_ID, BAITS, floorAt, tideAt, tideRising } from './data.js';
import { clamp } from './rng.js';

let nextId = 1;

export function nearestKelp(region, x) {
  let best = null;
  for (const [a, b] of region.kelp) {
    const c = (a + b) / 2;
    if (best === null || Math.abs(c - x) < Math.abs(best - x)) best = c;
  }
  return best;
}

export function inKelp(region, x) {
  return region.kelp.some(([a, b]) => x >= a && x <= b);
}

// A habitat point for a species: x along the water, depth in metres.
export function habitatPoint(sp, region, rng, near = null) {
  let [x0, x1] = sp.x;
  if (near) {
    x0 = Math.max(x0, near.x - 9);
    x1 = Math.min(x1, near.x + 9);
  }
  let x = rng.range(x0, Math.max(x0 + 0.1, x1));
  if (sp.zone === 'kelp') {
    const zone = rng.pick(region.kelp);
    x = rng.range(zone[0], zone[1]);
  }
  const fl = floorAt(region, x);
  let y;
  if (sp.zone === 'floor') y = fl - rng.range(0.5, 1.1);
  else if (sp.zone === 'kelp') y = fl - rng.range(1.5, 5);
  else y = rng.range(sp.depth[0], Math.min(sp.depth[1], fl - 1.2));
  return { x, y: clamp(y, 0.6, fl - 0.5) };
}

export function spawnFish(g, id, schoolId = 0, leader = null) {
  const sp = SPECIES_BY_ID[id];
  const p = habitatPoint(sp, g.region, g.rng, leader ? { x: leader.x } : null);
  const rel = g.rng.next();
  const kg = sp.kg[0] + (sp.kg[1] - sp.kg[0]) * rel * rel * (3 - 2 * rel) * 0.4 + (sp.kg[1] - sp.kg[0]) * rel * 0.6;
  const a = {
    id: nextId++, sp, x: p.x, y: p.y, vx: 0, vy: 0, face: g.rng.chance(0.5) ? 1 : -1, state: 'cruise', t: 0,
    goal: p, kg, rel, school: schoolId, leader, off: { x: g.rng.range(-2.5, 0.5), y: g.rng.range(-1, 1) },
    phase: g.rng.range(0, 6.28), coolUntil: 0, score: 0, nibbleT: 0, refused: false,
  };
  g.fish.push(a);
  return a;
}

export function populate(g) {
  g.fish = [];
  for (const [id, count] of Object.entries(g.region.spawn)) {
    const sp = SPECIES_BY_ID[id];
    if (sp.legend && (g.progress.legendDays?.[id] ?? (sp.id === 'seriphLeviathan' ? g.progress.legendDay : 0)) === g.day) continue;
    if (sp.school > 1) {
      const groups = Math.ceil(count / sp.school);
      for (let s = 1; s <= groups; s++) {
        const leader = spawnFish(g, id, s);
        for (let i = 1; i < Math.min(sp.school, count - (s - 1) * sp.school); i++) spawnFish(g, id, s, leader);
      }
    } else for (let i = 0; i < count; i++) spawnFish(g, id);
  }
}

// Top up species that were caught or lost so the water never empties.
function restock(g, dt) {
  g.restockT -= dt;
  if (g.restockT > 0) return;
  g.restockT = 9;
  for (const [id, count] of Object.entries(g.region.spawn)) {
    const sp = SPECIES_BY_ID[id];
    if (sp.legend) continue;
    const have = g.fish.filter((f) => f.sp.id === id).length;
    if (have < count) {
      const leader = sp.school > 1 ? g.fish.find((f) => f.sp.id === id && f.leader === null) : null;
      spawnFish(g, id, leader ? leader.school : 1, leader);
      g.fish[g.fish.length - 1].x = g.rng.range(55, 60); // swims in from the open sea
    }
  }
}

// How interested a fish is in the lure right now, 0..1: bait, motion and tide all count.
export function interest(a, g) {
  const lure = g.lure;
  const sp = a.sp;
  let s = sp.bait[lure.bait] ?? 0;
  const sp_ = lure.speed;
  if (sp.motion === 'fast') s *= 0.2 + 0.8 * clamp(sp_ / 3.2, 0, 1);
  else if (sp.motion === 'slow') s *= 1 - 0.75 * clamp((sp_ - 1) / 3, 0, 1);
  if (sp.tide === 'ebb' ? tideRising(g.region, g.t) : sp.legend && tideAt(g.region, g.t) < .55) s = 0;
  if (sp.id === 'lanternAngler' && lure.y < 14) s *= 0.4;
  if (sp.vent) s *= .74 + .26 * ventPlume(lure.x,lure.y);
  return s;
}

function steerToward(a, tx, ty, speed, dt, accel = 2.2) {
  const dx = tx - a.x;
  const dy = ty - a.y;
  const d = Math.hypot(dx, dy) || 1;
  const sp = Math.min(speed, d * 1.6);
  a.vx += ((dx / d) * sp - a.vx) * Math.min(1, accel * dt);
  a.vy += ((dy / d) * sp - a.vy) * Math.min(1, accel * dt);
}

function integrate(a, g, dt) {
  a.x += a.vx * dt;
  a.y += a.vy * dt;
  const fl = floorAt(g.region, a.x);
  a.y = clamp(a.y, 0.5, fl - 0.4);
  a.x = clamp(a.x, 1, 63);
  if (Math.abs(a.vx) > 0.15) a.face += (Math.sign(a.vx) - a.face) * Math.min(1, dt * 5);
  a.phase += dt * (2 + Math.hypot(a.vx, a.vy) * 1.4);
}

export function stepFish(g, dt) {
  const lureLive = g.lure && g.lure.inWater && g.phase !== 'fight' && g.phase !== 'landing';
  for (const a of g.fish) {
    if (a.state === 'hooked') continue;
    a.t += dt;
    const sp = a.sp;
    if (a.state === 'cruise' || a.state === 'return') {
      if (a.leader && a.leader.state !== 'hooked') a.goal = { x: a.leader.x + a.off.x, y: a.leader.y + a.off.y };
      else if (a.t > 6 || Math.hypot(a.goal.x - a.x, a.goal.y - a.y) < 1.2) {
        a.goal = habitatPoint(sp, g.region, g.rng, { x: a.x });
        a.t = 0;
      }
      const catchUp = a.leader ? 1.25 : 1;
      steerToward(a, a.goal.x, a.goal.y, sp.speed * catchUp, dt, 1.2);
      if (lureLive && g.t > a.coolUntil) considerLure(a, g);
    } else if (a.state === 'approach') {
      if (!lureLive) { a.state = 'cruise'; continue; }
      const L = g.lure;
      if (interest(a, g) < 0.24) { refuse(a, g); continue; }
      steerToward(a, L.x - 0.4 * a.face, L.y, sp.speed * 1.6, dt, 2.4);
      if (Math.hypot(L.x - a.x, L.y - a.y) < 1.7) {
        a.state = 'investigate';
        a.t = 0;
        a.invDur = g.rng.range(1.1, 2.1) * sp.caution;
        a.nibbleT = 0;
      }
    } else if (a.state === 'investigate') {
      if (!lureLive) { a.state = 'cruise'; continue; }
      const L = g.lure;
      if (interest(a, g) < 0.2) { refuse(a, g); continue; }
      const ang = a.phase * 0.9;
      steerToward(a, L.x + Math.cos(ang) * 1.3, L.y + Math.sin(ang) * 0.7, sp.speed, dt, 3);
      a.nibbleT += dt;
      if (a.nibbleT > 0.5) {
        a.nibbleT = 0;
        g.events.push({ type: 'nibble', x: L.x, y: L.y, fish: a.id });
        L.twitch = 0.5;
      }
      if (a.t > a.invDur && !g.bite) startBite(a, g);
    } else if (a.state === 'bite') {
      steerToward(a, g.lure.x, g.lure.y, sp.speed * 1.2, dt, 4);
    } else if (a.state === 'flee') {
      steerToward(a, a.goal.x, a.goal.y, sp.speed * 2.4, dt, 3);
      if (a.t > a.fleeFor) { a.state = 'cruise'; a.t = 0; a.coolUntil = g.t + 6; }
    }
    integrate(a, g, dt);
  }
  // A hooked fish alarms its neighbours: nearby fish bolt away.
  restock(g, dt);
}

function considerLure(a, g) {
  const L = g.lure;
  const sp = a.sp;
  const bait = BAITS[L.bait];
  const range = sp.sense * (1 + 0.45 * bait.glow * (L.y > 9 ? 1 : 0.4) + 0.35 * bait.flash * clamp(L.speed / 3.5, 0, 1));
  const d = Math.hypot(L.x - a.x, L.y - a.y);
  if (d > range) return;
  if (interest(a, g) >= 0.3 && g.rng.chance(0.07)) {
    a.state = 'approach';
    a.t = 0;
  } else if (d < 3 && !a.refused && interest(a, g) < 0.3) {
    a.refused = true;
    g.events.push({ type: 'ignore', fish: a.id, species: sp.id, x: a.x, y: a.y });
  }
}

function refuse(a, g) {
  a.state = 'flee';
  a.t = 0;
  a.fleeFor = 3;
  a.goal = { x: a.x + (a.face > 0 ? 7 : -7), y: a.y + g.rng.range(-1, 2) };
  a.refused = true;
  g.events.push({ type: 'refuse', fish: a.id, species: a.sp.id, x: a.x, y: a.y });
}

function startBite(a, g) {
  a.state = 'bite';
  a.t = 0;
  g.bite = { fish: a, t: 0, window: a.sp.biteWindow };
  g.lure.twitch = 1;
  g.phase = 'bite';
  g.events.push({ type: 'bite', x: g.lure.x, y: g.lure.y, fish: a.id });
}

// Fish near a struggling fish bolt away; used when a hook is set.
export function alarmNeighbours(g, hooked) {
  for (const a of g.fish) {
    if (a === hooked || a.state === 'hooked') continue;
    if (Math.hypot(a.x - hooked.x, a.y - hooked.y) < 7) {
      a.state = 'flee';
      a.t = 0;
      a.fleeFor = 3.5;
      a.goal = { x: a.x + (a.x > hooked.x ? 8 : -8), y: a.y + g.rng.range(-1, 3) };
    }
  }
}

export { tideRising };
