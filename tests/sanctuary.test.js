import assert from 'node:assert/strict';
import test from 'node:test';
import { claimCommission, commissions } from '../game/sim/contracts.js';
import { REGIONS, SPECIES_BY_ID, gearFor, tideRising } from '../game/sim/data.js';
import { interest, spawnFish } from '../game/sim/ecosystem.js';
import { startFight, stepFight } from '../game/sim/fight.js';
import { createGame, purchase, selectBait, STEP, travel } from '../game/sim/game.js';
import { recordCatch, restore, serialize } from '../game/sim/ledger.js';
import { policies } from './harness.js';

const oldSpecies = ['silverling','coralParrot','kelpGrouper','sandSkate','needleBarracuda'];
function unlock(game) {
  for (const id of oldSpecies) game.progress.discovered[id] = { count:1, best:1, value:1 };
}

test('V2 save opens expedition and retains earned state; new save remembers port and claim', () => {
  const base = createGame();
  unlock(base);
  base.progress.coins=250;
  const old = restore(JSON.stringify({v:1, progress:base.progress, log:base.log}));
  const g=createGame({saved:old});
  assert.equal(g.regionId,'shoals');
  assert.equal(g.progress.coins,250);
  assert(!claimCommission(g.progress,'crown'));
  assert(claimCommission(g.progress,'reef'));
  assert(!claimCommission(g.progress,'reef'));
  assert.equal(g.progress.coins,305);
  assert(travel(g,'abyss'));
  assert(selectBait(g,'pearl'));
  assert(purchase(g,'drag'));
  const resumed=createGame({saved:restore(serialize(g))});
  assert.equal(resumed.regionId,'abyss');
  assert.equal(resumed.progress.coins,85);
  assert(resumed.progress.upgrades.drag);
  assert(commissions(resumed.progress).find(c=>c.id==='reef').paid);
  assert(gearFor({drag:true}).spike < gearFor().spike);
  assert(gearFor({drag:true}).reel < gearFor().reel);
});

test('each legendary can be recorded on the same day; caught legendary does not repopulate', () => {
  const g=createGame({region:'drop'});
  unlock(g);
  const seriph=g.fish.find(a=>a.sp.id==='seriphLeviathan');
  recordCatch(g,seriph);
  assert(travel(g,'abyss'));
  const monarch=g.fish.find(a=>a.sp.id==='abyssalMonarch');
  recordCatch(g,monarch);
  assert(claimCommission(g.progress,'crown'));
  assert(!claimCommission(g.progress,'crown'));
  assert.equal(g.log.catches.length,2);
  assert(travel(g,'drop'));
  assert(!g.fish.find(a=>a.sp.id==='seriphLeviathan'));
  assert(travel(g,'abyss'));
  assert(!g.fish.find(a=>a.sp.id==='abyssalMonarch'));
});

test('Sanctuary population has 8 species, with distinct bait and ebb-gated Monarch', () => {
  const g=createGame({region:'abyss',seed:5});
  assert.equal(Object.keys(REGIONS.abyss.spawn).length,8);
  for(const key of Object.keys(REGIONS.abyss.spawn)) assert(g.fish.some(a=>a.sp.id===key),key);
  const monarch=g.fish.find(a=>a.sp.id==='abyssalMonarch');
  assert(!tideRising(g.region,0));
  g.lure={bait:'pearl',x:25,y:19,speed:0};
  const prime=interest(monarch,g);
  assert(prime>.9);
  g.lure.x=34;
  assert(interest(monarch,g)<prime);
  g.lure.bait='jig';
  assert.equal(interest(monarch,g),0);
  g.lure.bait='pearl';
  g.t=g.region.tidePeriod/2;
  assert(tideRising(g.region,g.t));
  assert.equal(interest(monarch,g),0);
  assert.equal(Object.keys(SPECIES_BY_ID).length,16);
});

function fight(seed, adaptive) {
  const g=createGame({region:'abyss', seed});
  g.gear=gearFor({braid:true,gears:true,drag:true});
  const a=spawnFish(g,'abyssalMonarch');
  Object.assign(a,{x:24,y:16});
  const f=startFight(g,a,'deep');
  g.fight=f;
  const phases=new Set();
  let outcome='timeout';
  for(let tick=0;tick<7200;tick++) {
    g.t+=STEP;
    phases.add(f.phase);
    const inp=adaptive?policies.adaptive(g):{reel:true,lean:0};
    const result=stepFight(g,inp,STEP);
    if(result){outcome=result.end==='land'?'land':result.reason;break;}
  }
  return {outcome, phases:[...phases]};
}

test('Crown Seal admits a skilled clear and denies brute reeling', () => {
  const careful=[], aggressive=[];
  for(let seed=1;seed<=16;seed++) {
    careful.push(fight(seed,true));
    aggressive.push(fight(seed,false));
  }
  const wins=rs=>rs.filter(row=>row.outcome==='land').length;
  console.log('Monarch isolated battle:',{adaptive:wins(careful),aggressive:wins(aggressive),perPolicy:careful.length});
  assert(wins(careful)>wins(aggressive));
  assert(careful.some(row=>row.outcome==='land'&&row.phases.length===3));
});
