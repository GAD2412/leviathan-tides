// Catch resolution, the day's log, the species catalogue, unlocks, the shop and (de)serialisation.
import { BAITS, REGIONS, SPECIES, UPGRADES } from './data.js';

export const SAVE_KEY = 'leviathan-tides-v1';

export function freshProgress() {
  return { coins: 0, day: 1, discovered: {}, upgrades: {}, totalCaught: 0, legendDay: 0 };
}

export const discoveredCount = (p) => Object.keys(p.discovered).length;
export const baitUnlocked = (p, id) => discoveredCount(p) >= BAITS[id].unlockAt;
export const regionUnlocked = (p, id) => discoveredCount(p) >= REGIONS[id].unlockAt;

export function fishValue(sp, kg) {
  const rel = (kg - sp.kg[0]) / (sp.kg[1] - sp.kg[0]);
  return Math.max(1, Math.round(kg * sp.price * (0.9 + 0.2 * rel)));
}

// Record exactly one catch; returns the entry the celebration shows.
export function recordCatch(g, fish) {
  const sp = fish.sp;
  const kg = Math.round(fish.kg * 100) / 100;
  const value = fishValue(sp, kg);
  const p = g.progress;
  const prev = p.discovered[sp.id];
  const entry = { id: sp.id, name: sp.name, kg, value, rarity: sp.rarity, isNew: !prev, record: !!prev && kg > prev.best };
  p.discovered[sp.id] = { count: (prev?.count ?? 0) + 1, best: Math.max(prev?.best ?? 0, kg), value: (prev?.value ?? 0) + value };
  p.coins += value;
  p.totalCaught += 1;
  if (sp.legend) {
    (p.legendDays ??= {})[sp.id] = p.day;
    if (sp.id === 'seriphLeviathan') p.legendDay = p.day;
  }
  g.log.catches.push({ id: sp.id, kg, value });
  g.log.value += value;
  entry.number = g.log.catches.length;
  entry.dayValue = g.log.value;
  entry.unlocked = entry.isNew ? unlocksAt(p) : []; // only a new species can raise the count
  return entry;
}

// What the discovery count has just opened up (shown once in the celebration).
function unlocksAt(p) {
  const n = discoveredCount(p);
  const out = [];
  for (const b of Object.values(BAITS)) if (b.unlockAt > 0 && b.unlockAt === n) out.push(b.name);
  for (const r of Object.values(REGIONS)) if (r.unlockAt > 0 && r.unlockAt === n) out.push(r.name);
  return out;
}

export function buyUpgrade(g, id) {
  const up = UPGRADES[id];
  const p = g.progress;
  if (!up || p.upgrades[id] || p.coins < up.cost) return false;
  p.coins -= up.cost;
  p.upgrades[id] = true;
  return true;
}

export const catalogue = (p) => SPECIES.map((sp) => ({ sp, found: p.discovered[sp.id] ?? null }));

export function serialize(g) {
  return JSON.stringify({ v: 1, region: g.regionId, progress: g.progress, log: g.log });
}

export function restore(text) {
  try {
    const d = JSON.parse(text);
    if (d.v !== 1 || !d.progress || !d.log) return null;
    return d;
  } catch {
    return null;
  }
}
