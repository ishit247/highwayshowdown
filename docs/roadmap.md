<meta charset="utf-8">
# Highway Showdown — Roadmap

## How to read and update this tracker
- **Effort:** S = under an hour · M = a few hours · L = a day or more.
- **Priority** (phase heading): P1 do next · P2 worth doing · P3 nice to have.
- **Model:** the model recommended for the task, following the table in [CLAUDE.md](../CLAUDE.md).
  **HIGH** = Opus or Fable, for work that could silently break existing behaviour (collisions, driving physics, traffic AI, service worker, module split).
  **STD** = Sonnet, for visuals, sounds, menus and anything that follows an existing pattern.
  Where one task has a conditional, it says so. The assistant reminds you before a HIGH task starts on a lower model.
- **Status:** `Todo` · `In progress` · `Waiting` (needs your go-ahead or an answer) · `Done`.
- Update a task's Status in the same change as the work, and add a line to "Current position". Move finished items into "Where we are (done)" when a phase closes.

**Last updated:** 2026-11-15
**Tracking:** 39 tasks · 7 done · 0 in progress · 1 waiting · 31 todo

**Latest (2026-12-04):** game modes are done and play-tested (endless, time trial, checkpoint race; chosen in the start menu, cache `highway-dash-v22`). The local leaderboard is built (cache `highway-dash-v23`) and waits for a hand look. **2026-12-05:** race against AI cars is built (mode "Race", cache `highway-dash-v24`) and waits for a hand look; both are uncommitted. **2026-12-06:** race against AI cars, the police chase and the local leaderboard are play-tested and marked done (still uncommitted). Police are built into Endless rather than as a mode of their own (your call): speed traps park on the hard shoulder every 1200 m (first at 600 m, so none in a tunnel), and passing one above 100 km/h (the HUD shows 62 mph in cars with an mph gauge), or hitting it, starts a chase. Stars climb with time and police hits (helicopters at 4, Sports Coupe interceptors and a wide searchlight at 5). Out of sight for 5-10 s (more with stars), or after 20% damage in the chase (then the bar fills in 1.5 s), the chase ends with 500 points per star and the run goes on; stopped beside police for 3 s ends it, BUSTED; wrecked mid-chase ends it as EVADED. Traffic now shows headlights at night (glow and road pool, no real lights), and a headlamp hit hard enough goes out, as do the tail and brake lamps after a rear hit (both together: they share one material; player and traffic; `previews/lamps-*.png`, `previews/tail-*.png`). Police light bars glow red and blue with their flashes, strongest at night (`previews/police-bar-night-*.png`). Cache `highway-dash-v30`; previews `previews/police-*.png`, `previews/chase-*.png`; play-tested by hand. **Later on 2026-12-06:** close passes, the clean-driving score multiplier and saved coins are built and marked done (cache `highway-dash-v32`); next is "Upgrades with coins".

**Current position (2026-11-14):** the Three.js upgrade and the split into ES modules (`src/`) are both done. All 9 checks in `tests/` pass, and the module version replays a scripted drive with the same state as the single file. The sRGB colour pipeline and physical light units are in (day and night checked in screenshots; all 9 checks passed before the final lamp edits). The coupe's rear band and headlamps now use the unlit lamp materials so they show at night. Everything is committed, including the settings screen and the rename of the game to Highway Showdown (cache `highway-dash-v9`); both were tried by hand and approved on 2026-11-14. Night mode (K) is play-tested and done, and K now cycles day, night and an automatic day/night cycle (240 s per day, `DAY_LENGTH` in `src/render/frame.js`; cache `highway-dash-v10`). Brake and reverse lights are done too. Internal ids (`highway-dash:v1:settings` storage key, `Play-Highway-Dash.bat`) keep the old name on purpose. The coupe's front amber indicators are still static and dull. The Muscle GT, Coupe and Hypercar now have their own rims (gunmetal web with red calipers, forked gold, polished chrome Y with blue calipers; `src/cars/rims.js`, close-ups in `previews/rim-*.png`); the Hatch and Sedan keep the plain spokes. Weather is built (J key, rain sound, night sheen, cache `highway-dash-v12`), waiting for a hand look. The checks "T, X, Z, C, L, B toggle" and "player never overlaps an NPC car" fail on the last commit too, before the weather work; they need their own look.

