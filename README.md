# Emberfall Vale — Lanterns of the Hollow Coast

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Nghyuu/best-open-world-entry-1/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Nghyuu/best-open-world-entry-1/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Built for [make.fun](https://make.fun) — *Make the best open world game*.

A complete, original open-world adventure that plays offline in desktop
Chrome from static files (classic scripts, so `file://` works). One island, twelve landmarks, eight story tasks:
cross harbour, pinewood, lake, red desert and snow summit — on foot or in a
brass buggy — and relight every lantern the Hollow Wind snuffed.

## Play

Open `game/index.html` in a desktop browser. No server, no network, no
assets: all art is drawn in canvas and all sound is synthesised with
WebAudio.

- **WASD / arrow keys** — walk the whole island
- **Shift** — sprint / buggy boost (stamina)
- **E** — talk to islanders, drive the brass buggy, use shrines
- **M** — full map with landmarks, shards, buggy and the gold task route
- **Mouse click** — drop a blue waypoint diamond
- **H** help · **P / Esc** pause · **R** restart after winning

## What's in the vale

- **World** — a 5400×3900 island: Port Lumen harbour, Beacon Point
  lighthouse with a rotating beam, Whisperwood pines, Brambleford village,
  Lantern Market stalls, Golden Rows farm and windmill, Mirrormere lake,
  Veil Falls, the Star Observatory, the Hollow Court ruins, Cinder Mesa
  desert buttes and snow-capped Mount Vesper, joined by gravel roads.
- **Map & route** — live minimap plus a full-screen map (M); a dashed gold
  route always leads to the current task with a distance readout, and
  clicking drops your own waypoint.
- **Tasks** — an eight-task story from Elder Maren to the first-star shrine,
  with dialogue, coins and a win screen.
- **Character & vehicle** — Wren the lantern-bearer on foot, or the drivable
  brass buggy parked at Lantern Market (steer, boost, headlamps, exhaust).
- **Life** — 15 named islanders who stroll and talk, mire-slimes, birds,
  chimney smoke, harbour boats, 24 collectible lantern shards.
- **Atmosphere** — full day cycle (dawn, noon, dusk, starry night), rain and
  mist weather, synthesised music and sound effects, HUD with health,
  stamina, coins, shards and discovered places.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` into `$MAKEFUN_OUTPUT_DIR` and writes `dossier.json` via
`vendor/makefun-game.ts` (copied unchanged from the kit):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real headless-Chrome renders of the game
at 1280×720: title, harbour task with route, full map, and buggy crossing
Cinder Mesa.

## License

MIT — see `LICENSE`.
