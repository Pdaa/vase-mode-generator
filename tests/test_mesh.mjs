// Checks that every exported solid is a clean, watertight, outward-facing mesh with the right size.
// Runs every preset with every cross-section, then random designs. `node tests/test_mesh.mjs` (RANDOM=500 for more).
import { HOLE_SHAPES, holeField, voronoiField, minStrut, wallOf, profileAt, profileHeights, UNIFORM_T, innerGrid, MAX_SHIFT, PRESETS, BOWL_PRESETS, PATTERNS, MODES, radiusFn, SHAPES, DEFAULTS, buildSolid, toSTL, randomParams, mulberry32, analyze, buildGrid, resolution } from '../web/vase.js';
import { readFileSync } from 'node:fs';

let fails = 0, count = 0;
const topoChecked = new Set();   // the triangle layout depends only on the grid size, so check each size once
const fail = (name, msg) => { fails++; console.error(`FAIL ${name}: ${msg}`); };

function edgeCheck(idx, V) {
  const edges = new Map();
  for (let f = 0; f < idx.length; f += 3) {
    const t = [idx[f], idx[f + 1], idx[f + 2]];
    if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) return ('degenerate triangle');
    for (let e = 0; e < 3; e++) {
      const key = t[e] * V + t[(e + 1) % 3];
      if (edges.has(key)) return ('edge used twice in the same direction');
      edges.set(key, 1);
    }
  }
  for (const key of edges.keys()) {
    const a = Math.floor(key / V), b = key % V;
    if (!edges.has(b * V + a)) return ('open edge');
  }
  return null;
}

function check(name, p) {
  count++;
  const { pos, idx, N, L } = buildSolid(p, true);
  for (let k = 0; k < pos.length; k++) if (!Number.isFinite(pos[k])) return fail(name, 'non-finite vertex');
  // every directed edge exactly once, and its reverse exactly once => closed, consistently oriented 2-manifold
  const V = pos.length / 3;
  for (let f = 0; f < idx.length; f++) if (idx[f] >= V) return fail(name, 'index out of range');
  // Voronoi meshes differ per design, so they are always checked
  if (p.voronoi || (!topoChecked.has(N + 'x' + L) && topoChecked.size < 25)) { topoChecked.add(N + 'x' + L); const e = edgeCheck(idx, V); if (e) return fail(name, e); }
  // signed volume must be positive (normals point out) and below the bounding cylinder
  let vol = 0;
  for (let f = 0; f < idx.length; f += 3) {
    const a = idx[f] * 3, b = idx[f + 1] * 3, c = idx[f + 2] * 3;
    vol += (pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1])
      - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c])
      + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c])) / 6;
  }
  if (!(vol > 0)) return fail(name, `volume ${vol}`);
  let zmin = Infinity, zmax = -Infinity;
  for (let k = 2; k < pos.length; k += 3) { zmin = Math.min(zmin, pos[k]); zmax = Math.max(zmax, pos[k]); }
  if (Math.abs(zmin) > 1e-6 || Math.abs(zmax - p.height) > 1e-3) return fail(name, `z range ${zmin}..${zmax}`);
  // STL size matches the triangle count
  const stl = toSTL(pos, idx, name);
  if (stl.byteLength !== 84 + idx.length / 3 * 50) return fail(name, 'STL size');
  if (stl.byteLength > 60e6) return fail(name, `STL too large (${(stl.byteLength / 1e6).toFixed(1)} MB)`);
  // each layer's radius stays positive and the analysis runs
  const r = resolution(p, false);
  const a = analyze(p, buildGrid(p, r.N, r.L));
  if (!(a.minR >= 1.99) || !Number.isFinite(a.overhangMax)) return fail(name, `analysis ${JSON.stringify(a)}`);
  // safe mode: no face of the exported wall leans out more than the limit
  if (p.safe) {
    const fa = analyze(p, { pos, N, L }, p.overhang);
    if (fa.overhangMax > p.overhang + 0.05) return fail(name, `safe mode overhang ${fa.overhangMax.toFixed(2)}° > ${p.overhang}°`);
    if (fa.layerShift > MAX_SHIFT * p.lineWidth * 1.01) return fail(name, `safe mode layer shift ${fa.layerShift.toFixed(3)} mm > ${(MAX_SHIFT * p.lineWidth).toFixed(3)} mm`);
  }
}

for (const [pre, profile] of Object.entries(PRESETS))
  for (const shape of SHAPES)
    check(`${pre}/${shape}`, { ...DEFAULTS, profile, shape });

