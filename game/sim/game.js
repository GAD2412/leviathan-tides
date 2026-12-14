// The fishing state machine: ready -> charge -> cast -> flight -> fishing -> bite -> fight -> landing -> result.
// One fixed-step update consumes player input; rendering and audio only read the state and drain g.events.
import { makeRng, clamp } from './rng.js';
import { BAITS, REGIONS, TIP_HEIGHT, LAND_RANGE, floorAt, gearFor, tideAt } from './data.js';
import { populate, stepFish, alarmNeighbours } from './ecosystem.js';
import { startFight, stepFight } from './fight.js';
import { baitUnlocked, buyUpgrade, freshProgress, recordCatch, regionUnlocked } from './ledger.js';

export const STEP = 1 / 60;
const GRAVITY = 34;
export const AIM_MIN = 0.25;
export const AIM_MAX = 1.2;

export function createGame({ seed = 1, saved = null, region = 'shoals' } = {}) {
  if (REGIONS[saved?.region] && regionUnlocked(saved.progress, saved.region)) region = saved.region;
  const g = {
    seed, rng: makeRng(seed), t: 0, tick: 0, phase: 'ready', phaseT: 0, regionId: region, region: REGIONS[region],
    fish: [], lure: null, bite: null, fight: null, landing: null, result: null, events: [], note: '', noteT: 0,
    aim: { ang: 0.78, power: 0 }, bait: 'krill', restockT: 5, hooked: null,
    progress: saved?.progress ?? freshProgress(),
    log: saved?.log ?? { day: 1, catches: [], value: 0 },
  };
  g.day = g.progress.day;
  g.gear = gearFor(g.progress.upgrades);
  populate(g);
  seedFirstShoal(g);
  return g;
}

// The opening shoal drifts into casting range so the very first cast is inviting.
function seedFirstShoal(g) {
  if (g.regionId !== 'shoals') return;
  for (const a of g.fish) {
    if (a.sp.id === 'silverling') {
      a.x = 15 + a.off.x * -2 + (a.school - 1) * 7 + g.rng.range(0, 3);
      a.y = 2.2 + g.rng.range(0, 2.2);
      a.goal = { x: a.x, y: a.y };
    }
  }
}

export function castVelocity(g, ang = g.aim.ang, power = g.aim.power) {
  const speed = (7 + 33.4 * power) * g.gear.castPower;
  return { x: speed * Math.cos(ang), y: -speed * Math.sin(ang) };
}

export function advanceCast(lure, dt) {
  lure.vy += GRAVITY * dt;
  lure.x += lure.vx * dt;
  lure.y += lure.vy * dt;
}

export function castRange(g, ang = g.aim.ang, power = g.aim.power) {
  const v = (7 + 33.4 * power) * g.gear.castPower;
  return (v * v * Math.sin(2 * ang)) / GRAVITY;
}

function setPhase(g, p) {
  g.phase = p;
  g.phaseT = 0;
}

function say(g, text, t = 3) {
  g.note = text;
  g.noteT = t;
}

export function selectBait(g, id) {
  if (!BAITS[id] || !baitUnlocked(g.progress, id) || (g.phase !== 'ready' && g.phase !== 'result')) return false;
  g.bait = id;
  return true;
}

export function travel(g, id) {
  if (!REGIONS[id] || id === g.regionId || !regionUnlocked(g.progress, id) || g.phase !== 'ready') return false;
  g.regionId = id;
  g.region = REGIONS[id];
  g.restockT = 5;
  populate(g);
  seedFirstShoal(g);
  g.events.push({ type: 'travel', region: id });
  return true;
}

export function endDay(g) {
  if (g.phase !== 'ready') return false;
  g.progress.day += 1;
  g.day = g.progress.day;
  g.log = { day: g.day, catches: [], value: 0 };
  populate(g);
  seedFirstShoal(g);
  g.events.push({ type: 'newDay' });
  return true;
}

