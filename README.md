# Twinlight Atelier — Spot the Forgery

[![make.fun bounty](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/wantakimax6/twinlight-atelier-spot-the-forgery/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/wantakimax6/twinlight-atelier-spot-the-forgery/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)

An original spot-the-difference game built for the make.fun bounty
[Make the best spot the difference game](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400).

A master forger repaints beloved scenes overnight. You are the atelier's night
inspector with a twin-lens loupe: the original hangs on the left, the forgery
on the right, and every change is real, findable and fair. Ring each difference
on either picture before the clock runs out — three false rings and the forgery
escapes.

## What's inside

- **12 hand-tuned forgeries** across five scene families — Amber Atelier, Teal
  Harbor, Crimson Theatre, Emerald Greenhouse, Violet Observatory — plus a
  date-seeded **Forgery of the Day** and an **Endless Inspection** mode with
  rising difference counts.
- **Dense illustrated scenes**: every panel is composed deterministically from
  185–205 placed vector elements (storefronts, lit windows, painted signs,
  lamps, props, strolling characters, bunting, birds, sky detail). No raster
  art, no blur, crisp at any size.
- **Real mutations, 5–9 per level**: missing props, far-jump color swaps, moved
  objects, altered sign wording, flipped awning stripes, changed window and
  lamp light, vanished hats, a clock that tells a different time.
- **Broadcast HUD**: timer bar, score, combo streak with a draining combo
  window, mistake seals, hint charges, found pips, a numbered checklist rail
  with a big remaining counter, and a live inspector commentary ticker.
- **Hints that narrow**: first a quadrant pulses, then the circle tightens —
  never a straight reveal on the first press.
- **2.1x zoom loupe** (hold `L`, right mouse button, or the loupe button;
  arrow keys steer, Space rings), pause / restart / how-to overlays, results
  with star breakdown, stars and unlocks saved in `localStorage`.
- **Synthesized WebAudio**: chimes that climb with your combo, mistake thuds,
  hint shimmers, a quiet atelier pad, mute with `M`. No audio files.
- **Mobile layout**: panels stack vertically on portrait screens with big tap
  targets for hint, loupe and pause.
- **Self-test**: open `?selftest=1` and the game pixel-verifies that every
  declared difference in every level (plus daily and endless samples) actually
  renders differently between original and forgery.

## Play

Static files, no build step, no network:

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

or open `game/index.html` from any static HTTP server. Keyboard and mouse, or
touch: click/tap a difference on either picture, `H` hint, `L` loupe,
`P` pause, `M` mute.

## Verify

```sh
node tools/verify.mjs shots   # self-test + real-click playthrough + screenshots
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in bundle + dossier
```

## Layout

- `game/` — the playable game (`index.html` + ES modules in `game/src/`:
  `data.js` families/levels/commentary, `scene.js` deterministic composition
  and forgery mutations, `draw.js` vector painters, `audio.js` WebAudio,
  `main.js` screens/HUD/input/self-test, `rng.js` seeded randomness)
- `main.ts` — validates the entry, copies `game/` + `screenshots/` to the
  output and writes the dossier with `vendor/makefun-game.ts`
- `screenshots/` — four real renders: cover (mid-level, rings + counter),
  level map, loupe in action, results
- `tools/verify.mjs` — headless verification and screenshot capture

MIT licensed. All art, names, sounds and scenes are original to this entry.
