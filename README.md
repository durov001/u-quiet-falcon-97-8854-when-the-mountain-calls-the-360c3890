[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/durov001/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/durov001/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls — an ASCII roguelike

An original desktop browser roguelike drawn in ASCII. One adventurer, shown
as @, crosses a seeded mountain pass of nine connected regions, one keyboard
turn at a time. Each seed sets a single quest — recover a relic, break a
curse, or drive out a beast — with a true clue pointing the way, gear that
gates the danger, and a pass that changes behind you on the way home.

Competition: [When the Mountain Calls: The ASCII Roguelike on make.fun](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

## The twist, in one frame

**THE PASS CHANGES BEHIND YOU.** The way back is never the way in: the
moment the quest is done, rockfall blocks the old route, a crack opens a new
one, and fresh tracks appear in the regions you already cleared. You have to
find a new way home.

## How it plays

- **Nine regions, one pass.** Regions 1–9 in a 3×3 grid, joined by
  corridors: Trailhead, Old Shrine, Wolf Den, the Chasm, Ice Shelf, Dark
  Hollow, Cursed Cairn, Beast Lair, the Peak. Every region has its own
  terrain, creatures and danger.
- **One quest per seed.** The seed picks relic (Peak, region 9), curse
  (Cairn, region 7) or beast (Lair, region 8). A stone tablet in the Old
  Shrine (region 2) holds the true clue: the target's region and the gear it
  wants.
- **Gear gates danger.** Rope crosses the chasm, crampons walk the ice,
  a lantern lights the Dark Hollow and breaks the curse, bait lures a
  creature away, herbs heal, Quiet Boots make sneaking always work.
- **Ordinary encounters are real choices.** A wolf blocks the way and the
  game stops for a decision, with the costs on screen: 1 FIGHT (strike, take
  a hit back if it lives), 2 SNEAK (70% — always with Quiet Boots; fail and
  it strikes you), 3 LURE (spend 1 bait, it pads away calm for 20 turns),
  4 BACK AWAY (cost 1 turn, no fight). Each choice changes how it ends.
- **Death ends the run.** The run reports its outcome: quest, turns, regions
  visited, kills, gear found, and the cause of death. Win by finishing the
  quest and returning to the Trailhead.

## Controls

Move: arrow keys / WASD / HJKL (one step is one turn). Encounters: 1–4.
Herbs: X. Wait: . New seed: N. Enter: start / restart.

## Screenshots

Four real renders of the game's own code, staged by `?shot=` and captured
twice with identical md5s:

1. `1-cover.jpg` — the climb in progress: clue found, rope and lantern in
   hand, at the chasm's edge, the whole pass on screen.
2. `2-encounter.jpg` — a wolf blocks the way; the four-choice menu is open.
3. `3-return.jpg` — the quest done, the pass changed (rockfall, new crack),
   on the way home.
4. `4-end.jpg` — the run's end: YOU CAME HOME, with the outcome report.

## Layout

- `game/index.html` — the page; `game/src/main.js` boots it.
- `game/src/config.js` — tuning, regions, quests, gear, palette.
- `game/src/random.js` — the seeded RNG.
- `game/src/world.js` — the rules: map generation, turns, encounters,
  quest, the changing pass, outcomes.
- `game/src/render.js` — the ASCII canvas renderer and panels.
- `game/src/input.js` — keyboard input.
- `game/src/shots.js` — the four screenshot scenes (real play, autopilot).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's dossier library, vendored.
- `LICENSE` — MIT.

Art: all ASCII is drawn in-game, original. No external assets, no network
requests.