export function purchase(g, id) {
  const ok = buyUpgrade(g, id);
  if (ok) g.gear = gearFor(g.progress.upgrades);
  return ok;
}

function launch(g) {
  const velocity = castVelocity(g);
  g.lure = {
    x: 0, y: -TIP_HEIGHT, vx: velocity.x, vy: velocity.y, bait: g.bait, inWater: false,
    speed: 0, twitch: 0, flightT: 0,
  };
  g.events.push({ type: 'cast', power: g.aim.power, boosted: g.gear.castPower > 1 });
  if (g.gear.castPower > 1) {
    const gain = Math.round(castRange(g) - castRange({ ...g, gear: { castPower: 1 } }));
    if (gain > 0) say(g, `Geared reel: this cast carries about ${gain} m farther.`, 2.2);
  }
  setPhase(g, 'flight');
}

function stepLure(g, inp, dt) {
  const L = g.lure;
  const bait = BAITS[L.bait];
  L.twitch = Math.max(0, L.twitch - dt * 2.5);
  if (g.phase === 'flight') {
    L.flightT += dt;
    advanceCast(L, dt);
    if (L.y >= 0) {
      L.y = 0;
      L.inWater = true;
      L.x = clamp(L.x, 1.5, 61);
      g.events.push({ type: 'splash', x: L.x, y: 0, big: false, kind: 'lure', vx: L.vx });
      g.restockT = Math.max(g.restockT, 2);
      for (const a of g.fish) a.refused = false;
      setPhase(g, 'fishing');
    }
    return;
  }
  const fl = floorAt(g.region, L.x);
  const target = inp.reel && g.phase !== 'bite' ? bait.retrieve * g.gear.reel : 0;
  L.speed += (target - L.speed) * Math.min(1, dt * 5);
  if (target > 0) {
    const d = Math.hypot(L.x, L.y + TIP_HEIGHT);
    L.x += (-L.x / d) * L.speed * dt;
    L.y += ((-TIP_HEIGHT - L.y) / d) * L.speed * dt * 0.8;
  } else if (g.phase === 'fishing') {
    L.y = Math.min(fl - 0.4, L.y + bait.sink * dt);
    L.x += g.region.current * Math.cos((2 * Math.PI * g.t) / g.region.tidePeriod + g.region.tidePhase) * 0.5 * dt;
  }
  L.y = clamp(L.y, 0, fl - 0.4);
  if (Math.hypot(L.x, L.y + TIP_HEIGHT) < 3.9 && g.phase === 'fishing') {
    g.events.push({ type: 'retrieved', x: L.x });
    g.lure = null;
    setPhase(g, 'ready');
  }
}

function hookFish(g, quality) {
  const a = g.bite.fish;
  g.bite = null;
  a.x = g.lure.x;
  a.y = g.lure.y;
  startFight(g, a, quality);
  setPhase(g, 'fight');
}

function stepBite(g, inp, dt) {
  const b = g.bite;
  b.t += dt;
  const early = inp.strike && b.t < 0.55 * b.window;
  if (inp.strike || (inp.reel && b.t > 0.15)) return hookFish(g, early || b.t < 0.15 ? 'deep' : 'light');
  if (b.t > b.window) {
    const a = b.fish;
    a.state = 'flee';
    a.t = 0;
    a.fleeFor = 4;
    a.goal = { x: a.x + 8, y: a.y + 1 };
    a.coolUntil = g.t + 6;
    g.bite = null;
    g.events.push({ type: 'missed', x: g.lure.x, y: g.lure.y });
    say(g, 'Missed the bite. Press R to reel the lure in and cast again, or wait: it may return.', 5);
    setPhase(g, 'fishing');
  }
}

// Instant retrieve while fishing: a convenient re-cast after a miss or a dead spot.
export function recall(g) {
  if (g.phase !== 'fishing' || !g.lure) return false;
  g.events.push({ type: 'retrieved', x: g.lure.x });
  g.lure = null;
  setPhase(g, 'ready');
  return true;
}

