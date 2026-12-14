// A sheltered volcanic lagoon. On the ebb, water carries scent out of the vents.
export const SANCTUARY = {
  id: 'abyss',
  name: 'Abyssal Sanctuary',
  blurb: 'Falling tide, mineral vents and soft-bodied fish. Drift a Scent Pearl into the plume.',
  unlockAt: 5,
  maxDepth: 41,
  pxPerM: 10.9,
  floor: [[0,5],[8,8],[15,20],[23,31],[34,39],[45,35],[53,28],[62,31]],
  kelp: [[12,21],[43,49]],
  current: .96,
  tidePeriod: 76,
  tidePhase: 2.86,
  weather: 'dusk',
  spawn: { glassMinnow: 9, ribbonEel: 3, roseBatfish: 3, ventSturgeon: 2, dawnMackerel: 4, pagodaLionfish: 2, lanternSole: 2, abyssalMonarch: 1 },
};

export const SANCTUARY_SPECIES = [
  {
    id:'glassMinnow', name:'Prism Glassfish', rarity:'Common', regions:['abyss'],
    kg:[.3,1.2], price:49, school:4, zone:'surface', depth:[2,9], x:[8,33],
    bait:{krill:.95,spoon:.32,pearl:.28}, motion:'slow', sense:7, speed:2.7,
    power:.43, stamina:8, biteWindow:1.2, caution:.6, runBias:'random',
    pattern:{run:.22,turn:.58,rest:.2}, runSpeed:5.5, diveSpeed:3, runDur:[.6,1.1],
    hint:'Glass shoals skim the rim. Let krill drift through the school.',
  },
  {
    id:'ribbonEel', name:'Violet Ribbon Eel', rarity:'Uncommon', regions:['abyss'],
    kg:[1.9,5.6], price:25, school:1, zone:'kelp', depth:[6,18], x:[13,45],
    bait:{krill:.15,spoon:.86,jig:.33,pearl:.18}, motion:'fast', sense:9, speed:3.1,
    power:.68, stamina:17, biteWindow:.85, caution:.75, runBias:'kelp',
    pattern:{run:.48,dive:.32,turn:.2}, runSpeed:6, diveSpeed:5.4, runDur:[1.2,1.7],
    hint:'Twitch a Flash Spoon beside kelp. It alternates dives and sharp sideways runs.',
  },
  {
    id:'roseBatfish', name:'Saffron Batfish', rarity:'Uncommon', regions:['abyss'],
    kg:[2.5,8], price:28, school:1, zone:'floor', depth:[13,28], x:[15,39],
    bait:{krill:.23,jig:.4,pearl:.94}, motion:'slow', sense:9, speed:1.4,
    power:.55, stamina:21, biteWindow:1.22, caution:.9, runBias:'kelp',
    pattern:{dive:.4,turn:.2,rest:.4}, runSpeed:4.4, diveSpeed:5.9, runDur:[.8,1.4],
    hint:'Lower a Scent Pearl to the terrace. It holds position, then dives.',
  },
  {
    id:'ventSturgeon', name:'Chimney Sturgeon', rarity:'Rare', regions:['abyss'],
    kg:[8,26], price:20, school:1, zone:'deep', depth:[21,36], x:[23,54],
    bait:{jig:.9,pearl:.31}, motion:'slow', sense:9, speed:1.85,
    power:.83, stamina:28, biteWindow:1.02, caution:1, runBias:'open',
    pattern:{run:.38,dive:.48,rest:.14}, runSpeed:7.1, diveSpeed:6, runDur:[1.6,2.7],
    hint:'Drop a Glow Jig to the vents. Reel on the pause, release on the sustained dive.',
  },
  {
    id:'dawnMackerel', name:'Sunspoke Mackerel', rarity:'Common', regions:['abyss'],
    kg:[.8,2.4], price:38, school:4, zone:'surface', depth:[3,8], x:[27,56],
    bait:{spoon:.96,krill:.14}, motion:'fast', sense:9, speed:3.7,
    power:.48, stamina:11, biteWindow:.82, caution:.7, runBias:'open',
    pattern:{run:.68,leap:.16,turn:.16}, runSpeed:7.3, diveSpeed:3, runDur:[.75,1.25],
    hint:'Wake the silver shoal with a moving spoon. It runs in short bursts toward open water.',
  },
  {
    id:'pagodaLionfish', name:'Pagoda Lionfish', rarity:'Rare', regions:['abyss'],
    kg:[1.7,4.2], price:53, school:1, zone:'kelp', depth:[11,20], x:[12,39],
    bait:{pearl:.74,krill:.7,jig:.24}, motion:'slow', sense:8, speed:1.3,
    power:.6, stamina:16, biteWindow:1.5, caution:.9, runBias:'kelp',
    pattern:{dive:.24,turn:.5,rest:.26}, runSpeed:4.1, diveSpeed:4.8, runDur:[.9,1.6],
    hint:'Offer a still lure by the kelp. Tend the line when it rolls toward the boat.',
  },
  {
    id:'lanternSole', name:'Ember Sole', rarity:'Rare', regions:['abyss'],
    kg:[6,14], price:25, school:1, zone:'floor', depth:[22,35], x:[26,52],
    bait:{jig:.58,pearl:.67}, motion:'slow', sense:7, speed:1.1,
    power:.74, stamina:22, biteWindow:.94, caution:1.12, runBias:'kelp',
    pattern:{run:.21,dive:.62,rest:.17}, runSpeed:4.8, diveSpeed:7.2, runDur:[.9,1.55],
    hint:'Let a jig rest against the deep slope. It dives repeatedly rather than running for open water.',
  },
  {
    id:'abyssalMonarch', name:'Abyssal Monarch', rarity:'Legendary', regions:['abyss'],
    kg:[105,158], price:4.7, school:1, zone:'mid', depth:[10,24], x:[22,40],
    bait:{pearl:1}, motion:'slow', sense:15, speed:2.1, tide:'ebb', vent:true,
    power:.78, stamina:45, biteWindow:1.22, caution:1.15, runBias:'random',
    pattern:{dive:.36,run:.23,rest:.41}, runSpeed:6.1, diveSpeed:6.5, runDur:[1.45,2.2],
    legend:true, pressure:true, sequence:['rest','dive','rest','run','leap','rest'],
    hint:'On the falling tide, sink a still Scent Pearl. Hold green tension through its orbit; release for the Crown Dive.',
  },
];

export function ventPlume(x,y) {
  const nearest = Math.min(Math.abs(x-25),Math.abs(x-43),Math.abs(x-57));
  return Math.max(0,1-nearest/12) * Math.max(0,Math.min(1,(y-6)/14));
}
