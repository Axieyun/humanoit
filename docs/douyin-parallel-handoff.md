# Antigravity Parallel Delivery Handoff for Codex

> All 13 newly added files below were implemented and verified without modifying any tracked repository file while Codex worked in parallel. Any mid-flight untracked stubs Codex created (`src/hair-studio/douyin-groom.js`, `src/posing/prop-sockets.js`, `src/posing/terrain-ik.js`) were preserved with full backwards compatibility.

## Verification Summary (All Passed, Exit 0)
- **Combined Douyin Node Suite (13 files)**: `38/38 pass, 0 fail, 0 skipped` (`node --test --test-concurrency=1 ...`)
- **Blender 5.3.0 Live Headless GLB Smoke Test** (`tools/blender/import_humanoit_douyin.py`):
  - `7/7` material categories restored cleanly (`skin`, `cornea`, `iris`, `stocking`, `chiffon`, `patent`, `hair` with `model=CHIANG, parametrization=COLOR`)
  - `4/4` elastic soft-body bone drivers attached (`breast_l`, `breast_r`, `glute_l`, `glute_r`, `driver_added=True`)
  - `AgX` + `AgX - Medium Low Contrast` + `75mm` portrait camera + Butterfly/Ring/Rim lights (`warnings=[]`, `failed_checks=[]`)
- **Facial Anatomy Atlas** (`Addons/anatomy/atlas.json` + `Packages/atlas.json`): installed and verified (`1/1 verified`, 13 skull parts loadable via `loadTables()`) under `E:\ai_agent\Antigravity-work\blender\HumanoitData`.

---

## Delivered Modules & Minimal Wiring Snippets