for (const [pre, profile] of Object.entries(BOWL_PRESETS)) {
  const p = { ...DEFAULTS, mode: 'bowl', height: MODES.bowl.height[2], diameter: MODES.bowl.diameter[2], profile };
  check(`bowl ${pre}`, p);
  // at the default size the plain bowl is printable as drawn (safe mode has nothing to trim)
  const plain = { ...p, ridges: 0, twist: 0, safe: 0 }, r = resolution(plain, true);
  const a = analyze(plain, buildGrid(plain, r.N, r.L));
  if (a.overhangMax > 45) fail(`bowl ${pre}`, `leans out ${a.overhangMax.toFixed(1)}° at the default size`);
}
for (const pattern of PATTERNS) for (const shape of ['circle', 'star']) for (const safe of [0, 1]) {
  const p = { ...DEFAULTS, pattern, shape, safe, patternCount: 9, patternDepth: pattern === 'lowpoly' ? 2 : 4, patternStretch: 0.8 };
  check(`pattern ${pattern}/${shape}/safe${safe}`, p);
  // the pattern meets itself where the wall wraps around
  const f = radiusFn(p);
  for (let k = 0; k <= 40; k++) if (Math.abs(f(k / 40, 0) - f(k / 40, Math.PI * 2)) > 1e-6) { fail(`pattern ${pattern} seam`, `t=${k / 40}`); break; }
  // and actually changes the wall
  if (pattern !== 'none') { const g = radiusFn({ ...p, pattern: 'none' }); let d = 0; for (let k = 0; k < 400; k++) d = Math.max(d, Math.abs(f(k / 400, k * 0.37) - g(k / 400, k * 0.37))); if (d < 0.5) fail(`pattern ${pattern}`, 'no visible effect'); }
}

// thick walls: closed shells, and the wall really is as thick as asked (measured sideways, in a few layers)
for (const [name, extra] of [['circle', {}], ['star+ridges', { shape: 'star', points: 6, starDepth: 0.4, ridges: 24, ridgeDepth: 4 }],
                             ['hex', { pattern: 'hex', ridges: 0, patternDepth: -3 }], ['bowl', { mode: 'bowl', height: 70, diameter: 180, profile: BOWL_PRESETS.tulip }],
                             ['bottle neck', { profile: PRESETS.bottle, diameter: 40 }]])
  for (const wall of [0.8, 2, 5]) {
    const p = { ...DEFAULTS, ...extra, wall };
    check(`wall ${wall} ${name}`, p);
    const r = resolution(p, false), g = buildGrid(p, r.N, r.L), ig = innerGrid(p, g), N = r.N;
    for (const j of [ig.j0, Math.floor((ig.j0 + r.L) / 2), r.L]) {
      const ob = j * N * 3, ib = (j - ig.j0) * N * 3;
      let thin = Infinity;
      for (let i = 0; i < N; i += 3) {
        const x = ig.inner[ib + i * 3], y = ig.inner[ib + i * 3 + 1];
        if (Math.hypot(x, y) <= 0.31) continue;                 // collapsed: solid there
        for (let k = 0; k < N; k++) {
          const ax = g.pos[ob + k * 3], ay = g.pos[ob + k * 3 + 1], bx = g.pos[ob + ((k + 1) % N) * 3], by = g.pos[ob + ((k + 1) % N) * 3 + 1];
          const ex = bx - ax, ey = by - ay; const f = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
          thin = Math.min(thin, Math.hypot(x - ax - f * ex, y - ay - f * ey));
        }
      }
      if (thin < wall * 0.98) { fail(`wall ${wall} ${name}`, `only ${thin.toFixed(2)} mm thick at layer ${j}`); break; }
    }
  }

// profile points at uneven heights: the curve goes through every point, bad heights fall back to even spacing
{
  const T = [0, 0.06, 0.5, 0.55, 0.95, 1];
  for (const [name, pts] of Object.entries(PRESETS)) {
    for (let i = 0; i < 6; i++) if (Math.abs(profileAt(pts, T[i], T) - pts[i]) > 1e-9) fail(`profile heights ${name}`, `misses point ${i}`);
    check(`profile heights ${name}`, { ...DEFAULTS, profile: pts, profileT: T });
  }
  for (const bad of [[0, 0.5, 0.4, 0.6, 0.8, 1], [0.1, 0.2, 0.4, 0.6, 0.8, 1], [0, 0.2, 0.4, 0.6, 0.8], [0, 0.2, 0.21, 0.6, 0.8, 1]])
    if (profileHeights(PRESETS.round, bad).join() !== UNIFORM_T.join()) fail('profile heights', `accepted ${bad}`);
}

