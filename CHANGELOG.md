# Changelog

## v1.15.0 — 2026-12-14
- Cutout: the Voronoi section is now Cutout, with off, voronoi and holes. Holes: a grid of round, square, diamond, triangle (point up), hex, slot or drop holes; holes around, cell height, hole size and offset rows (brick). Holes keep whole cells between the solid rims.
- Always printable cutouts: the wall is at least two line widths (and 1.6 mm), and the material between holes at least two line widths (and 1.2 mm), at every height: holes shrink in a narrow neck, Voronoi struts are never thinner. Organic Voronoi only ever thickens struts. In safe mode hole tops become pointed arches, as before.
- The info line shows the open share and the minimum between holes.
- Tests: every hole shape closed (with and without safe mode and offset rows, in a bowl and a narrow neck), and the wall between holes measured at every height for holes and Voronoi.

## v1.14.0 — 2026-12-14
- Less lag: while a slider or a profile point is dragged, the preview pauses (dimmed) and only the numbers and the profile drawing follow; the vase is rebuilt once, on release. Keyboard changes still update straight away.

## v1.13.1 — 2026-12-14
- The preview no longer has the scanline stripes; the rest of the page keeps them.

## v1.13.0 — 2026-12-13
- Overhangs show in purple instead of white.

## v1.12.0 — 2026-12-13
- Voronoi: cuts a Voronoi pattern of holes through the wall, in vase and bowl mode. Settings: cells around, cell height, strut width, organic (sharp cells to rounded holes with webbed struts), random (honeycomb to irregular), seed, and a solid rim at the foot and top. Needs a thick wall (a single wall becomes 1.6 mm) and is printed normally.
- In safe mode the tops of the holes become pointed arches, so no hole ceiling is flatter than the max overhang.
- The info line shows how much of the wall is open.
- Tests: Voronoi meshes are closed (sharp to organic, honeycomb, tall cells, thin struts, bowl, twisted star, with and without safe mode), and in safe mode at most 1.5% of the surface faces down more than 10° past the limit.

## v1.11.0 — 2026-12-13
- The stats and warnings sit behind a closed "info" line under the buttons; click it to open. The line shows how many warnings there are. The preview is taller.

## v1.10.0 — 2026-12-13
- Profile preset buttons removed; the outline is shaped in the profile editor only (vase and bowl mode still start from their own outline).
- New layout that fits a 1920 × 1080 screen without scrolling: shape and print settings on the left, the preview in the middle, surface settings (ridges, pattern, twist, bands, wobble) on the right. Tighter spacing, labels on one line. Smaller screens get two columns, phones one.

## v1.9.0 — 2026-12-13
- Profile editor: the four middle points can now be dragged up and down too, to set the height of each point (sharp shoulders, low bellies, tall necks). The bottom and top points stay at the bottom and top. Presets put the points back at even heights. Point heights are part of the share link.
- Randomize sometimes moves the point heights a little.

## v1.8.0 — 2026-12-13
- Far deeper settings: ridges and bands up to 25 mm (were 8), patterns ±20 mm and low-poly roughness up to 20 mm (were 6), star depth up to 85% (was 60%), petal depth up to 80% (was 50%), wobble up to 250% (was 100%).
- Safe mode still keeps every design printable; on the deepest settings it trims and fills a lot, and says how much.
- Tests: the deepest settings of every kind, with and without safe mode, single wall and 5 mm wall.

## v1.7.0 — 2026-12-13
- Wall thickness, in vase and bowl mode: single (one line, printed in vase mode) or 0.8-5 mm. A thick wall makes a hollow shell: the inner wall keeps the set distance from the outside in every layer (narrow ridges and crests are filled, never too thin), with a solid floor (the wall thickness, at least 1.2 mm) and a flat rim. Where the vase is narrower than twice the wall, it is solid, and the app says so.
- The preview shows the inner wall, floor and rim; the stats say how to print it (vase mode, or how many walls and no infill) and estimate the weight for the real wall.
- Shells keep the STL under about 50 MB (a little coarser than single walls). The file name says the mode and wall.
- Tests: shells are closed, and the wall is at least as thick as set (circle, star with ridges, sunk hex pattern, bowl, narrow bottle neck; 0.8, 2 and 5 mm).

## v1.6.0 — 2026-12-13
- Bowl mode: its own 8 profiles (rounded, shallow, deep, open, flared, tulip, lotus, footed), sizes (15-150 mm high, 50-300 mm wide, default 70 × 180) and 24 pattern cells around. At the default size none of the bowls leans out more than 45°.
- Patterns: low-poly pyramids of flat facets on a square, triangle or hex grid (cells around, depth out or in, cell height), and a low-poly look that turns the whole wall into flat triangles with adjustable roughness. Patterns meet seamlessly all the way around and follow the twist.
- Picking a pattern turns ridges off (they can be added back), so the pattern shows. Patterns are drawn with flat shading for crisp facets.
- Randomize keeps the mode and sometimes picks a pattern.
- Tests: every bowl profile, every pattern (with and without safe mode), seam check, bowls printable at their default size.

## v1.5.0 — 2026-12-13
- Visitor counter under the stats, same as the Spiral Ornament Maker (countapi.mileshilliard.com, public count; each browser counted once).

## v1.4.0 — 2026-12-13
- Safe mode now also stops gaps going upwards: no layer may shift sideways more than half a line width from the layer below, inwards or outwards. Steep inward steps are filled in, and the app says by how much.
- Line width and layer height are part of the design (Print check), because they set how steep the wall may be.
- New stat: largest layer shift, in mm and as a share of the line. Without safe mode, a warning shows when gaps are likely.
- Tests: safe designs are also checked for layer shift, across line widths 0.4-1.0 mm and layer heights 0.12-0.32 mm.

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
