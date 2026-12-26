# Physical Ball Race

Eighteen marbles race down a board of solid blocks, spinning wheels, conveyor belts and bumpers. Each cup at the bottom is worth points or an extra marble. When the round ends, the lowest score is out and the survivors move to the next level. The last marble left wins.

![A race on Portal Exchange](docs/race.jpg)

## Play

You need Python 3.8 or newer and a current browser. There is nothing to install.

On Windows, double-click `Play.bat`. Or from a terminal:

```bash
python main.py                  # play
python main.py --editor         # open the level editor
python main.py my_level.json    # play one level file (old or new format)
```

A round ends when its time runs out or the board fills up, whichever comes first.

| Key | Effect |
|---|---|
| Click the board | Drop a marble of the selected colour |
| `1` to `8` | Pick a colour; press again for its sparkle twin |
| `Space` | Drop a wave, one marble per colour still in |
| `+` / `-` | Speed, 1× to 5× |
| `N` / `R` | Skip level / restart the race |
| `H` | All-time wins (saved in `wins.json`) |
| `M` / `F` | Sound / fullscreen |

**Levels** switches between the 16 main levels, the classics from the original game, and your own.

## Level editor

![The editor](docs/editor.jpg)

You edit on the same 3D board the race uses.

- **Pieces:** pegs, peg fields, bars, curves, solid blocks (wedge, ramp, diamond, hexagon, box or any shape you draw), bumpers, spinners, sliders, conveyor belts, fans and portals.
- **Surfaces:** solid, bouncy rubber, slick ice or soft felt, plus three paints from each of the ten material themes.
- **Mirror** (`M`) builds both halves at once and keeps matching pieces in step when you move, reshape or delete them.
- **Drop marbles** (`T`) runs marbles while you keep editing.
- **Stress test** (`Y`) runs 600 marbles in a moment. It shows where they get stuck, which cups they reach, and how long a run takes.
- **Trace an image** (under More) turns a picture into solid blocks.
- Undo and redo, multi-select, copy and paste, rotate, resize, align and space evenly. Unsaved work survives a closed tab.

More > Shortcuts lists every key.

![Stress test showing traps](docs/stress-test.jpg)

Levels are saved as JSON in `web/levels/`, and `playlists.json` there sets the order. Deleted levels go to `web/levels/.trash/`.

## For developers

| Path | What it is |
|---|---|
| `main.py` | Local web server and file saving, standard library only |
| `web/js/level.js` | Level format, piece definitions, importer for old levels |
| `web/js/physics.js`, `race.js` | Simulation and rules, with no browser code |
| `web/js/render.js`, `themes.js` | 3D view (three.js) and materials |
| `web/js/game.js`, `editor.js` | The two screens |
| `tools/check-levels.mjs` | Tests every level for traps, unreachable cups and pace, and plays five full tournaments |
| `legacy/` | The original pygame version and its level files |

```bash
node tools/check-levels.mjs            # everything, about 5 seconds
node tools/check-levels.mjs canyon     # levels matching a name
```

`web/` also works on any static host, such as GitHub Pages. Levels and wins are then kept in the visitor's browser.

Three.js is under the MIT licence and the Barlow fonts are under the SIL Open Font License; both licences are included next to the files.