// Voronoi: closed meshes from sharp to organic, honeycomb to random, with and without safe mode; in safe mode
// hole ceilings are arches, so almost no surface faces down steeper than the limit
for (const [name, v] of [['sharp', { vOrganic: 0 }], ['organic', { vOrganic: 1 }], ['most organic', { vOrganic: 1.5, vStrut: 6 }],
                         ['honeycomb', { vJitter: 0, vCells: 12 }], ['tall cells', { vStretch: 3, vCells: 5 }], ['thin struts', { vStrut: 1, vCells: 20 }],
                         ['bowl', { mode: 'bowl', height: 70, diameter: 180, profile: BOWL_PRESETS.open, wall: 3 }], ['twisted star', { shape: 'star', twist: 180, ridges: 0 }]])
  for (const safe of [0, 1]) {
    const p = { ...DEFAULTS, ridges: 0, ...v, voronoi: 1, safe };
    check(`voronoi ${name} safe${safe}`, p);
    if (safe) {
      const { pos, idx } = buildSolid(p, true);
      let area = 0, over = 0; const lim = Math.sin((p.overhang + 10) * Math.PI / 180);
      for (let f = 0; f < idx.length; f += 3) {
        const a = idx[f] * 3, b = idx[f + 1] * 3, c = idx[f + 2] * 3;
        if (pos[a + 2] < 0.01 && pos[b + 2] < 0.01 && pos[c + 2] < 0.01) continue;
        const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
        if (!l) continue; area += l / 2; if (-nz / l > lim) over += l / 2;
      }
      if (over / area > 0.015) fail(`voronoi ${name} safe`, `${(over / area * 100).toFixed(2)}% of the surface faces down steeper than ${p.overhang + 10}°`);
    }
  }

// Holes: every shape closed, with and without safe mode and offset rows, in a vase, a bowl and a narrow bottle
for (const hShape of HOLE_SHAPES) for (const safe of [0, 1]) {
  check(`holes ${hShape} safe${safe}`, { ...DEFAULTS, ridges: 0, holes: 1, hShape, safe, hOffset: safe });
}
check('holes bowl', { ...DEFAULTS, mode: 'bowl', height: 70, diameter: 180, profile: BOWL_PRESETS.open, holes: 1, hShape: 'hex', hCount: 24 });
check('holes bottle neck', { ...DEFAULTS, profile: PRESETS.bottle, holes: 1, hShape: 'round', hSize: 1, hCount: 30 });

// Printable cut walls: wall at least two lines, and between holes never less than minStrut — measured on the
// field row by row: a strut's width is estimated from its horizontal and vertical run through each solid point
function strutCheck(name, p) {
  const r = resolution(p, true), g = buildGrid(p, r.N, r.L), ig = innerGrid(p, g), N = r.N;
  const f = p.voronoi ? voronoiField(p, g, ig.j0) : holeField(p, g, ig.j0);
  if (wallOf(p) < 2 * p.lineWidth - 1e-9) return fail(name, `wall ${wallOf(p)} mm`);
  const rows = r.L - ig.j0 + 1, dz = p.height / r.L, need = minStrut(p) * 0.75;   // the run-based estimate reads low at strut corners;
  const solid = (i, j) => f[j * N + ((i % N) + N) % N] > 0;
  let worst = Infinity;
  for (let j = 1; j < rows - 1; j++) {
    let rr = 0; for (let i = 0; i < N; i++) { const q = ((j + ig.j0) * N + i) * 3; rr += Math.hypot(g.pos[q], g.pos[q + 1]); }
    const du = 2 * Math.PI * (rr / N) / N;
    for (let i = 0; i < N; i += 2) {
      if (!solid(i, j)) continue;
      const fv = (ii, jj) => f[jj * N + ((ii % N) + N) % N];
      let a = 0; while (a < N && solid(i - a - 1, j)) a++;
      let b = 0; while (b < N && solid(i + b + 1, j)) b++;
      if (a + b + 1 >= N) continue;                      // the whole row is solid
      let c = 0; while (j - c - 1 >= 0 && solid(i, j - c - 1)) c++;
      let d = 0; while (j + d + 1 < rows && solid(i, j + d + 1)) d++;
      if (j - c - 1 < 0 || j + d + 1 >= rows) continue;   // joined to the rim or floor
      // exact edge positions (where the field crosses zero), so the grid spacing doesn't distort the width
      const cut = (v0, v1) => v0 / (v0 - v1);
      const left = (i - a - 1) + cut(fv(i - a - 1, j), fv(i - a, j)), right = (i + b) + cut(fv(i + b, j), fv(i + b + 1, j));
      const low = (j - c - 1) + cut(fv(i, j - c - 1), fv(i, j - c)), high = (j + d) + cut(fv(i, j + d), fv(i, j + d + 1));
      const h = (right - left) * du, v = (high - low) * dz, t = h * v / Math.hypot(h, v);
      if (t < worst) worst = t;
    }
  }
  if (worst < need) fail(name, `strut only ${worst.toFixed(2)} mm (need ${minStrut(p).toFixed(2)})`);
}
for (const hShape of HOLE_SHAPES) strutCheck(`strut holes ${hShape}`, { ...DEFAULTS, ridges: 0, holes: 1, hShape, hSize: 1, hCount: 24 });
strutCheck('strut holes neck', { ...DEFAULTS, profile: PRESETS.bottle, ridges: 0, holes: 1, hShape: 'square', hSize: 1, hCount: 30 });
strutCheck('strut holes wide line', { ...DEFAULTS, ridges: 0, holes: 1, hShape: 'round', hSize: 1, lineWidth: 1.0 });
for (const vOrganic of [0, 1]) strutCheck(`strut voronoi organic ${vOrganic}`, { ...DEFAULTS, ridges: 0, voronoi: 1, vStrut: 1, vCells: 16, vOrganic });