## Where we are (done)
- 5 cars with their own shapes, paint and engine sound: Compact Hatch, Family Sedan, Muscle GT, Sports Coupe, Hypercar.
- Driving: automatic or manual gears (T), neutral (X), indicators (Z / C), headlights wide and focus (L), horn, handbrake.
- Damage: dents, smoke, pulling steering, bonnet pops open; bonnet opens with B and shows a real engine bay (V8 + supercharger on the Muscle GT, engine on the Hypercar).
- Exhaust flames and bangs on gear changes.
- Traffic that follows, overtakes and signals; solid collisions with NPCs and the guard rails.
- Cameras: cockpit, chase, free orbit.
- Installable offline web app (see the last section).

## Phase 1 — Stabilise (P1)
| Task | Effort | Model | Status | Notes |
|---|---|---|---|---|
| Full play-test of all 5 cars: every key, crash, restart, menu round-trip | S | You (by hand) | Done | Played by hand on 2026-11-14, no problems found. Nothing left to fix from it |
| Fix whatever the play-test finds | S–M | STD (HIGH if it touches physics or collisions) | Done | The play-test found nothing |
| Performance check on a weaker PC (frame rate, lots of traffic) | S | STD | Measured | 2026-11-14, headless Edge, software GL (frame ms is relative only), 1280×720, Hypercar player, cars held in view. Per car: about 125 meshes, 80 draw calls after culling, 4,200 triangles, 55 geometries, none shared. Draw calls: 0 traffic 1,100 · 15 (the game's cap) 1,870 · 30 3,270 · 60 6,060. A weak PC is limited by draw calls, so the cap of 15 is already heavy. Not measured: a real GPU, a real weak PC. Next: share geometry per style and merge each car's static parts (architecture.md section 5, rules 2 and 4); then re-measure with the same method |
| `git init` and a first commit | S | STD | Done | Project committed by you after the Three.js upgrade; no remote |
| **Upgrade Three.js from r128 (2021) to the current stable release** | M–L | **HIGH** | Done | 0.187.0 (r187) in `lib/three/`, done 2026-11-14. Looks identical, all scripted checks pass. The game now needs the local server: `car-game.html` no longer opens by double-click. Steps under "Library upgrade plan" |
| Remember settings (last car, gearbox mode, camera) in the browser | S | STD | Done 2026-11-14 | `src/settings.js`. Open: also keep the look-around view (free orbit angle/zoom; first person and chase would need the view to stop springing back plus a re-centre key) |
| Settings screen: volume, quality, key list | M | STD | Done 2026-11-14 | Tried by hand and approved. Volume slider and Low/High quality (pixel-ratio cap 1 or 2) sit in the start menu and are remembered (`src/settings.js`); the key list is a collapsible section there. Not rebindable keys (not asked for). A scripted check covers storage and pixel ratio |

## Phase 2 — Look and atmosphere (P1/P2)
| Task | Effort | Model | Status | Notes |
|---|---|---|---|---|
| **Night mode** (key K: day, night, automatic cycle) | M | STD | Done (2026-11-14; automatic cycle built, 240 s per day, tried by hand and approved) | Makes headlights, indicators, brake lights and flames really show. Do after the Three.js upgrade |
| Adopt Three.js's sRGB colour pipeline and physical light units | M | STD | Done (2026-11-14) | sRGB on, canvas textures tagged, lights retuned so day and night look like before (checked in screenshots); no tone mapping. Needs a hand look |
| Brake lights and reverse lights that react | S | STD | Done (2026-11-14) | Tail lamps dim, bright on brake/handbrake and when traffic slows; white reverse lamps light in reverse |
| Weather: rain, fog, wet road shine | M | STD | Done (hand-tried and approved 2026-11-15) | J cycles clear, rain, fog; fades in over a few seconds. Rain greys the sky, shortens the view, darkens the road, adds a sheen layer on it and falling streaks (`src/render/rain.js`). Fog closes the view to about 150 m. Checked in screenshots at 1280×720 and 800×450 (`previews/weather-*.png`) and by a scripted check of the fog distance. Rain also hisses on the roof and the tyres get louder (`src/audio/engine-sound.js`), and at night, in rain, the headlight beam leaves thin warm streaks on the road, only inside the beam (`glint` in `src/render/headlights.js`; the sheen layer itself follows the fog colour, so it is dark at night; screenshots `previews/weather-rain-night-*.png`). Full rain also takes 30% off braking and cornering grip (`WET_GRIP_LOSS` in `src/sim/driving.js`; fog does not). A scripted check shows braking from 30 m/s sheds 5.7 m/s in .75 s wet against 7.8 dry. Not checked: how it feels (the 30% is a first guess, tune by hand) and the sound level, try both by ear |
| Scenery: mountains, clouds, bushes, rocks, buildings, bridges, tunnels | M | STD | Done (hand-tried and approved 2026-12-04) | `src/world/scenery.js`, 8 instanced meshes (about 10 draw calls). Mountains with snow caps far off, clouds as flat patches overhead, bushes and rocks beside the rail, towns of lit-window buildings every few km, an overpass every 1000 m, a 600 m tunnel every 2400 m (dark concrete inside with arched light rings; concrete portal with arch opening, cap and wing walls at both ends, `previews/scenery-tunnel-*.png`) that runs through a mountain about 270 m high and 580 m wide with a snow cap, in view from far off before and after (2026-12-04, `previews/tunnel-mountain-*.png`). Hash-placed, so it is the same every run. Night: windows and tunnel lamps glow, clouds darken. Checked in screenshots at 1280×720 (`previews/scenery-*.png`); not checked at 800×450, not measured for frame time. Known gaps: the ground is still flat (mountains stand behind it), no scripted check of the scenery itself |
| Skid marks and tyre smoke | M | STD | Done (approved 2026-12-04) | `src/render/skids.js`. `S.skid` (0..1, set in `sim/driving.js`) drives the screech, the marks and the smoke: handbrake and cornering slides, hard braking above 43 km/h (marks, no smoke), and wheelspin when the Muscle GT, Coupe and Hypercar pull away in first gear. Rear wheels only, player only; the newest 1200 pieces stay on the road, a restart clears them. Rain fades the marks and stops the smoke. Screenshots at 1280×720 and 800×450 (`previews/skid-*.png`) and a scripted check |
| Visible dents / scratches on the body | L | STD | Built, waiting for a hand look (2026-12-04) | `src/render/dents.js` and `src/cars/paint.js`. Each crash pushes the body in where it was hit, deeper at higher speed (at most about 30 cm), on the player's car and the traffic car; lamps, grille and stripes move with the panel, wheels stay. Hits and sliding along the rail scratch the paint to bare metal. Looks only: handling and damage points are unchanged. A restart repairs the car. Screenshots at 1280×720 and 800×450 (`previews/dent-*.png`) and a scripted check. Known gaps: lamps and glass bend but do not break; engine-bay parts poke through a half-popped bonnet (already so before dents) |
| Interior for the cockpit view per car | L | STD | Done (hand-tried and approved 2026-12-04) | One cabin per car (`CABINS` in `src/cars/specs.js`, drawn by `src/ui/dashboard.js` and `src/ui/steering-wheel.js`): Hatch with a body-colour dash and turning knobs, Sedan in wood and beige leather with a cream dial, Muscle GT in brushed metal with three extra dials, flip switches and a drilled wheel, Coupe in carbon and tan leather with gold stitching, a stopwatch and a flat-bottomed wheel, Hypercar with a squared wheel, shift lights, one tall screen and gear buttons. Windscreen frame, doors, side mirrors, sleeves and gloves differ too. The cabin darkens at night while screens and dials stay lit. Screenshots at 1280×720 and 800×450 (`previews/cabin-*.png`); drawing the cockpit costs about .3 ms, as before. Known gaps: the mirrors still show no reflection, and there are no seats when looking round |

## Phase 3 — Gameplay (P1/P2)
| Task | Effort | Model | Status | Notes |
|---|---|---|---|---|
| Game modes: endless, time trial, checkpoint race | M | STD | Done 2026-12-04 (play-tested by hand) | Rules and numbers in `src/sim/modes.js`, gantries in `src/world/gates.js`. Time trial: 5 km. Checkpoint race: 8 gates, 800 m apart, time per gate set per car. Best results are kept by the leaderboard item below |
| Race against AI cars | L | **HIGH** | Done 2026-12-06 (play-tested by hand) | Fourth mode "Race" in `src/sim/modes.js`: 5 km against three rivals in the player's own car (red, yellow, green), player starts last. Rivals are NPC records in `src/sim/traffic.js` (`rivals`), so gap-keeping, overtaking, contacts, brake lamps and indicators are the traffic code. Their own rules: pace = skill share of top speed (.86/.80/.74), wandering up to 5% lower, capped by the curves ahead (70% of the car's grip, less in rain), a rubber band (up to 12% slower far ahead of the player, 3% faster behind), a reaction time (0.6/1/1.4 s) behind a slower car before passing, the player counts as a car to pass, never despawned. First tuning (.93/.88/.83, 85% grip, instant passes) was play-tested on 2026-12-05 as too fast; the user wants them to drive like another player. Traffic now also leaves room to brake for a much slower car ahead and for a fast car coming up behind before changing lanes. Best race times go into the leaderboard like a time trial (place is not stored). Needs a feel check: are the rivals too fast or too slow? No start countdown; the rivals go when you pull away |
| Police chase (in Endless: speed traps start it) | L | **HIGH** | Done 2026-12-06 (play-tested by hand) | `src/sim/police.js` (traps, stars, chase, busted, evading), police cars in `src/sim/traffic.js` (`cops`), helicopters in `src/render/helicopter.js` |
| Coins / score multipliers for close passes and clean driving | S–M | STD | Done 2026-12-06 (marked done at your request before the scripted checks finished; not play-tested) | Endless only. `src/sim/scoring.js`: a close pass (an overtake with at most 1 m of air beside the car, at 80 km/h or more, no contact) pays 100 and raises the multiplier one step; so does every 20 s above 36 km/h without a hit, up to ×5. Any damage or a rail scrape resets it to ×1. Distance, overtakes, close passes and police hits are multiplied; escape bonuses are not. Coins: 1 per 100 points of an endless score, paid once per run into `src/wallet.js` (stored, shown in the start menu and on the end screen). HUD: gold ×N beside the score, a "CLOSE PASS" message with a chime. Scripted checks; the numbers are first guesses: tune by hand |
| Local leaderboard (best scores per car) | S | STD | Done 2026-12-06 (play-tested by hand) | `src/scores.js`. One best per car and mode: score in endless (also when you leave with R or M), time in the other two (finished runs only). The start menu ranks the cars in the chosen mode; the end screen shows the best or "New best". No player names, so nothing to escape. A wrecked car no longer gains score while it rolls out. Screenshots at 1280×720 and 800×450 (`previews/leaderboard-*.png`) and scripted checks. Known gaps: closing the window in the middle of an endless run loses that score; no reset button |
| Ghost car of your best lap | L | **HIGH** | Deferred (your call, 2026-12-06) | Needs the simulation to replay identically |
| Several tracks (city, desert, mountain, coast) | L | STD | Todo | Needs the scenery work first |