function earlyStrike(g) {
  let spooked = false;
  for (const a of g.fish) {
    if ((a.state === 'approach' || a.state === 'investigate') && Math.hypot(a.x - g.lure.x, a.y - g.lure.y) < 4) {
      a.state = 'flee';
      a.t = 0;
      a.fleeFor = 4;
      a.goal = { x: a.x + (a.face > 0 ? -7 : 7), y: a.y + 1.5 };
      a.coolUntil = g.t + 6;
      spooked = true;
    }
  }
  if (spooked) {
    g.events.push({ type: 'spooked', x: g.lure.x, y: g.lure.y });
    say(g, 'Too early. Let it take the bait, strike when the line jerks.');
  }
}

function finishFight(g, res) {
  const f = g.fight;
  const a = f.fish;
  if (res.end === 'land') {
    g.landing = { t: 0, fish: a, legend: !!f.sp.legend };
    g.events.push({ type: 'landing', species: f.sp.id });
    setPhase(g, 'landing');
    return;
  }
  const why = lossText(res, f);
  g.fish = g.fish.filter((x) => x !== a || !res.reason);
  if (res.reason === 'slack' || res.reason === 'break') {
    const ghost = { ...a, state: 'flee', t: 0, fleeFor: 8, goal: { x: a.x + 10, y: a.y + 2 }, coolUntil: g.t + 10 };
    g.fish.push(ghost);
  }
  g.events.push({ type: 'lost', reason: res.reason, x: a.x, y: a.y });
  g.result = { kind: 'lost', reason: res.reason, text: why, species: f.sp.id, t: 0, show: 3.4 };
  g.fight = null;
  g.lure = null;
  setPhase(g, 'result');
}

function lossText(res, f) {
  const n = f.sp.name;
  if (res.reason === 'slack') return `${n} threw the hook: the line sat slack too long. Keep reeling when it turns in.`;
  if (res.reason === 'spool') return `${n} ran the reel dry. Lean against runs and give line before the end.`;
  if (res.detail === 'leap') return `Line snapped: you were reeling while ${n} leapt. Release the reel in the air.`;
  if (res.detail === 'dive') return `Line snapped: you held the reel through ${n}'s dive. Release when it dives.`;
  if (res.detail === 'run') return `Line snapped: ${n} ran unchecked. Lean against the run (A or D) first.`;
  return `Line snapped under too much tension. Ease off when the line turns red.`;
}

function stepLanding(g, dt) {
  const l = g.landing;
  l.t += dt;
  const dur = l.legend ? 2.6 : 1.5;
  if (l.t >= dur) {
    const a = l.fish;
    const entry = recordCatch(g, a);
    g.fish = g.fish.filter((x) => x !== a);
    g.events.push({ type: 'caught', entry, legend: l.legend });
    g.result = { kind: 'caught', entry, t: 0, show: l.legend ? 8 : entry.isNew ? 4.2 : 3.2 };
    g.landing = null;
    g.fight = null;
    g.lure = null;
    setPhase(g, 'result');
  }
}

