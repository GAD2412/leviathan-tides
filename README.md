# Leviathan Tides

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/GAD2412/leviathan-tides/rank.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/GAD2412/leviathan-tides/reward.svg)](https://make.fun/c/best-fishing-game-20261213-1200)

A side-cutaway fishing game: read the living reef, pick bait, cast, hook the bite, and fight each species its own way. Three waters, sixteen fish species, and two legendary encounters with different counterplay.

Sail from Sunlit Shoals to Stormgate Drop and, after five discoveries, Abyssal Sanctuary. On the ebb, let a Scent Pearl sink near a mineral vent to approach the Abyssal Monarch. Hold green tension to open its crown seals, then respond to its dives and leaps. Commissions reward distinct discoveries and the Monarch catch. Cushion Drag trades retrieve speed for a softer tension spike. Earlier saves keep catches, gear, and coin balances.

Fish animation follows live velocity, the hooked line meets the drawn mouth, and the cast guide shares the live lure's flight step.

## Play

Plain static files, offline, no build: `node serve.ts` then open http://localhost:8080.

| Input | Action |
| --- | --- |
| Mouse / W S | Aim the cast |
| Hold Space or mouse button | Charge the cast, release to cast; hold to reel once hooked |
| Space or click on the BITE flash | Set the hook |
| A / D | Lean against the fish's run (counter the direction shown by the chevrons) |
| 1 2 3 | Choose bait (spoon and jig unlock by discovering species) |
| L | Fishing log: day's value, catalogue, upgrades, travel |
| M | Mute |

## Tests

`node tests/policies.test.js` runs seeded fight policies (adaptive, aggressive, conservative, wrong-way) against the deterministic simulation in `game/sim/`. `node tests/balance.js` prints the balance matrix. `node --test tests/sanctuary.test.js` checks the new tide, battle, ledger, rewards and save behavior.

## Layout

- `game/sim/` fixed-step simulation: species and region data, ecosystem behaviour, fight model, ledger.
- `game/render/` procedural Canvas drawing: cached scene, articulated fish, rig, effects.
- `main.ts` copies `game/` and `screenshots/` and writes the dossier with the unchanged `vendor/makefun-game.ts`.

MIT licensed.