### 1. Module 4 — 3-Mode Headwear Deformer & Interactive Prop Sockets
- Files:
  - `src/hair-studio/douyin-headwear.js`
  - `src/posing/prop-sockets.js` (preserves Codex's `eyewearStates`, `eyewearSocket`, `propSockets`, `wineGlassLiquid`)
  - `tests/posing/prop-sockets.test.mjs` (`7/7 pass`)
- Wiring:
```js
// Hair Studio shader (e.g., src/hair-studio/render.js or locks/render-shaders.js)
import {fitDouyinHeadwear,toDouyinHeadwearUniforms,douyinHeadwearGLSL} from './douyin-headwear.js'

// Eyewear & Douyin props (e.g., src/studio/stage.js / rig-export.js)
import {solveEyewearSocket,blendEyewearStates,resolvePropSocket,solveLiquidSurface,wineLiquidGLSL} from '../posing/prop-sockets.js'
```

### 2. Module 5 — Chiang Pale-Hair Multi-Scattering GLSL & Douyin Groom
- Files:
  - `src/hair-studio/locks/douyin-optics.js` (8 calibrated palettes + `chiangMultiScatterGLSL` + idempotent `patchHairOpticsGLSL` + `evalChiangBounceCPU`)
  - `src/hair-studio/douyin-groom.js` (6 presets + `applyCrownLiftAndFraming` + `generateParametricBangs` (`airBangs`/`curtain8Bangs`/`bluntWispy`) + `generateVellusBabyHair` (600–1200 strands, `0.035–0.055mm`); preserves Codex's `douyinGroomControls`, `normalizeDouyinGroom`, `babyHairGuides`, `applyDouyinGroom`)
  - `tests/hair-studio/douyin-groom.test.mjs` (`7/7 pass`)
- Wiring:
```js
// src/hair-studio/locks/render-shaders.js (or runtime-worker.js)
import {patchHairOpticsGLSL,DOUYIN_HAIR_PALETTES} from './douyin-optics.js'
const patchedHairGLSL=patchHairOpticsGLSL(hairGLSL)

// Hair Studio preset apply / groom pipeline
import {DOUYIN_GROOM_PRESETS,applyCrownLiftAndFraming,generateParametricBangs,generateVellusBabyHair} from './douyin-groom.js'
```

### 3. Module 6 — 16 Douyin Poses, Multi-Elevation Terrain IK & 8 Hand Gestures
- Files:
  - `src/posing/douyin-poses.json` (16 biomechanically bounded full-body pose templates compatible with `templateRotations()`)
  - `src/posing/terrain-ik.js` (`solveTerrainContacts`, `applyDeepSquatGuard`, `TERRAIN_PRESETS`)
  - `src/content/douyin-hand-presets.js` (8 fine hand gestures via `captureHands` + `douyinHandPresetById`)
  - `tests/posing/douyin-poses.test.mjs` (`6/6 pass`)
- Wiring:
```js
// src/posing/templates.js (note: Codex also added lightweight metadata in src/posing/douyin-poses.js; merge or expose full joint templates from douyin-poses.json)
import douyinPoses from './douyin-poses.json' with {type:'json'}

// src/content/starter.js
import {douyinHandPresets} from './douyin-hand-presets.js' // hands: [...builtInHands, ...douyinHandPresets]

// src/posing/index.js
export {solveTerrainContacts,applyDeepSquatGuard,TERRAIN_PRESETS} from './terrain-ik.js'
```

### 4. Module 7 — Blender 5.3 Lossless Douyin GLB Importer Bridge
- Files:
  - `tools/blender/import_humanoit_douyin.py` (standalone Blender 4.2/5.3 CLI + Scripting importer, plus `--self-test`)
  - `src/studio/blender-bridge.js` (browser-safe ESM: `BLENDER_BRIDGE_VERSION`, `buildBlenderBridgeConfig`, `generateBlenderImportScript`)
  - `tests/studio/blender-bridge.test.mjs` (`3/3 pass` incl. Python `py_compile` & `--self-test`)
- Wiring (`src/studio/material-export.js`, 2 lines):
```js
import {generateBlenderImportScript} from './blender-bridge.js'
// Inside textureBundle(...) right next to files['materials.json']=...
const blenderScript=generateBlenderImportScript(look)
if(blenderScript)files['import_douyin_blender.py']=strToU8(blenderScript)
```

---

## Wave 2 — Chinese-Aesthetic Open-Source Modules (Distilled from FaceVerse / HRN / mmd_tools / Paper朱 / VRM 1.0 / Hunyuan3D-2)

> All 10 files below are brand-new with zero conflict against Codex's tracked edits. Combined verification across all 17 Douyin & East-Asian test suites: **`63/63 pass, 0 fail, 0 skipped`** + browser ESM `esbuild` bundle check (`5/5` clean, zero `node:*` leaks).

### 5. East Asian Craniofacial Photo Fitting (`FaceVerse` + `HRN` 3-Tier)
- Files:
  - `src/app/auto-align/east-asian-prior.js` (`EAST_ASIAN_ARCHETYPES`: `pureYouth` / `softV` / `guofengJade` / `coolIdol`; `estimatePerspectiveCompensation` 24–35mm→75mm selfie nose anti-inflation; `extractEastAsianMetrics`; `fitEastAsianHierarchy` 3-tier multi-view solver enforcing zero nasolabial/marionette crease & `eLineProtrusion <= 0`)
  - `tests/app/east-asian-prior.test.mjs` (`6/6 pass`)
- Wiring (`src/app/auto-align/fit-face.js` / `index.js`):
```js
import {fitEastAsianHierarchy} from './east-asian-prior.js'
const ea = fitEastAsianHierarchy({frontLandmarks: front?.points, sideLandmarks: side?.points, focalMm: 35})
const head = applyDouyinProfile(state.head, ea.douyinProfile); Object.assign(head.values, ea.anatomyDeltas.values); Object.assign(head.anatomy.left, ea.anatomyDeltas.left); Object.assign(head.anatomy.right, ea.anatomyDeltas.right)
```
- **Bonus bug catch in Codex's `src/head/douyin-profile.js`**: `deriveDouyinHead` currently passes `0..100` slider values into `mix(a, b, t)` which clamps `t` to `[0, 1]` — normalizing `p.* * 0.01` inside `deriveDouyinHead` will make both UI sliders and `ea.douyinProfile.controls` scale smoothly!

### 6. MMD `.vmd` Dance & Facial Motion Binary Importer (`blender_mmd_tools`)
- Files:
  - `src/motion/vmd-import.js` (`MMD_TO_EPIC_BONES` 65 Japanese bones + `MMD_IK_BONES` + `MMD_TO_DOUYIN_MORPHS` with `DOUYIN_SMILE_MAX = 0.78` zero-nasolabial guard; `parseVmd` v1/v2 Shift-JIS binary parser; `evalVmdBezier`; `convertMmdPosition`/`convertMmdQuaternion`; `retargetVmdToHumanoit` with 35° A-pose arm compensation; `sampleVmdClip`)
  - `tests/motion/vmd-import.test.mjs` (`8/8 pass`)
- Wiring (`src/motion/external.js` / `src/app/motion.js`):
```js
import {retargetVmdToHumanoit, sampleVmdClip} from './vmd-import.js'
if (/\.vmd$/i.test(file)) { const clip = retargetVmdToHumanoit(buffer); /* drive retargeter + rawMorphs via sampleVmdClip(clip, timeSec) */ }
```

### 7. Guoman Translucent Shader & VRM 1.0 Exporter (`Paper朱` + `VRM-Addon`)
- Files:
  - `src/studio/guoman-shader.js` (`GUOMAN_STYLE_PRESETS`: `douyinPorcelain` / `guomanSilk` / `gothicDoll` / `celLuminous`; `guomanShadingGLSL` with zero extra `sampler2D`, chromatic non-gray shadows, nose-shadow softening, floor luminance lift, Fresnel rim; `evalGuomanShadeCPU`; `guomanUniforms`)
  - `src/studio/vrm-export.js` (`EPIC_TO_VRM1_HUMANOID` 55 bones, `VRM1_REQUIRED_BONES` 17 mandatory, `VRM1_EXPRESSION_MAP` 18 presets, `buildVrm1SpringBones` with `breast_l`/`breast_r` + hair/ribbon springs & head/chest/hips colliders, `buildVrm1MToonExtension`, `buildVrm1Extensions`)
  - `tests/studio/guoman-vrm.test.mjs` (`5/5 pass`)
- Wiring (`src/studio/rig-export.js` / `GLTFExporter` hook):
```js
import {buildVrm1Extensions} from './vrm-export.js'
const vrm = buildVrm1Extensions({nodeIndexByName, morphTargetIndexByName, meta: {name: title}, look: stage.pipeline?.look, breastPhysics, guomanStyle})
writer.json.extensionsUsed = [...new Set([...(writer.json.extensionsUsed ?? []), ...vrm.extensionsUsed])]; Object.assign(writer.json.extensions ??= {}, vrm.extensions)
```

### 8. Local Free `Hunyuan3D-2` Prop Generator & Auto Socket Snap-Fitter
- Files:
  - `services/hunyuan3d.mjs` (strict loopback-only anti-SSRF `validateHunyuanEndpoint`, `validateGlbBytes`, `checkHunyuanHealth`, `generateHunyuan3DProp` sync `/generate` + async `/send`+`/status/{uid}`, 8 `DOUYIN_PROP_RECIPES`)
  - `src/wizard/hunyuan-prop-fit.js` (`fitGeneratedPropToSocket` auto-scales & snaps generated GLB props onto `prop-sockets.js` / headwear / shoe anchors)
  - `tests/wizard/hunyuan3d.test.mjs` (`6/6 pass` with live loopback mock HTTP server)
- Wiring (`services/wizard.mjs` / Companion + `src/wizard/`):
```js
const {bytes, recipe} = await generateHunyuan3DProp({recipeId: 'bunnyEars', imageBase64})
const fit = fitGeneratedPropToSocket(meshBox, recipe) // -> { attachBone, localPos, localEulerDeg, scale, pivotOffset, userData }
mesh.scale.setScalar(fit.scale); mesh.position.fromArray(fit.pivotOffset); Object.assign(mesh.userData, fit.userData)
```

---

## Wave 3 — Full Simplified Chinese Localization (`zh-CN` / `EN` Live Switcher)
- Added `src/i18n/index.js` + 3 modular dictionaries (`src/i18n/dict-core.js` [1,613], `src/i18n/dict-beauty.js` [1,737], `src/i18n/dict-wardrobe-hair.js` [1,129]; **4,058 unique entries merged**) + `tests/i18n/i18n.test.mjs` (`5/5 pass`).
- Wired `installDomI18n(document)` in `src/start.js`, mounted `.pg-locale-btn` (`中文` / `EN`) in `src/app/nixie/project-bar.js`, and updated compact CSS labels in `src/app/editor.css` & `src/app/nixie/project-bar.css`.
- Also fixed a 1-char syntax typo (`}))])` -> `})])`) in `src/content/douyin-cases.js:27` and `skinPoreSmooth` GLSL declaration order (`src/skin/diffusion.js` -> `src/skin/material.js`) + `sitting` SVG fallback (`src/app/parts.js`).
- Verified live in browser (`http://127.0.0.1:5848/editor?lang=zh`): lossless `中文 ↔ EN` toggle, 0 console/network errors, 3D character renders cleanly.
