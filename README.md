# Emberline Watch

[![Rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/hklkalok/emberline-watch-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![Reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/hklkalok/emberline-watch-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![Competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/hklkalok/emberline-watch-tactics/competition.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game built for the make.fun bounty:
https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

Five lantern-keepers hold a mountain pass at dusk against the ash-wraiths.
A stream splits the 12×9 map and one road bridge is the only crossing, so
where you stand matters as much as how hard you hit.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No build step, no network requests, no external assets — every unit,
tile and sound is drawn or synthesized in code.

- **Goal:** rout every ash-wraith. If all five keepers fall, the pass is lost.
- **Your phase:** each keeper may move once and act once, in any order.
  Click a keeper — blue tiles show movement (with path and cost preview),
  red rings show foes in strike range.
- **Forecast:** click a foe in range to see damage, hit %, crit chance and the
  counterattack before you commit. Click again (or ATTACK) to strike.
- **The squad:** Warden (tank, Shield Bash stuns), Archer (range 2–3,
  Piercing Shot), Pyre Mage (splashing fire, Ember Nova), Scout (fast,
  Backstab), Mender (heals, weak bolt). Abilities have cooldowns.
- **Terrain:** pine forest gives cover (+2 DEF, −20% to be hit) but is slow;
  hills give +1 DEF and +1 range to ranged units; the cold stream is
  impassable; ending a turn on the lantern shrine mends 6 HP.
- **The wraiths:** Husks shamble, Spitters poison at range 2, the Brute
  crushes, Shades flank the wounded. They hunt the nearest and weakest
  keeper, take kills when offered, and avoid bunching up in nova range.
- **Controls:** mouse to select / move / attack; arrows or WASD + Enter for a
  keyboard cursor; Tab cycles keepers who can still act; Space waits;
  E ends the turn; Esc cancels. Undo a move before acting.
- **Difficulty:** Story (7 weaker wraiths), Standard (8), Hard (9 stronger).
  Victory is graded S/A/B/C on rounds used and keepers standing.

## Layout

- `game/` — the static game (`index.html` + `js/` classic scripts, split by
  job: data, audio, board rules, rendering, wraith AI, controller).
- `screenshots/` — four 1280×800 renders of the game itself.
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to
  `MAKEFUN_OUTPUT_DIR` (or `/output`), restores any missing screenshot PNGs
  from `screenshots-data.ts`, and writes `dossier.json`.
- `vendor/makefun-game.ts` — the competition kit's dossier builder, unchanged.

## Licence

MIT — see `LICENSE`.
