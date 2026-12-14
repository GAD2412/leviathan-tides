// Tuned data tables: regions, baits, gear upgrades and the eight species. The simulation reads these; nothing here draws.
import { lerp } from './rng.js';
import { SANCTUARY, SANCTUARY_SPECIES } from './sanctuary.js';

export const TIP_HEIGHT = 3.2; // rod tip height above the water, metres
export const MAX_LINE = 62; // metres of line on the reel
export const LAND_RANGE = 4.3; // line length (rod tip to fish) at which a fish can be landed; the tip sits 3.2 m above water

export function lerpTable(table, x) {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    if (x <= table[i][0]) {
      const [x0, y0] = table[i - 1];
      const [x1, y1] = table[i];
      return lerp(y0, y1, (x - x0) / (x1 - x0));
    }
  }
  return table[table.length - 1][1];
}

export const REGIONS = {
  shoals: {
    id: 'shoals',
    name: 'Sunlit Shoals',
    blurb: 'Warm terraces, kelp and coral. Calm water, honest fish.',
    unlockAt: 0,
    maxDepth: 17,
    pxPerM: 24, // vertical pixels per metre when drawn
    floor: [[0, 3.6], [8, 3.9], [14, 6.2], [22, 6.8], [30, 9.8], [38, 10.4], [46, 13.6], [62, 15.2]],
    kelp: [[12, 24], [40, 50]],
    current: 0.25,
    tidePeriod: 95,
    tidePhase: -0.9,
    weather: 'sun',
    spawn: { silverling: 12, coralParrot: 4, kelpGrouper: 3, sandSkate: 2, needleBarracuda: 2 },
  },
  drop: {
    id: 'drop',
    name: 'Stormgate Drop',
    blurb: 'A drowned shelf falls into the dark. The tide wakes what sleeps there.',
    unlockAt: 4, // species discovered
    maxDepth: 44,
    pxPerM: 10.4,
    floor: [[0, 5], [8, 6.5], [14, 13], [20, 23], [28, 35], [36, 41], [62, 44]],
    kelp: [[9, 17]],
    current: 0.7,
    tidePeriod: 70,
    tidePhase: -0.5,
    weather: 'storm',
    spawn: { needleBarracuda: 3, skipjack: 4, lanternAngler: 3, kelpGrouper: 1, seriphLeviathan: 1 },
  },
  abyss: SANCTUARY,
};

export const tideAt = (region, t) => 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / region.tidePeriod + region.tidePhase);
export const floorAt = (region, x) => lerpTable(region.floor, x);
export const tideRising =(region, t) => Math.cos((2 * Math.PI * t) / region.tidePeriod + region.tidePhase) > 0;

export const BAITS = {
  krill: { id: 'krill', name: 'Reef Krill', sink: 1.15, retrieve: 3.2, flash: 0.1, glow: 0, unlockAt: 0, tip: 'Drifts down slowly. Shoal and reef fish.' },
  spoon: { id: 'spoon', name: 'Flash Spoon', sink: 0.8, retrieve: 5.2, flash: 1, glow: 0, unlockAt: 1, tip: 'Flashes when reeled fast. Predators.' },
  jig: { id: 'jig', name: 'Glow Jig', sink: 3.6, retrieve: 3.4, flash: 0.15, glow: 1, unlockAt: 4, tip: 'Sinks fast and glows. Deep dwellers.' },
  pearl: { id: 'pearl', name: 'Scent Pearl', sink: 2.2, retrieve: 3.15, flash: 0, glow: .18, unlockAt: 5, tip: 'Slow-sinking scent for the Sanctuary; keep it still on the ebb.' },
};

export const UPGRADES = {
  braid: { id: 'braid', name: 'Braided Line', cost: 90, tip: 'Breaks at 30% more load, but spikes harder.' },
  gears: { id: 'gears', name: 'Geared Reel', cost: 140, tip: 'Casts 25% farther and retrieves 30% faster, but tension builds faster.' },
  drag: { id: 'drag', name: 'Cushion Drag', cost: 220, tip: 'Softens tension spikes at the cost of retrieval speed. Fits any reel.' },
};

export function gearFor(upgrades = {}) {
  return {
    strength: upgrades.braid ? 1.3 : 1,
    spike: (upgrades.braid ? 1.15 : 1) * (upgrades.drag ? .8 : 1),
    reel: (upgrades.gears ? 1.3 : 1) * (upgrades.drag ? .92 : 1),
    reelLoad: upgrades.gears ? 0.46 : 0.36,
    castPower: upgrades.gears ? 1.12 : 1, // launch speed multiplier: range grows with its square (+25%)
  };
}

const none = { krill: 0, spoon: 0, jig: 0 };

