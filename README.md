# rainline-dev

Unpacked, modular Vite + Three.js development checkout of [Rainline](https://github.com/JasonMichalas/rainline) (`ea22f77`) by Jason Michalas, with Three.js as an external `package.json` dependency and standard static binary assets (`.glb`, `.hdr`, `.jpg`, `.mp3`, `.mp4`).

## Layout

- `index.html` — entry HTML loading `/src/main.js`
- `vite.config.js` — Vite configuration (`assetsInlineLimit: 0`, `.hdr`/`.glb` asset handling)
- `src/` — modular ES sources (`import * as THREE from "three"`, no vendored Three.js):
  - `main.js` — entry point and scene bootstrap
  - `track.js` — course spline, profile lookup tables, surface height, wheel kinematics
  - `camera.js` — film camera sequence
  - `geometry.js` — procedural mesh/material/texture helpers
  - `trail.js` — trail surface, tyre marks, broken bridge
  - `post.js` — HDR, reflection, contact shadows, bloom, fog
  - `bike.js` — bike assembly, suspension, rigged rider
  - `sky.js` — HDR loader, sky dome, environment lighting
  - `forest.js` — conifers, foliage canopy, distant cliffs
  - `creek.js` — creek water, boulders, ferns, waterfall
  - `gameplay.js` — renderer setup, audio, HUD, controls, obstacles, 100 Hz simulation
  - `assets.js` — Vite asset imports and `GLTFLoader` rider loader (`three/addons`)
- `assets/` — static binary assets served directly by Vite:
  - `models/rider.glb` — rigged MakeHuman rider model (glTF 2.0 binary)
  - `textures/*.jpg` — 10 surface albedo/normal/detail textures
  - `env/sky.hdr` — Radiance HDR environment map
  - `audio/ost.mp3`, `audio/mixFilm.mp4` — music and film audio
  - `poster.jpg` — title poster
- `THREE-LICENSE.txt` — Three.js r170 MIT license preserved from upstream

## Commands

```sh
bun install
npm run dev      # local Vite dev server with HMR
npm run build    # production multi-file build in dist/
npm run preview  # serve production dist/ locally
```

## Credits & Licenses

Upstream game and credits from [JasonMichalas/rainline](https://github.com/JasonMichalas/rainline):

- Original game, music and film mix (*Crossings*) by Jason Michalas.
- [Three.js](https://threejs.org/) r170 under the [MIT license](THREE-LICENSE.txt).
- Rider adapted from a [MakeHuman](https://www.makehumancommunity.org/) CC0 base mesh.
- CC0 lighting and surface scans from [Poly Haven](https://polyhaven.com/), including [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky), Rock Face 03, Bark Brown 02, Mud Forest, Moss Wood and Gravelly Sand.