## Phase 4 — Cars (P2)
| Task | Effort | Model | Status | Notes |
|---|---|---|---|---|
| Engines for Hatch, Sedan, Coupe (inline-4, inline-4, flat-6) | M | STD | Todo | Only the Muscle GT and Hypercar are detailed |
| W16 engine for the Hypercar like the reference photo | M | STD | Todo | |
| Reverse gear | S | **HIGH** | Built, unplayed | S at a standstill reverses (6 m/s cap), W brakes then goes forward; white reverse lamps, R on the gear display. Reversing into traffic behind reuses the "hit from behind" logic, untuned |
| Manual clutch option | M | **HIGH** | Todo | Driving physics |
| More cars: SUV, pickup, small sports car | L | STD | Todo | |
| Paint colours and wheel choices in the menu | M | STD | Todo | |
| Upgrades with coins (engine, tyres, brakes) | L | STD | Todo | Needs coins first; HIGH if it changes the physics formulas |

## Phase 5 — Sound and feel (P2)
| Task | Effort | Model | Status | Notes |
|---|---|---|---|---|
| Turbo spool and blow-off, backfire variations | S–M | STD | Todo | Builds on the pop sound |
| Tyre squeal that varies by surface | S | STD | Todo | |
| Radio / music with a volume control | M | STD | Todo | The dashboard already shows a "now playing" bar |
| Gamepad support with rumble | M | STD | Todo | |
| Touch controls for phones and tablets | M | STD | Todo | |
| Key rebinding | M | STD | Todo | Needed once the key list gets long |