// zone: where the fish lives. runBias: where its runs head (kelp = toward the nearest kelp bed).
export const SPECIES = [
  {
    id: 'silverling', name: 'Silverling', rarity: 'Common', regions: ['shoals'], kg: [0.2, 0.7], price: 38, school: 6,
    zone: 'surface', depth: [1.2, 5], x: [6, 40], bait: { ...none, krill: 1, spoon: 0.3 }, motion: 'slow',
    sense: 7, speed: 2.2, power: 0.36, stamina: 6, biteWindow: 1.2, caution: 0.7, runBias: 'random',
    pattern: { run: 0.35, dive: 0, leap: 0, turn: 0.5, rest: 0.15 }, runSpeed: 5, diveSpeed: 3, runDur: [0.8, 1.4],
    hint: 'Shoals near the surface. Krill, held still.',
  },
  {
    id: 'coralParrot', name: 'Coral Parrotfish', rarity: 'Common', regions: ['shoals'], kg: [0.8, 2.4], price: 36, school: 1,
    zone: 'floor', depth: [4, 12], x: [8, 38], bait: { ...none, krill: 0.9, spoon: 0.2, jig: 0.2 }, motion: 'slow',
    sense: 6, speed: 1.4, power: 0.5, stamina: 11, biteWindow: 1.0, caution: 1, runBias: 'kelp',
    pattern: { run: 0.4, dive: 0.35, leap: 0, turn: 0.15, rest: 0.1 }, runSpeed: 5.5, diveSpeed: 4, runDur: [1, 1.8],
    hint: 'Grazes the reef terraces. Bait low and slow.',
  },
  {
    id: 'kelpGrouper', name: 'Kelp Grouper', rarity: 'Uncommon', regions: ['shoals', 'drop'], kg: [3, 9], price: 22, school: 1,
    zone: 'kelp', depth: [4, 15], x: [12, 50], bait: { ...none, krill: 0.55, spoon: 0.5, jig: 0.4 }, motion: 'any',
    sense: 5, speed: 1.0, power: 0.74, stamina: 20, biteWindow: 0.9, caution: 1.2, runBias: 'kelp',
    pattern: { run: 0.5, dive: 0.3, leap: 0, turn: 0.1, rest: 0.1 }, runSpeed: 6, diveSpeed: 5, runDur: [1.4, 2.4],
    hint: 'Ambushes from the kelp. It runs for cover: lean against it.',
  },
  {
    id: 'sandSkate', name: 'Fanwing Skate', rarity: 'Uncommon', regions: ['shoals'], kg: [3, 12], price: 17, school: 1,
    zone: 'floor', depth: [8, 16], x: [26, 58], bait: { ...none, krill: 0.65, jig: 0.55 }, motion: 'slow',
    sense: 5, speed: 0.9, power: 0.62, stamina: 24, biteWindow: 1.3, caution: 1.4, runBias: 'open',
    pattern: { run: 0.15, dive: 0.45, leap: 0, turn: 0.1, rest: 0.3 }, runSpeed: 3.2, diveSpeed: 3.2, runDur: [1.6, 2.6], steady: 0.34,
    hint: 'Hugs the sand. A steady dead weight: pump and reel.',
  },
  {
    id: 'needleBarracuda', name: 'Needle Barracuda', rarity: 'Uncommon', regions: ['shoals', 'drop'], kg: [1.5, 5], price: 26, school: 1,
    zone: 'surface', depth: [0.8, 6], x: [10, 55], bait: { ...none, krill: 0.15, spoon: 1, jig: 0.1 }, motion: 'fast',
    sense: 9, speed: 3.4, power: 0.7, stamina: 13, biteWindow: 0.75, caution: 0.5, runBias: 'open',
    pattern: { run: 0.35, dive: 0, leap: 0.45, turn: 0.2, rest: 0 }, runSpeed: 9, diveSpeed: 4, runDur: [0.7, 1.2],
    hint: 'Chases fast flashes near the surface. It will leap: give line.',
  },
  {
    id: 'skipjack', name: 'Bluewake Skipjack', rarity: 'Rare', regions: ['drop'], kg: [4, 14], price: 15, school: 1,
    zone: 'mid', depth: [6, 20], x: [14, 56], bait: { ...none, krill: 0.25, spoon: 0.9, jig: 0.35 }, motion: 'fast',
    sense: 10, speed: 4, power: 0.88, stamina: 24, biteWindow: 0.7, caution: 0.6, runBias: 'open',
    pattern: { run: 0.55, dive: 0.1, leap: 0.25, turn: 0.1, rest: 0 }, runSpeed: 10, diveSpeed: 5, runDur: [2, 3.4],
    hint: 'Long runs into open water. Lean hard, then reel.',
  },
  {
    id: 'lanternAngler', name: 'Lantern Angler', rarity: 'Rare', regions: ['drop'], kg: [3, 11], price: 24, school: 1,
    zone: 'deep', depth: [22, 40], x: [24, 58], bait: { ...none, krill: 0.1, spoon: 0, jig: 1 }, motion: 'slow',
    sense: 8, speed: 0.9, power: 0.84, stamina: 24, biteWindow: 1.0, caution: 1.2, runBias: 'random',
    pattern: { run: 0.2, dive: 0.55, leap: 0, turn: 0.15, rest: 0.1 }, runSpeed: 5, diveSpeed: 6.5, runDur: [1.2, 2],
    hint: 'Drawn to a glowing jig in the dark water. It dives: ease off.',
  },
  {
    id: 'seriphLeviathan', name: 'Seriph Leviathan', rarity: 'Legendary', regions: ['drop'], kg: [180, 260], price: 2.6, school: 1,
    zone: 'deep', depth: [15, 31], x: [30, 58], bait: { ...none, krill: 0, spoon: 0.12, jig: 1 }, motion: 'slow',
    sense: 11, speed: 1.6, power: 1.0, stamina: 90, biteWindow: 0.95, caution: 1.6, runBias: 'open',
    pattern: { run: 0.55, dive: 0.15, leap: 0, turn: 0.1, rest: 0.2 }, runSpeed: 8, diveSpeed: 6, runDur: [2.6, 3.4], legend: true,
    hint: 'Wakes only on the high tide, drawn by the glow jig. Armoured: break the plates, then survive the surge.',
  },
];

SPECIES.push(...SANCTUARY_SPECIES);

export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
