# Physical Ball Race

Eighteen marbles race down a board of solid blocks, spinning wheels, conveyor belts and bumpers. Each cup at the bottom is worth points or an extra marble. When the round ends, the lowest score is out and the survivors move to the next level. The last marble left takes a grand win. Then every marble comes back in and the race carries on from the next level in the list, for as long as you leave it running.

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
| `H` | Grand wins (saved in `wins.json`) |
| `M` / `B` | Sound effects / background music |
| `F` | Fullscreen |

**Levels** switches between the 116 main levels, the classics from the original game, and your own. The game remembers where you were in each list.

**Endless**, also under Levels, never runs out. The browser builds each level while you watch the one before, by putting the top of one main level idea on the bottom of another, and tests it with hundreds of marbles before you see it. Levels are numbered, and a number always gives the same level, so you can jump back to one. **Save** keeps a copy in My levels.

The music is chill electronic, played live by the browser with new melodies each time. Browsers only allow sound after the first click or key press.

## Level editor

![The editor](docs/editor.jpg)

You edit on the same 3D board the race uses.

- **Pieces:** pegs, peg fields, bars, curves, solid blocks (wedge, ramp, diamond, hexagon, box or any shape you draw), bumpers, spinners, sliders, conveyor belts, fans and portals.
- **Surfaces:** solid, bouncy rubber, slick ice or soft felt, plus three paints from each of the fifteen material themes.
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
| `web/js/music.js` | The background music: chords, grooves and instruments |
| `web/js/gen/` | Level recipes, the code that builds and grades them, and Endless mode |
| `tools/make-levels.mjs` | Builds the 100 generated levels |
| `tools/check-endless.mjs` | Builds a batch of Endless levels and tests them again with different marbles |
| `tools/check-levels.mjs` | Tests every level for traps, unreachable cups and pace, and plays full races covering the whole list |
| `legacy/` | The original pygame version and its level files |

```bash
node tools/check-levels.mjs            # everything, about 10 seconds
node tools/check-levels.mjs canyon     # levels matching a name
node tools/check-endless.mjs 200       # the first 200 Endless levels, under a minute
node tools/make-levels.mjs             # rebuild levels 16 to 115, about 2 minutes
node tools/make-levels.mjs igloo       # rebuild one of them
```

Each generated level has a recipe in `web/js/gen/recipes.js`. The tool builds 28 versions of it, races hundreds of marbles through each, and keeps the best one that passes every check. Rebuilding overwrites those level files, so save your own edits of them under a new name.

`web/` also works on any static host, such as GitHub Pages. Levels and wins are then kept in the visitor's browser.

Three.js is under the MIT licence and the Barlow fonts are under the SIL Open Font License; both licences are included next to the files.