## Phase 6 — Ship it (P1 when you are ready to share)
| Task | Effort | Model | Status | Notes |
|---|---|---|---|---|
| Split the single 1,500-line HTML file into ES modules | M | **HIGH** | Done | 2026-11-14, no feature change: 25 modules under `src/`, layout and reasons in [architecture.md](architecture.md) section 4. Checks kept in `tests/` (`node tests/run.mjs`). A seeded, frame-stepped replay (all checks plus a scripted drive, 6,040 frames) matched the single file on every frame, and its five screenshots were byte-identical. In that replay, Three.js's UUID draws used their own random stream. One change can't be seen in play: a traffic car's mesh is now built after its speed is drawn, so with a fixed seed the traffic speeds come from a different point in the random stream (still 15–30 m/s). Service-worker cache `highway-dash-v3` |
| Launcher page (index.html) listing all games | S | STD | Todo | |
| Installable web app (PWA) with offline play | S | STD | Done | Run `Play-Highway-Dash.bat`, then use the browser's Install button. See the last section |
| Host it online so others can play | S | STD | Todo | Static hosting is enough; ask before anything leaves this machine |

## Suggested order
1. Phase 1 play-test and fix, 2. `git init`, 3. Three.js upgrade (before anything that depends on it), 4. Split into ES modules, 5. Night mode (its bloom and post-effects use add-ons that must match the Three.js version), 6. Scenery, 7. Engines for the other three cars, 8. Lap/time-trial mode with a leaderboard, 9. Hosting.

