// Seeded balance matrix: node tests/balance.js
import { runFights } from './harness.js';
const rows = [
  ['shoals', 'krill', 18], ['shoals', 'krill', 34], ['shoals', 'spoon', 28], ['shoals', 'jig', 40],
  ['drop', 'spoon', 24], ['drop', 'jig', 30], ['drop', 'jig', 40], ['drop', 'krill', 20],
];
for (const [region, bait, dist] of rows) {
  for (const policy of ['adaptive', 'aggressive', 'conservative', 'wrongWay']) {
    let tot = { caught: 0, lost: 0, nobite: 0, byReason: {}, bySpecies: {} };
    for (const seed of [11, 12, 13]) {
      const { stats } = runFights({ seed, policy, bait, dist, region, casts: 8, hold: 25 });
      tot.caught += stats.caught; tot.lost += stats.lost; tot.nobite += stats.nobite;
      for (const k in stats.byReason) tot.byReason[k] = (tot.byReason[k] || 0) + stats.byReason[k];
      for (const k in stats.bySpecies) tot.bySpecies[k] = (tot.bySpecies[k] || 0) + stats.bySpecies[k];
    }
    console.log(region, bait, dist, policy.padEnd(12), `c${tot.caught} l${tot.lost} n${tot.nobite}`, JSON.stringify(tot.byReason), JSON.stringify(tot.bySpecies));
  }
}