const rnd = mulberry32(12345);
const n = +(process.env.RANDOM || 150);
for (let i = 0; i < n; i++) {
  const keep = { voronoi: i % 11 === 5 ? 1 : 0, holes: i % 13 === 6 ? 1 : 0, wall: i % 7 === 3 ? [0.8, 1.6, 3, 5][i % 4] : 0, mode: i % 4 ? 'vase' : 'bowl', height: 40 + Math.round(rnd() * 260), diameter: 30 + Math.round(rnd() * 220), safe: i % 3 ? 1 : 0, overhang: 30 + Math.round(rnd() * 40), lineWidth: [0.4, 0.5, 0.6, 0.8, 1.0][i % 5], layerHeight: [0.12, 0.2, 0.28, 0.32][i % 4] };
  check(`random#${i}`, randomParams(keep, rnd));
}
// extremes
check('extreme', { ...DEFAULTS, height: 300, diameter: 250, shape: 'star', points: 12, starDepth: 0.6, ridges: 60, ridgeDepth: 8, twist: 720, twistMode: 'zigzag', bandAmp: 8, bands: 20, bandSpiral: 12, wobble: 1 });
// the deepest settings the sliders allow
const deepest = { ...DEFAULTS, shape: 'star', points: 12, starDepth: 0.85, ridges: 60, ridgeDepth: 25, bandAmp: 25, bands: 20, bandSpiral: 12, wobble: 2.5, twist: 720, twistMode: 'zigzag' };
for (const safe of [0, 1]) for (const wall of [0, 5]) {
  check(`deepest safe${safe} wall${wall}`, { ...deepest, safe, wall });
  check(`deepest pattern safe${safe} wall${wall}`, { ...DEFAULTS, pattern: 'hex', patternDepth: 20, patternCount: 6, ridges: 0, safe, wall });
  check(`deepest sunk pattern safe${safe} wall${wall}`, { ...DEFAULTS, pattern: 'square', patternDepth: -20, patternCount: 8, ridges: 0, safe, wall });
  check(`deepest lowpoly safe${safe} wall${wall}`, { ...DEFAULTS, pattern: 'lowpoly', patternDepth: 20, patternCount: 8, ridges: 0, safe, wall });
  check(`deepest flower bowl safe${safe} wall${wall}`, { ...DEFAULTS, mode: 'bowl', height: 70, diameter: 180, profile: BOWL_PRESETS.open, shape: 'flower', petals: 8, petalDepth: 0.8, ridgeDepth: 25, safe, wall });
}
check('extreme safe 30°', { ...DEFAULTS, height: 300, diameter: 250, shape: 'star', points: 12, starDepth: 0.6, ridges: 60, ridgeDepth: 8, twist: 720, twistMode: 'zigzag', bandAmp: 8, bands: 20, bandSpiral: 12, wobble: 1, profile: PRESETS.chalice, overhang: 30 });
check('tiny', { ...DEFAULTS, height: 20, diameter: 20, ridgeDepth: 8, bandAmp: 8, wobble: 1 });

// the version number agrees everywhere
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version;
const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const appV = (html.match(/APP_VERSION = '([^']+)'/) || [])[1];
if (appV !== pkg) fail('version', `package.json ${pkg} vs index.html ${appV}`);
for (const m of html.matchAll(/\?v=([0-9.]+)/g)) if (m[1] !== pkg) fail('version', `?v=${m[1]} vs ${pkg}`);

console.log(`${count} designs checked, ${fails} failures`);
process.exit(fails ? 1 : 0);