## Library upgrade plan (Three.js r128 -> current stable)
Why first: the longer we stay on r128, the more code is written against old behaviour, and the add-ons we want next (bloom, glTF loader) only ship for current versions.
Only one library is involved: Three.js (`lib/three/`). Nothing else in the project is a dependency.
Whole task: **HIGH** model, effort M–L, status **Done** (2026-11-14, Three.js 0.187.0 / r187, run on the Sonnet session at your request).

| Step | What | Risk | Status |
|---|---|---|---|
| 1 | Back up the working game and keep the old `lib/three.min.js` until the check passes | none | Done (file copy in the scratch folder; nothing was committed, see Phase 1) |
| 2 | Look up the current stable version from the package registry (no project content sent), download the official module build into `lib/three/` | low | Done: 0.187.0, published 2026-10-30 |
| 3 | Switch the page to ES modules; current releases no longer ship the single-file `three.min.js` build | medium | Done: `<script type="module">` importing `lib/three/three.module.js`; opening the file from disk now shows a message pointing to `Play-Highway-Dash.bat` |
| 4 | Colour management | medium: colours shift if missed | Kept the old behaviour at first (`ColorManagement` off); the proper sRGB pipeline was then adopted in Phase 2 (2026-11-14) |
| 5 | Lighting: physically based light units | medium | Done: hemisphere, sun and headlight intensities multiplied by PI, which reproduces the old brightness |
| 6 | Fix any removed or renamed API the console reports | low | Done: none needed, the console was clean |
| 7 | Compare before/after renders | the check that matters | Done: four scenes (Muscle GT chase, Hypercar chase, Sports Coupe cockpit, Hatch with focus beams) identical to the eye |
| 8 | Re-run the scripted checks | the check that matters | Done: flames 2 bursts up / 4 down / 0 holding gas, neutral (speed 0, 5,847 rpm), camera cycle, NPC overlap 0 m over 27 crashes, rail overshoot -0.071 m, traffic overlap 0 frames, service worker cache holds all files |
| 9 | Update `sw.js` file list and cache name, CLAUDE.md and the architecture table | low | Done: cache name `highway-dash-v2` |

Done when: the game looks the same to the eye, every scripted check passes, and `docs/architecture.md` names the exact version. **Met.** Not checked: a real Install click and offline relaunch, and play feel by hand.

## Decisions
| Decision | Status | Recommendation |
|---|---|---|
| Keep code-built (stylised) cars, or move to real glTF car models | open | Keep code-built; revisit only if photo-realism is wanted |
| Engine: stay on Three.js (upgrade r128 first) or switch to Babylon.js | open | Stay on Three.js. Babylon.js only if the answer above is realistic models, plus night-mode bloom and physics-based racing; a switch means rewriting about 1,800 lines of rendering and car code |
| Where other players get the game (which static host), if at all | open | Decide when Phase 6 starts; any static host works |
| Which roadmap phase after the play-test | open | Three.js upgrade, then night mode (Phase 2) |
| Add a reverse gear and a manual clutch | open | Reverse yes (small); clutch later |
| Start the Three.js upgrade now, on which model | decided | Done on the Sonnet session at your request (2026-11-14) |
| Coins: a lasting saved balance, or an in-run multiplier only | decided (2026-12-06) | Both: the multiplier, plus coins saved under `highway-dash:v1:coins`. Your answer was "both"; read as "multiplier and saved coins". Still test data with no migrations while there are no real players |

## Known gaps today
- Menu and HUD key hints are long; a settings or help screen would be cleaner.
- Traffic only reacts to other traffic, not to the player's lane changes.
- The three non-hyper engines are simple shapes.
- `car-game.html` no longer opens by double-click (ES modules need a server): start it with `Play-Highway-Dash.bat`.

## Web app / desktop install (done)
- `Play-Highway-Dash.bat` starts a tiny local server (`serve.js`, needs Node) and opens http://localhost:8123/car-game.html.
- In Edge or Chrome click the **Install** icon in the address bar (or menu > Apps > Install this site as an app). It gets its own window, desktop / Start-menu icon and works offline.
- Files: `manifest.webmanifest`, `sw.js` (offline cache), `icons/`, `lib/three/` (Three.js 0.187.0, `three.module.js` + `three.core.js`, a local copy so the game needs no internet).
- To let other people play: upload the whole folder to any static host (GitHub Pages, Netlify, Cloudflare Pages). It then installs the same way from the link.
