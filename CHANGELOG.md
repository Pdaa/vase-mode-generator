# Changelog

## v1.3.0 — 2026-12-13
- Safe mode (on by default): the wall can never lean out more than the max overhang (25-70°, default 45°). Each layer may stick out at most layer-step × tan(overhang) beyond the layer below; where the design wants more, it is trimmed, and the app says by how much. Applies to the preview, the stats and the STL.
- All layers are now sampled along the same rays from the axis and twist turns the shape, so strongly twisted designs no longer get sheared triangles.
- Max overhang and safe mode are part of the design (and the share link).
- Tests: every safe design is checked for overhang on the exported mesh.

## v1.2.0 — 2026-12-13
- Removed the explanation texts (intro, preview caption, notes, tips) for more room; the profile editor is now full width.

## v1.1.0 — 2026-12-13
- Same look as the Spiral Ornament Maker: green-phosphor terminal, one colour. The vase preview is green, with overhangs in white.
- Removed the filament colour picker.

## v1.0.0 — 2026-12-13
- First version: 12 profile presets and a draggable profile editor; circle, polygon, star, flower and oval cross-sections; ridges (4 styles, taper, spiral); twist (4 modes); bands and helical grooves; seeded wobble.
- Randomize with Back, shareable links, filament colours.
- Print check: overhangs in red, narrowest radius, weight estimate, ridge spacing and bed-size warnings.
- Watertight binary STL export, checked by `tests/test_mesh.mjs` and GitHub Actions.