export function step(g, inp, dt = STEP) {
  g.t += dt;
  g.tick += 1;
  g.phaseT += dt;
  g.noteT = Math.max(0, g.noteT - dt);
  if (g.events.length > 600) g.events.splice(0, 300);
  const p = g.phase;

  if (p === 'ready' || p === 'charge') {
    if (inp.aimTo != null) g.aim.ang = clamp(inp.aimTo, AIM_MIN, AIM_MAX);
    else if (inp.aimDelta) g.aim.ang = clamp(g.aim.ang + inp.aimDelta * dt * 0.9, AIM_MIN, AIM_MAX);
    if (inp.charge) {
      g.aim.power = Math.min(1, g.aim.power + dt * 0.95);
      if (p === 'ready') setPhase(g, 'charge');
    } else if (p === 'charge') {
      setPhase(g, 'cast');
    }
  } else if (p === 'cast') {
    if (g.phaseT >= 0.3) {
      launch(g);
      g.aim.power = 0;
    }
  } else if (p === 'flight' || p === 'fishing' || p === 'bite') {
    stepLure(g, inp, dt);
    if (g.phase !== 'ready') stepFish(g, dt);
    if (g.phase === 'fishing' && inp.strike) earlyStrike(g);
    if (g.phase === 'bite') stepBite(g, inp, dt);
  } else if (p === 'fight') {
    stepFish(g, dt);
    const f0 = g.fight;
    const res = stepFight(g, inp, dt);
    g.lure.x = f0.fish.x;
    g.lure.y = f0.fish.y;
    if (res) finishFight(g, res);
  } else if (p === 'landing') {
    stepFish(g, dt);
    stepLanding(g, dt);
  } else if (p === 'result') {
    stepFish(g, dt);
    g.result.t += dt;
    if (g.result.t > 0.8 && (inp.charge || inp.strike || g.result.t > g.result.show)) {
      g.result = null;
      setPhase(g, 'ready');
    }
  }
  if (g.phase === 'ready') g.aim.power = inp.charge ? g.aim.power : 0;
}

// Short contextual instruction for the on-screen ribbon, derived only from real state.
export function contextHint(g) {
  const f = g.fight;
  switch (g.phase) {
    case 'ready': return g.progress.totalCaught === 0 ? 'Aim with the mouse or W/S, hold SPACE (or the mouse) to charge, release to cast.' : 'Cast again. Pick bait for the fish you can see: keys 1 2 3.';
    case 'charge': return 'Release to cast. Farther needs more power and a higher arc.';
    case 'cast': case 'flight': return '';
    case 'fishing': {
      const watching = g.fish.some((a) => a.state === 'approach' || a.state === 'investigate');
      if (watching) return 'Something is watching the lure. Hold still, do not reel.';
      return 'Let it sink to the fish. SPACE retrieves; R recalls the lure to cast again. When the line jerks, strike.';
    }
    case 'bite': return 'BITE! Strike now: click or SPACE.';
    case 'fight': {
      const a = f.act;
      const tele = a.t < a.tele;
      if (f.r > 0.88) return 'Line near breaking. Release, or lean against the pull.';
      if (f.sp.pressure && f.phase === 1 && a.kind === 'rest') {
        return f.r < .44 ? 'Crown seal: hold Space to build green tension.' :
          f.r > .78 ? 'Ease off. The crown opens at steady green tension.' : 'Hold green tension to open the crown seal.';
      }
      if (a.kind === 'run') return tele ? `Run to the ${a.side > 0 ? 'right' : 'left'} coming. Lean ${a.side > 0 ? 'LEFT (A)' : 'RIGHT (D)'} and keep reeling.` : `Lean ${a.side > 0 ? 'LEFT (A)' : 'RIGHT (D)'} against the run.`;
      if (a.kind === 'dive') return tele ? 'It is about to dive. Release the reel.' : 'Diving. Release the reel, reel again when it stops.';
      if (a.kind === 'leap') return f.air ? 'In the air. Keep the reel released.' : 'It will leap. Release the reel.';
      if (a.kind === 'surge') return a.t < a.tele ? 'The tide is surging. Lean LEFT (A) and hold on.' : 'Surge. Lean LEFT (A), keep the line tight.';
      if (a.kind === 'turn') return 'It turns toward the boat. Reel fast, keep the line tight.';
      return 'It is tiring. Hold SPACE to reel.';
    }
    case 'landing': return '';
    case 'result': return g.result.kind === 'lost' ? g.result.text : '';
    default: return '';
  }
}

export { LAND_RANGE, tideAt, alarmNeighbours };
