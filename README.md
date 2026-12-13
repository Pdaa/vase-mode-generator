# Vase Mode Generator

Design vases for 3D printing in vase mode (spiralize outer contour) and export a watertight STL, right in the browser. Same look as the [Spiral Ornament Maker](https://pdaa.github.io/spiral-ornament-maker/).

## Use it

**Online:** https://pdaa.github.io/vase-mode-generator/ — published by GitHub Pages on every push to `main`.

**Locally:** `npm run serve`, then http://localhost:8000 (it has to run through a web server because the page uses JavaScript modules).

1. **Mode**: vase or bowl. Bowl mode has its own profiles (rounded, shallow, deep, open, flared, tulip, lotus, footed) and sizes (15-150 mm high, 50-300 mm wide).
2. **Size**: height 30-300 mm, width 20-250 mm in vase mode. **Wall**: single (one line, printed in vase mode) or 0.8-5 mm. A thick wall makes a hollow shell with a solid floor and a flat rim, printed normally (as many walls as fit, no infill). The wall is measured sideways and never thinner than set; where the vase is narrower than twice the wall it is solid.
3. **Profile**: 12 presets (round, tall, wide, flare, wave, drop, pillar, bag, barrel, chalice, bottle, cone). You can also drag the six points of the profile editor.
4. **Cross-section**: circle, polygon (3-12 sides), star, flower or oval, with adjustable corner rounding.
5. **Ridges**: count, depth, style (wave, scallop, pleat, saw), taper towards base or top, and a ridge spiral that turns the ridges on their own.
6. **Pattern**: low-poly pyramids of flat facets on a square, triangle or hex grid (cells around, depth out or in, cell height), or **lowpoly**: the whole wall as flat triangles, with adjustable roughness.
7. **Twist**: the whole cross-section turns up the vase: linear, ease, swirl (out and back) or zigzag.
8. **Bands**: horizontal rings, or helical grooves with spiral starts.
9. **Wobble**: organic, seeded unevenness.
10. **Randomize** makes a new design at the current size. **Back** goes back through the last 50 designs, and **Copy link** shares the exact design (all settings are in the URL).
11. **Safe mode** (on by default): no part of the wall leans out more than the max overhang (25-70°, default 45°), and no layer shifts sideways more than half a line width from the layer below, so no gaps open up going upwards. This uses the line width and layer height under Print check. Where the design wants more, the shape is trimmed (outwards) or filled in (inwards) layer by layer, and the app shows by how much. Turn it off to see the design untrimmed, with steep areas in white.
12. **Print check**: size, narrowest radius, steepest overhang, the share of the wall over your overhang limit (white in the preview), an estimated weight for your line width, and the STL size.
13. **Download STL**: a closed, outward-facing solid. Single wall: flat bottom and top, and the slicer removes the top and infill in vase mode. Thick wall: the hollow shell itself.

## Visitor counter

The line under the stats counts visitors with the free countapi.mileshilliard.com service (key `pdaa-vase-mode-generator-visitors`; the count is public). Each browser is counted once; after that it only reads the number. If the service is down, the line stays empty.

## How the geometry stays safe

Each layer's cross-section is a polar curve r(θ) around the axis. Each layer is star-shaped from the centre, so the wall can never cross itself. Every radius is at least 2 mm. Every layer is sampled along the same rays from the axis (twist turns the shape, not the rays), so the triangles between layers stand straight up. In safe mode each point may stick out at most layer-step × tan(max overhang) beyond the point below it, and move at most half a line width per printed layer either way, so no triangle can lean further. `tests/test_mesh.mjs` builds every preset with every cross-section, plus 150 random and three extreme designs. It checks that each mesh is closed and consistently oriented, with positive volume, the right height and finite vertices; that safe designs stay within the max overhang and the half-line-width layer shift; and that the STL stays under 60 MB.

## Repository

| Path | What |
|---|---|
| `web/index.html` | The app: UI, profile editor, 3D preview (three.js), print check, STL download |
| `web/vase.js` | Geometry: profiles, cross-sections, ridges, twist, bands, wobble, mesh, STL, analysis, random designs. Pure functions, shared by the app and the tests |
| `web/vendor/` | three.js r170 (MIT licence) and its OrbitControls, so the app has no outside dependencies |
| `tests/test_mesh.mjs` | Mesh checks (`npm test`; `RANDOM=1000 npm test` for more random designs) |

## Versions

See `CHANGELOG.md`. The version number lives in `package.json`, in `APP_VERSION` in `web/index.html` and in the `?v=` of its imports (the tests check that all agree). Bump them, add a CHANGELOG entry, push, and add a release on GitHub with the tag `vX.Y.Z`.
