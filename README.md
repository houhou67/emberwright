# Emberwright

[![Best turn-based tactics game](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![make.fun rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/houhou67/emberwright/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![make.fun reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/houhou67/emberwright/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A small turn-based tactics game for the make.fun bounty [Best turn-based tactics
game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600): a 9x7 grid, three of yours against six of
the rust, a visible turn order, and a map that ends when one side is gone.

## The game

- `game/index.html` plus its ES modules under `game/src/`, served from `game/` as the site root.
- Keyboard and mouse: click a unit of yours, click a lit tile to step, click a ringed enemy to strike.
  `Space` ends your turn, `1`/`2`/`3` picks a unit, `R` restarts.
- No build step, no network request, no external asset: flat-colour canvas, synthesised blips from the
  Web Audio API, every file under `game/`.

## Run it

```bash
node serve.ts --port 8080    # then open http://localhost:8080
```

## Tests

```bash
node test-run.mjs      # the rules: movement, reach, the turn order, a settled map
node test-browser.mjs  # the page itself, over the DevTools protocol (needs serve.ts on 8099)
```

`?debug=1` on the page exposes `window.__emberwright` with the current state, which the browser test reads.

## Hand it in

`main.ts` copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's
`vendor/makefun-game.ts`. Outside the grader:

```bash
MAKEFUN_OUTPUT_DIR=out node main.ts
```

`screenshots/` holds the three renders named in `shots.json`, taken from the page itself with
`?shot=start|play|end&seed=1`.

## License

MIT, see [LICENSE](./LICENSE).
