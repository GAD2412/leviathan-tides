// Seeded policy checks on the deterministic simulation: skilled play must beat careless play.
import assert from 'node:assert/strict';
import { runFights, castOnce } from './harness.js';
import { advanceCast, castRange, castVelocity, createGame, STEP, step } from '../game/sim/game.js';
import { tideAt, gearFor, TIP_HEIGHT } from '../game/sim/data.js';

const tally = (policy, o) => {
  const t = { caught: 0, lost: 0, secs: 0 };
  for (const seed of [31, 32, 33, 34, 35, 36]) {
    const { stats } = runFights({ seed, policy, casts: 8, hold: 25, ...o });
    t.caught += stats.caught; t.lost += stats.lost; t.secs += stats.secs;
  }
  return { ...t, per: t.secs / Math.max(1, t.caught) };
};

// Bait is the one the matrix asked for, not an override.
const g0 = createGame({ seed: 1 });
g0.bait = 'spoon';
castOnce(g0, { dist: 20, hold: 1 });
assert.equal(g0.bait, 'spoon');

// Beginner fish are reliable with krill; careless reeling snaps the line.
const shoals = { bait: 'krill', dist: 34, region: 'shoals' };
const a = tally('adaptive', shoals), g = tally('aggressive', shoals);
console.log('krill adaptive', a, 'aggressive', g);
assert(a.caught >= 44 && a.lost <= 4);
assert(a.caught > g.caught + 4 && g.lost > a.lost + 4);

// Lean matters outside the legendary: right direction ends fights sooner, wrong direction loses fish on the Drop.
const sp = { bait: 'spoon', dist: 28, region: 'shoals' };
const as = tally('adaptive', sp), ws = tally('wrongWay', sp);
console.log('spoon adaptive', as, 'wrongWay', ws);
assert(ws.per > as.per * 1.2, 'counter-leaning shortens fights');
const dr = { bait: 'spoon', dist: 24, region: 'drop' };
const ad = tally('adaptive', dr), wd = tally('wrongWay', dr);
console.log('drop adaptive', ad, 'wrongWay', wd);
assert(wd.lost > ad.lost + 5 && ad.caught >= 40);
assert(wd.caught >= 25, 'wrong lean is punished, not fatal');

// Legendary demands agency: adaptive play lands it far more often than wrong-way play.
const legend = (policy) => {
  let n = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const g = createGame({ seed, region: 'drop' });
    g.fish = g.fish.filter((f) => f.sp.legend);
    while (tideAt(g.region, g.t) < 0.7) g.t += 1;
    g.bait = 'jig';
    if (castOnce(g, { dist: 30, policy, hold: 60 }).phase === 'caught') n++;
  }
  return n;
};
const la = legend('adaptive'), lw = legend('wrongWay');
console.log('legend adaptive', la, 'wrongWay', lw);
assert(la >= lw + 6);

// Geared Reel extends reach at the same charge.
const base = createGame({ seed: 1 }), geared = createGame({ seed: 1 });
geared.gear = gearFor({ gears: true });
assert(castRange(geared, 0.78, 1) > castRange(base, 0.78, 1) * 1.2);

// The on-screen trajectory uses the live cast integrator and the current reel.
for (const upgrades of [{}, { gears: true }]) {
  const game = createGame({ seed: 11 });
  game.gear = gearFor(upgrades);
  for (let t = 0; t < 40; t++) step(game, { aimTo: .78, charge: true });
  const velocity = castVelocity(game);
  const preview = { x: 0, y: -TIP_HEIGHT, vx: velocity.x, vy: velocity.y };
  for (let frames = 0; frames < 60 && game.phase !== 'flight'; frames++) step(game, {});
  assert.equal(game.phase, 'flight');
  for (let frames = 0; frames < 10; frames++) {
    advanceCast(preview, STEP);
    step(game, {});
    assert.equal(game.phase, 'flight');
    assert.equal(preview.x, game.lure.x);
    assert.equal(preview.y, game.lure.y);
  }
}

// First hook: every field the renderer and UI read is finite before stepFight has ever run (Seriph hook regression).
import { startFight, lineDistance } from '../game/sim/fight.js';
import { spawnFish } from '../game/sim/ecosystem.js';
for (const id of ['silverling', 'seriphLeviathan']) {
  const h = createGame({ seed: 3, region: 'drop' });
  const fish = spawnFish(h, id);
  fish.x = 30; fish.y = 20;
  const f = startFight(h, fish, 'deep');
  assert(Number.isFinite(f.r) && f.r === f.T / h.gear.strength, id + ' initial ratio');
  assert.equal(f.dist, lineDistance(fish));
  assert(Number.isFinite(f.dist) && f.dist > 0);
  assert(Number.isFinite(f.stamina / f.max) && Number.isFinite(f.slack));
}

// Determinism.
const x = runFights({ seed: 5, policy: 'adaptive', bait: 'krill', dist: 20, casts: 4 }).stats;
const y = runFights({ seed: 5, policy: 'adaptive', bait: 'krill', dist: 20, casts: 4 }).stats;
assert.deepEqual(x, y);
console.log('ok');
