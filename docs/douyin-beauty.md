# Douyin Beauty workflow

Humanoit now includes a Douyin portrait workflow for youthful, polished character studies. The workflow keeps the original Realistic and Anime paths unchanged when every Douyin control is at its neutral value.

## Style cards

The Face Studio look controls expose three profile cards.

- `Pure youth` keeps a short midface, rounded chin, supported nasal base, soft apple cheeks and a restrained E-line lip guard.
- `Soft V` narrows the lower face while keeping the chin transition rounded.
- `K-beauty` combines an open parallel lid, a smaller lifted nose tip, fuller lips and a softer jaw.

The profile sliders are bounded before geometry is changed. The lip control is coupled to a local E-line guard so a fuller lip does not push the mouth past the nose-tip to chin line. Eye sphere growth is coupled to lid clearance. Aegyo-sal and lid-fold values are geometric controls, with shader makeup remaining an independent layer.

Hair Studio adds `Curtain wisps`, `Soft crown` and `Clean maiden` cards. Each card controls crown lift, face framing, vellus density, vellus opacity, silk finish and motion. Hair colors include cool brown, milk-tea blonde, platinum rose and soft black. The vellus layer is kept separate from the main hair material so it can be hidden or exported independently.

## Camera, lights and gaze

Use the 70, 75 or 85 mm portrait lens buttons for close-ups. The Douyin portrait rig uses a butterfly key, ring fill and two catchlight directions. `lookAtCamera()` returns bounded horizontal and vertical eye targets for the active camera. The bounds are deliberately conservative to avoid white-eye inversion during head turns.

The expression cards include pure-desire smile, wink spark, pout, brow query and a restrained 76 percent laugh. They pass through the existing corrective filter before being applied.

## Skin and iris rendering

Douyin skin uses the existing procedural face-space makeup path, with cold milk-pink grading, regional roughness, weakened pores and the dual-lobe skin response. The skin material records F0 `0.028`, a broad lobe at `roughness * 1.5` and a narrow lobe at `roughness * 0.4`. No additional sampler is needed for the regional makeup controls.

Douyin Iris keeps the eight iris styles, adds dual-window catchlights to the baked atlas and records cornea optics metadata. The neutral eye path returns without painting or changing the original iris material.

## Export parity

GLB export includes a `userData.douyinBeauty` manifest. It identifies the baked channels and provides mapping hints for Blender, Unreal Engine 5 and Unity.

- Base color contains the cold-pink grade, blush and complexion layers.
- Roughness contains the regional water-gloss and velvet-matte response.
- Normal contains the weakened pore field and baked makeup relief.
- Iris and cornea metadata record the catchlight and optical settings.

The manifest is descriptive. It does not embed third-party assets or private reference images. External renderers should keep the project color pipeline in linear space until the final sRGB transform.

## Optional packages

Momentum and Facial Anatomy are optional private packages. The current checkout does not contain a verified Momentum `.fmr` or a Facial Anatomy atlas. The editor therefore keeps the local Epic body package and procedural facial path available, marks the optional tests as skipped when their package is absent and never substitutes an unverified download. Install a package through Settings → Integrations → Packages after reviewing its publisher terms. Installed files stay outside Git.

## Automation and persistence

Douyin profile, hair profile, camera, gaze and export settings are carried by the controls protocol and the `.humanoit` document. Invalid values are rejected before load, and undo checkpoints include the profile and hair changes. Older documents omit these fields and retain their previous rendering path.
