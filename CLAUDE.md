# AimLite — guide for Claude and other coding assistants

AimLite is a static, dependency-free browser aim trainer (Aimlabs/KovaaK's style). Plain HTML/CSS/JS + Three.js r128 from cdnjs. No build step, no bundler, no framework. **All user-facing text is Russian** — keep new UI strings in Russian unless the task is a translation.

## Run / test

- Open `index.html` directly (works over `file://`: scripts are classic `<script src>`, not ES modules — keep it that way), or `python -m http.server 8000`.
- `node tests/flick.test.js` — unit tests for the flick analysis (`js/flick.js`). Add tests there when changing analysis thresholds.
- For logic checks without a GPU: headless Chrome (Playwright) with a stub `THREE` served in place of the CDN script, plus a temporary debug hook (`App.__dbg = { R, balls, ... }` added before `App.game = {` in a *copy* of `game.js`). Assert: no console errors, scores/state change as expected. Never commit the hook.

## Architecture

Scripts share one global `App`. Load order in `index.html` matters:

| File | Responsibility |
|---|---|
| `js/version.js` | `App.VERSION` — single source of the displayed version. |
| `js/theme.js` | Themes (`App.THEMES`, `App.theme.resolved/apply/arena/onChange/color`) and target colours (`App.BALL_COLORS`, `App.COLOR_PRESETS`). UI colours are CSS variables per `[data-theme]` in `app.css`; the arena palette comes from `App.theme.arena()`. |
| `js/store.js` | `App.state` (settings, selection, presets, run history) and `App.save()` → `localStorage['aimlite-v1']`. New state keys: add to `DEF`, they are merged into old saves automatically. |
| `js/crosshair.js` | Crosshair drawn on `<canvas id="xh">` in device pixels (respects `devicePixelRatio`). Presets + preview. |
| `js/scenarios.js` | `App.SCENARIOS`, `App.LEVELS` (easy/normal/hard), `App.PARAMS` (editable parameters), `App.scenParams(sc, level)`, `App.presetOf(scenarioId, levelId)`, `App.paramFor(param, kind)`. |
| `js/custom.js` | Scenario creator data: `App.CREATOR.MAPS/MOVES/DEFAULTS/NUM/TEMPLATES`, `sanitize` (clamps any input, including imported codes), `describe`, `encode/decode` (`AIMLITE1:` + base64 JSON), `toScenario`. `App.allScenarios()` = built-in + user scenarios, `App.findScenario(id)`. |
| `js/patterns.js` | Target movement models `App.PAT.step[id](ball, ctx)`; they only change the heading `ball.hx, ball.hy` (unit vector). `App.PAT.init`, `App.PAT.wall`. |
| `js/flick.js` | Pure math, no Three.js: `App.FLICK.pick` (which target a flick is going to), `App.FLICK.evaluate` (straightness, over/under-flick, stop, speed profiles), `App.FLICK.verdict`. |
| `js/audio.js` | Web Audio synthesis, no audio files. `App.SOUNDS` (events → variants shown in settings), `App.sfx.*`. Spatial sounds via HRTF `PannerNode`; the listener follows the camera. |
| `js/game.js` | Scene, corridor arena, ball pool, input, per-mode logic, scoring, HUD, pause. Public API: `App.game.start/preview/resume/restart/quit/end/setBest/setRank/isRunning`. |
| `js/ui.js` | Menu UI: sidebar (`sideHtml`: categories + search / settings section links / stats summary) and main area (`viewDetail`, `viewResults`, `viewStats`, `viewSettings`, `creatorHtml`, `editorHtml`). Confirmations go through `confirmModal(text, yes, act)` — never inline. Hotkeys: `st.keys` (`KEY_ACTIONS`), menu/pause/results keys handled in the `keydown` listener here; restart during a run in `game.js`. `App.ui.show(result)/hide/pause/pauseMsg/msg` (msg = toast). |

### Core conventions

- **Grid rendering.** Walls use `surf()`: with `st.video.grid === 'tex'` each surface gets a clone of one mip-mapped, anisotropic grid tile (`gridTile()`, 10 m with 2 m sub-cells) with `repeat/offset` so lines sit on multiples of the tile. Don't add thin `LineSegments` grids for new maps — they shimmer at distance; draw lines only in the `useLines()` branch. Video options live in `App.state.video` (`grid`, `gridA`, `aa`, `scale`, `aniso`); MSAA is fixed at context creation (`App.game.msaa`), the rest apply live via `App.game.applyVideo()`.
- **Creator preview.** `App.game.preview(sc, lvl, { live, zone, shift })`: `live` runs `moveAll()` while idle, `zone` shows `zoneViz` (red zone plane, grid nodes from `cuNodes()`, progression limit), `shift` offsets the camera view (`setViewOffset`) so the scene centres left of the side panel. `start()` clears the shift.
- **Maps and bounds.** `buildArena({ map, len, hw, hh, frame })` draws a themed map (box/corridor/hall, tunnel, wall, field, void) and sets `BX, BY` — the half-extents where targets may fly. `zoneLim()` and wall bounces use them, never the constant `C` directly.
- **Countdown freeze.** `mousemove` is ignored while `R.phase === 'count'` (start and resume), so players can't pre-aim during the countdown.
- **Hover highlight.** Tap targets don't change colour/glow under the crosshair unless `p.hoverTap` is on (`'1'` in presets, `true` in the creator). Tracking targets always turn `on`.
- **Colours.** Never hard-code target colours in `game.js`: use `COL`/`EMI`/`HEX[key]` (filled by `applyColors()` from settings). Add a new key to `App.BALL_COLORS` if a mode needs one.
- **Units.** World units are metres. The player sits at the origin looking down `-Z`. Targets live on a plane at depth `dist` (or `R.D` in distance-progression modes). Movement zones are given in **degrees** (`zoneW × zoneH`) and converted per depth by `zoneLim(depth)`, capped by the corridor walls (`C = 25` → 50×50 m corridor).
- **Sensitivity.** Valorant formula: yaw/pitch per mouse count = `sens × 0.07°`. FOV is horizontal (103 = Valorant on 16:9).
- **Hit test.** Angle between the camera ray and the ball centre `< asin(r / distance)`. Per-ball radius `b.r` overrides `R.p.rad`. If several balls are under the crosshair, the nearest wins.
- **Tracking damage needs no click**: hovering deals damage. Clicks are only for taps (`mousedown` → `App.sfx.shot()` then the mode handler).
- **Crosshair point for patterns.** Tangent coordinates `q = (fwd.x / -fwd.z, fwd.y / -fwd.z)`; at depth `d` the aim point is `q·d`, its velocity `q'·d` (EMA-smoothed, 50 ms).
- **Ball pool.** `balls[0..5]` are created once. Each mode decides which are active via `active()`. Fields used across modes: `x, y, z, hx, hy, hp, age, live, r, spd, pat, free, role, st, col`. Reset them in `setup()`.
- **Results.** `finish()` builds `{ s: scenarioId, l: levelId, t, score, acc, dur, ranked, ... }`. Only `ranked` runs (a full run of the level's rated duration) go to `App.state.runs` and records. The 0.5 s timeline `res.tl = [[t, score, acc%], ...]` is charted but not stored.

### Performance rules (the game must hold the monitor refresh rate without hitches)

- No allocations in the frame loop: reuse objects (`CX` pattern context, pooled flashes, preallocated `Float32Array` buffers for flick samples and the trace).
- Write HUD text only when it changes (`setT(id, text)`).
- Don't touch Web Audio params every frame: the tracking sound updates only on meaningful change; the listener orientation ~30×/s.
- Partial GPU uploads for growing geometry (`attribute.updateRange`).
- Rendering is WebGL2 with `desynchronized: true`. The browser is vsync-capped; FPS above the refresh rate would need a native port.

## Data model

- Categories: `App.CATEGORIES` (`scenarios.js`); every scenario has `cat`. Tracking = one target at a time. User scenarios carry `cat` too (default `mine`).
- Own-scenario levels: `App.state.custom[i].levels = [{ id: 'easy' | 'hard' | 'v-…', name, params }]` (full creator params; `params` itself is «Средний»). `CR.toScenario` puts them into `sc.levels` and `sc.lvNames`; edited in the creator with `creator.own = { cid, lvl }`.
- Learning mode: `App.isLearn(sc, p)` — kind `learn`, or kind `click` with param `learn`; in creator scenarios `p.learn` + `CR.canLearn(p)` (tap targets, plane zone) and `lrLine/lrOu/lrTrace/lrProf`. Per-scenario options `App.state.learnBy[id]`, defaults `sc.learnDef` (`App.learnOpts(sc)`). In game.js `learnOn()` and depth `LD()`.
- Creator extras: `showHp`, `shMoveOn/shMove/shSpeed` (pattern while the shield is up, `cuSetPat`), `fromCenter` (radial run, `b.free`), `cover/coverK` (disc in front of targets; `cuHit` blocks shots through it). Patterns `sweepH`, `sweepV`, `popcorn` (velocity `vx/vy` + gravity, `PAT.wallY` on floor/ceiling bounce). `counter` and `hit` are kept only for old scenarios (`LEGACY_MOVES`).
- Data migration `migrate16()` in scenarios.js (flag `state.mig.b16`): moves the author's baked custom scenarios and presets to built-in ids, drops baked calibration.
- Built-in overrides: `App.state.over[id] = { name, desc, cat }`, applied by `App.applyOverrides()` (originals kept in `sc._orig`).
- Copies of built-ins with their own logic: `App.state.custom` entries with `base: <built-in id>` and raw `params` over the base's normal level (`CR.toScenario` builds a scenario of the base's `kind`; edited with the PARAMS editor, `editor.copyId`). Creator-engine built-ins are copied as ordinary creator scenarios.
- Favorites `App.state.fav` (ids); playlists `App.state.playlists = [{ id: 'pl-…', name, items: [{ s, l, n, dur }] }]`. A running playlist lives only in `PL` inside `ui.js` (`plStart/plRun/plNext`, results screen shows `plBar()`).
- Sidebar accordion: one open group `App.state.openCat` (`fav`, `pl` or a category id).
- Level calibration: `App.state.calib[scenarioId][levelId]` is merged over the level in `App.scenParams`. Shown when `editOn()` in ui.js: `EDIT_BUILTINS = true` opens it for everyone during a calibration round (currently false: only `st.calibMode`, Settings → Разработчику, enables it); exported with custom scenarios as JSON from Settings → Разработчику. To bake calibration into defaults, copy the values into `levels` in `scenarios.js` (for `custom`-kind built-ins, into the `trk()/cu()` params or levels).

- `App.state.presets[scenarioId] = [{ id: 'u-…', name, params, dur, learn }]` — user-saved modes. The preset `id` is used as the level id in runs, so each preset has its own records. Editing params/duration/tracked options (compared by value in `presetChanged`) asks to delete that preset's runs; renaming keeps them.
- Rated duration: standard levels 60 s, presets `preset.dur`. Selected duration per `scenario:level` in `App.state.durBy`; copied to `App.state.dur` on start (`0` = unlimited, never ranked).

## Scenario kinds (`sc.kind`)

| kind | Logic (in `game.js`) |
|---|---|
| `single` | Legacy one-ball tracking kind (no built-in scenario uses it now; tracking exercises are `custom`). |
| `corridor` | Two balls with HP (`ttk` s of tracking), regen after `regenDelay`. Kill → next spawns `step` m farther (up to `maxD`); optional `timeout` brings it closer. Balls glide to the current distance. |
| `shield` | Switch Track Verified. Roles `b.st`: `active` (shield, removed by `shieldT` s of tracking, shield radius `rad × 1.35`, regenerates), `exposed` (tap window `window` s), `inert` (grey, invulnerable). Hit/miss/late → roles swap, distance ±`step`. |
| `click` | Bardoz. `count` static balls at `dist`, spread `spreadX/spreadY` (fractions of distance). Hit +1; miss −`penalty` and breaks the ball nearest to the crosshair. |
| `learn` | Bardoz Learning: as `click`, plus per-flick recording and analysis (below). Points per hit = 100 × straight fraction × mean of the other enabled scores. |
| `pick` | Color Pick: centre tap → static blue + red balls; hit blue within `window × winStep^k` s (≥ `winMin`). |
| `scatter` | Big ball (tracking HP, or one tap with `method: 'tap'`) splits into two small balls (`smallRad`, `smallSpeed`) to tap within `smallLife` s. Scatter Shot: (`method: 'tap'`, `smallSpeed: 0`: static, small balls appear `near` m from the big one). `missBreak: '1'` — a miss loses the nearest small ball. |
| `breakaway` | Centre tap → a ball flies straight from a random point (`pat: 'straight'`, `free`). `method`: `track` (kill by `ttk` s of tracking) or `tap` (one click); lifetime `life`. The trajectory is chosen so it never reaches a wall within its lifetime. Adaptive `R.k`: `adapt: 'speed'` ×(1+0.12k), `'precision'` radius ×0.88^k. |
| `custom` | Built-in tracking exercises (`trk()` in `scenarios.js`, params via `App.CREATOR.sanitize`, normal levels) and user scenarios from the creator. User scenario (`App.state.custom`, ids `c-…`, one level `normal`, rated duration `dur`). Per ball: `hp`, shield `sh`/`shOn`/`shBroken`, `since`/`shSince` (seconds without damage, for regen), `win` (finishing window after the shield breaks), `st` `act`/`inert` (`oneActive`). Tap layers lose `1/taps` per click, tracking layers `dt/seconds`. Zone shapes: `p.zoneShape` `plane` | `cyl` | `sphere`; curved zones keep logical `b.u, b.v` (metres along the surface) and radius `b.dg + b.dOff`, `moveCurved()` runs patterns in (u, v) and `cuWorld()` converts to x, y, z; `arcW ≥ 360` wraps. Time-based change: `cuAnim()` moves `b.r` toward `sizeTo` and `b.dOff` toward `distDelta`, `sizeDie`/`distDie` lose the target at the end. Hit tests use per-ball `b.r`. Wave respawn: `waveRespawn` keeps dead targets hidden until all are gone, then `R.waveT = waveDelay` respawns all (`customTick`). Per-spawn variation: `b.rk`/`b.sk` from `radVar`/`speedVar`. Grid spawns: `cuNodes()` (cell centres of the zone), `b.node`. Progression level `R.pk` (+1 per kill, −1 per lost target) drives `progDist` (R.D), `progShrink` (R.p.rad from `R.base.rad`) and `progSpeed` (R.p.speed) in `cuProgress()`. `winTaps` → `b.tapsLeft` after the shield breaks; `missBreak` loses the target nearest to the crosshair. Score: `% on target` if `inf`, else kills − penalty × misses. Arena from `p.map` (see `buildArena`). |

### Bardoz Learning analysis (`js/flick.js`)

Samples `[t, x, y, v°/s]` on the target plane, one per frame.
- Target detection: from the shot point along the movement direction, the nearest ball within a ±8° cone; locks after 60% of the path or within 2r. A hit on another ball overrides it.
- Straightness: corridor of width 2r between the previous and the new target centre (two tangents), live green/red; metric = fraction of the path inside.
- Stop = first sample after the speed peak below 12% of the peak. Over-flick: passed the centre by > r or stopped beyond it; under-flick: stopped clearly short (> 1.8r from centre and before the near edge by 0.8r).
- Zones: target zone = 3r from the centre (one diameter from the edge); start zone = max(3r, 30% of path). A correction (re-flick) = speed drop of H = max(12% of peak, 12°/s) followed by a rise of H.
- Next Target Impulse: peak reached inside the start zone, no new acceleration en route, at most one correction near the target, reaction ≤ 250 ms is free.
- Precise Flick: speed never drops more than 8% below its running max before the target zone, no corrections at all, accurate stop.
- Feedback: verdict text over the target, a ring at the stop point, a distinct sound per verdict, kill flash coloured by quality (red → yellow → green).

## How to add things

**A scenario using an existing kind** — append an object to `SCENARIOS` in `scenarios.js`:
```js
{ id: 'my-id', cat: 'sswitch', kind: 'click', targets: 6, name: '…', desc: '…',
  common: { dist: 40, count: 6, penalty: 1, spreadX: 0.28, spreadY: 0.14 },
  levels: { easy: { rad: 0.45 }, normal: { rad: 0.35 }, hard: { rad: 0.25 } } }
```
Every parameter the kind reads must exist in `common` or in each level.

**A movement pattern** — add `step.myPattern = (b, c) => { … }` in `patterns.js` (read `c = { dt, p, hit, P, vc }`, set `b.hx, b.hy`), then add it to `MOVES` in `custom.js` and, for a built-in exercise, a `trk('trk-my', 'Название', 'Описание', { move: 'myPattern' })` entry to `SCENARIOS`. A built-in on the creator engine with any category: `cu(id, cat, name, desc, params, levels)`.

**A new kind** — add an `xxxMode()` predicate next to the others in `game.js`; handle it in `active()`, `setup()`, the `mousedown` handler, the run section of `loop()` (an `xxxTick(dt, h)` function), visuals (colour/bar), HUD text, `nowScore()/nowAcc()` and `finish()`. In `ui.js`: `unit()`, `paramSummary()`, the result line in `renderDetail()`. Describe new parameters in `PARAMS` with `only: [kinds]` so they show up in the preset editor.

**A creator option** — add the default to `DEFAULTS` and a row to `NUM` (numbers, with `sec` and `show(p)`) or to `ENUMS`/`BOOLS` in `custom.js`; read it in the `custom` kind code in `game.js` (`cuSpawn`, `customShot`, `customTick`); render toggles/chips in `creatorHtml()` in `ui.js`; mention it in `describe()` and add a case to `tests/custom.test.js`.

**A map** — add an entry to `MAPS` in `custom.js` and a branch in `buildArena()` that draws it with the theme palette `P` and sets `BX, BY`.

**A theme** — add an entry with an `arena` palette to `THEMES` in `theme.js` and a `[data-theme=…]` block of CSS variables in `app.css`.

**A sound** — add an event to `SOUNDS` (label, default, options) and its variants to `V` in `audio.js`; call `App.sfx.play('event', pos?)`.

**A setting** — add a default to `DEF` in `store.js`, a control in `renderSettings()` and a handler in the `input`/`change` listeners in `ui.js`.

## Versioning and releases

- SemVer. MINOR = new scenario/feature, PATCH = fix/balance, MAJOR = breaking change to saved data (`localStorage` format, preset params, scenario ids — changing a scenario `id` orphans its stats).
- The version lives in three places that must match: `package.json`, `js/version.js` (`App.VERSION`, shown next to the logo) and the top entry of `CHANGELOG.md`. `tests/version.test.js` enforces it (and on a tag build, that the tag equals `v` + version).
- Every user-visible change gets a line under `## [Unreleased]` in `CHANGELOG.md` (Russian, short).
- To release: move `[Unreleased]` items into `## [X.Y.Z] — YYYY-MM-DD`, update the compare links at the bottom, bump the two version files, commit `Release vX.Y.Z`, then `git tag vX.Y.Z && git push --follow-tags`. `.github/workflows/release.yml` runs the tests and publishes a GitHub Release with the changelog section as notes and `AimLite-vX.Y.Z.zip`.
- CI (`.github/workflows/ci.yml`) runs `node --check` and `npm test` on every push and PR.

## Checklist before committing

- `node --check js/*.js` and `npm test` pass.
- A line added under `[Unreleased]` in `CHANGELOG.md` for user-visible changes.
- No console errors when starting each touched scenario; pause / resume / end still work.
- No per-frame allocations or DOM writes added to the loop.
- New UI text is Russian; README updated if a scenario or feature was added.
