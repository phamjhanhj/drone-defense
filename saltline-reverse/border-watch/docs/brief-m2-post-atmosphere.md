# Brief: BORDER WATCH — M2 Phase 2b "Post chain" + "Atmosphere & detail"

Project: `/Users/quangnguyen/Projects/drone-defense/saltline-reverse/border-watch/` — internal Three.js demo (drone reconnaissance game). All in-game strings English. Three.js r187 from `../fresh-map/node_modules/three` (has `EffectComposer`, `GTAOPass`, `UnrealBloomPass`, `SMAAPass`, `OutputPass`; **no** GodRaysShader — write your own).

Only the **FPV view** matters. Do not work on the 3RD-person view (just don't break it).

## Current state (read this first)
- A previous agent started this task and stopped midway. It created `src/world/atmosphere.js` and was in the middle of editing `src/main.js` ("pass quality and sun"). Review both (`git diff border-watch/src/main.js`) and either finish or clean up that work.
- The build currently succeeds, but the partial post/atmosphere wiring is untested.
- Everything else of M2 is done and verified: GLB tank/propeller, trees (instanced LODs + impostors), props, HDRI sky (`src/world/sky.js`), PBR terrain (`src/world/terrainMat.js`), reflective pond (`src/world/water.js`).

## Files to read
- `src/main.js` — renderer, `frameRender`, `photoCam` photo renders, debug `?debug=1` (renderer.info)
- `src/sensors/post.js` — existing post chain: EO post + IR ironbow palette. **IR must keep working**; god rays/bloom off or adapted in IR.
- `src/sensors/ir.js` — IR material swap by `userData.tempC`
- `src/world/sky.js` — HDRI background + PMREM env; sun az 210°, elev 47.9°; fog colour `#adb8d1`
- `src/world/terrainMat.js`, `src/world/water.js`, `src/world/env.js` (trees/reeds/props, sway shader), `src/world/index.js`, `src/config.js`
- `src/world/atmosphere.js` — partial work from the previous agent

## Tasks
1. **Post chain (EO)**
   - GTAO at half-res, tuned for 30–75 m viewing distances (subtle contact AO under tank/trees).
   - Custom screen-space god rays: radial blur from the sun's screen position over an occlusion mask (sky bright, geometry black). Fade when the sun is off-screen or behind the camera. Shafts through the tree canopy when looking toward the sun.
   - Mild bloom on sun/specular; SMAA or FXAA; ACES/AgX output; slight vignette + subtle grain consistent with the existing EO look.
   - Integrate into the existing `post.js` order (EO effects before camera/HUD-style effects).
   - `photoCam` photo renders: same look if cheap (at least tone mapping); must not break.
   - `?q=low` disables GTAO and god rays.
2. **Atmosphere & detail**
   - The HDRI horizon shows houses/a town. Mask it: below ~+4° elevation blend the background to the fog/haze colour plus a distant treeline silhouette ring (or far forest impostors), so the horizon reads as endless forest/hills. Height/distance fog matched to the sky.
   - Pond reeds are too bright/pale and placed in a uniform ring: darken/desaturate, clump irregularly, vary height, leave gaps.
   - Pond mud rim is too uniform: irregular, thinner, wet-dark band near the water, grass reaching closer in places.
   - Optional if budget allows: sparse instanced grass tufts near camera paths (LOD by distance).
   - Dust/pollen motes in sunlight near the camera (cheap points); subtle drifting cloud shadows on terrain (scrolling noise in the terrain shader); consistent wind sway across trees/reeds.
3. **Budget** (`?debug=1`): INGRESS / PHOTO / DEBRIEF ≤ ~330 draw calls and ≤ ~5M triangles.

## Rules
- Build: `node border-watch/build.mjs` → `dist/index.html` + `dist/viewer.html`.
- Local server must serve **only `dist/`** on 127.0.0.1: `cd border-watch/dist && nohup python3 -m http.server 8765 --bind 127.0.0.1 &`. Never serve the repo root (it contains `.envrc`/`.git`).
- Keep the procedural fallbacks working when assets are missing.

## Verification
Headless Chrome, fresh profile per run, `--screenshot` together with `--dump-dom`, large time budget; retry if asset loading stalls:

```
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --use-angle=metal --enable-unsafe-swiftshader \
  --user-data-dir=$(mktemp -d) --virtual-time-budget=400000 --dump-dom --screenshot=/tmp/pp_x.png --window-size=1600,900 \
  "http://127.0.0.1:8765/?sim=1&autoplay=1&fast=1&view=fpv"
```

- Trace must reach DEBRIEF and `#fatal` must be empty: expected `TITLE>INGRESS>CONTACT>TURN>SCAN_3D>SCAN_IR>PHOTO>CLASSIFIED>REVIEW>B7>B7_HOLD>B7>B7_ALERT>DEBRIEF`. Also run `autoplay=2` (…`REVIEW>B7>B7_ALERT>DEBRIEF`) and `q=low`.
- Screenshots (params `beat=<STATE>&stopAt=<STATE>&stopT=<sec>`, `cam=x,alt,z,tx,talt,tz[,vfov]`): INGRESS over the forest; looking toward the sun through trees (god rays); horizon; pond close-up; PHOTO orbit; REVIEW (red crack box still on the TRACKS photo, CONF 0.87); SCAN_IR (IR unaffected).

## Report back
Files changed, approach, draw calls/tris at INGRESS/PHOTO/DEBRIEF, screenshot paths, traces, deviations.
