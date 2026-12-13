// Vase geometry: every cross-section is a polar curve r(θ) around the vase axis, so each layer is
// star-shaped from the centre and the side surface can never cross itself. The solid (side + flat
// bottom + flat top) is watertight, which is what slicers want for vase mode (spiralize outer contour).
// Pure functions, no DOM: the app and the Node tests both import this file.

export const PRESETS = {
  round:   [0.55, 0.85, 1.00, 0.95, 0.75, 0.50],
  tall:    [0.62, 0.72, 0.78, 0.78, 0.74, 0.70],
  wide:    [0.70, 0.95, 1.00, 1.00, 0.95, 0.88],
  flare:   [0.45, 0.45, 0.50, 0.60, 0.80, 1.00],
  wave:    [0.60, 0.88, 0.62, 0.80, 1.00, 0.72],
  drop:    [0.70, 1.00, 0.95, 0.70, 0.45, 0.36],
  pillar:  [1.00, 1.00, 1.00, 1.00, 1.00, 1.00],
  bag:     [0.72, 0.92, 1.00, 0.85, 0.55, 0.62],
  barrel:  [0.75, 0.92, 1.00, 1.00, 0.92, 0.75],
  chalice: [0.38, 0.30, 0.40, 0.70, 0.95, 1.00],
  bottle:  [0.80, 1.00, 0.98, 0.62, 0.34, 0.36],
  cone:    [1.00, 0.90, 0.78, 0.66, 0.55, 0.45],
};

export const SHAPES = ['circle', 'polygon', 'star', 'flower', 'oval'];
export const RIDGE_STYLES = ['wave', 'scallop', 'pleat', 'saw'];
export const TWIST_MODES = ['linear', 'ease', 'swirl', 'zigzag'];

export const DEFAULTS = {
  height: 150, diameter: 100,
  profile: PRESETS.round.slice(),
  shape: 'circle', sides: 6, points: 5, starDepth: 0.3, petals: 6, petalDepth: 0.25, aspect: 0.7, round: 0.3,
  ridges: 24, ridgeDepth: 3, ridgeStyle: 'wave', ridgeTaper: 0, ridgeTwist: 0,
  twist: 90, twistMode: 'linear',
  bandAmp: 0, bands: 4, bandSpiral: 0,
  wobble: 0, seed: 1,
  safe: 1, overhang: 45,      // safe mode: no part of the wall leans out more than `overhang` degrees,
  lineWidth: 0.6, layerHeight: 0.2,  // and no layer shifts sideways more than half a line width from the one below
};
export const MAX_SHIFT = 0.5;   // share of the line width a layer may shift sideways and still sit on the one below
/** Steepest lean from vertical (degrees, either way) at which consecutive layers still overlap. */
export function maxLean(p) { return Math.atan(MAX_SHIFT * p.lineWidth / p.layerHeight) * 180 / Math.PI; }


export const MIN_R = 2;           // mm, smallest radius anywhere
const TAU = Math.PI * 2;

export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* ---------- profile: smooth curve through the control points, bottom (t=0) to top (t=1) ---------- */
export function profileAt(pts, t) {
  const n = pts.length - 1;
  const x = Math.min(Math.max(t, 0), 1) * n;
  const k = Math.min(Math.floor(x), n - 1);
  const u = x - k;
  const p0 = pts[Math.max(k - 1, 0)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(k + 2, n)];
  // Catmull-Rom, clamped ends
  const v = 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
  return Math.max(v, 0.04);
}

/* ---------- cross-section: tabulated polar radius, max = 1 ---------- */
const M = 2048;
const shapeCache = new Map();

function polyRadius(radii, th) {
  // radius along the ray at angle th of the closed polygon whose vertices sit at equal angles
  const V = radii.length, step = TAU / V;
  let a = ((th % TAU) + TAU) % TAU;
  const k = Math.min(Math.floor(a / step), V - 1);
  const p0 = k * step, p1 = p0 + step;
  const ax = radii[k] * Math.cos(p0), ay = radii[k] * Math.sin(p0);
  const b = radii[(k + 1) % V];
  const bx = b * Math.cos(p1), by = b * Math.sin(p1);
  const ex = bx - ax, ey = by - ay, dx = Math.cos(a), dy = Math.sin(a);
  return (ax * ey - ay * ex) / (dx * ey - dy * ex);
}

export function shapeKey(p) {
  switch (p.shape) {
    case 'polygon': return `polygon|${p.sides}|${p.round}`;
    case 'star': return `star|${p.points}|${p.starDepth}|${p.round}`;
    case 'flower': return `flower|${p.petals}|${p.petalDepth}|${p.round}`;
    case 'oval': return `oval|${p.aspect}`;
    default: return 'circle';
  }
}

export function shapeTable(p) {
  const key = shapeKey(p);
  if (shapeCache.has(key)) return shapeCache.get(key);
  let tab = new Float64Array(M);
  let period = TAU;
  for (let i = 0; i < M; i++) {
    const th = TAU * i / M;
    let r = 1;
    switch (p.shape) {
      case 'polygon': {
        const n = p.sides | 0; period = TAU / n;
        // rotate so a flat side faces +x (front)
        r = polyRadius(new Array(n).fill(1), th + Math.PI / n);
        break;
      }
      case 'star': {
        const n = p.points | 0; period = TAU / n;
        const radii = []; for (let k = 0; k < n; k++) radii.push(1, 1 - p.starDepth);
        r = polyRadius(radii, th);
        break;
      }
      case 'flower': {
        const n = p.petals | 0; period = TAU / n;
        r = (1 - p.petalDepth) + p.petalDepth * Math.abs(Math.cos(n * th / 2));
        break;
      }
      case 'oval': {
        const a = 1, b = p.aspect, c = Math.cos(th), s = Math.sin(th);
        r = 1 / Math.sqrt((c / a) ** 2 + (s / b) ** 2);
        break;
      }
    }
    tab[i] = r;
  }
  const round = p.shape === 'circle' || p.shape === 'oval' ? 0 : p.round;
  if (round > 0) {
    // round the corners: circular Gaussian blur, width a share of one repeat of the shape
    const sigma = round * 0.3 * period / TAU * M;
    const h = Math.ceil(sigma * 3);
    const w = []; let ws = 0;
    for (let k = -h; k <= h; k++) { const v = Math.exp(-0.5 * (k / sigma) ** 2); w.push(v); ws += v; }
    const out = new Float64Array(M);
    for (let i = 0; i < M; i++) {
      let s = 0;
      for (let k = -h; k <= h; k++) s += tab[(i + k + M * 8) % M] * w[k + h];
      out[i] = s / ws;
    }
    tab = out;
  }
  let mx = 0; for (let i = 0; i < M; i++) mx = Math.max(mx, tab[i]);
  for (let i = 0; i < M; i++) tab[i] /= mx;
  shapeCache.set(key, tab);
  if (shapeCache.size > 40) shapeCache.delete(shapeCache.keys().next().value);
  return tab;
}

function sampleTab(tab, th) {
  let x = (th / TAU) * M; x = ((x % M) + M) % M;
  const i = Math.floor(x), f = x - i;
  return tab[i] * (1 - f) + tab[(i + 1) % M] * f;
}

/* ---------- surface details ---------- */
function ridgeWave(style, u) {
  // u = phase in radians; returns 0..1 (1 = ridge crest)
  switch (style) {
    case 'scallop': return Math.abs(Math.cos(u / 2));
    case 'pleat': { const f = ((u / TAU) % 1 + 1) % 1; return 1 - Math.abs(2 * f - 1); }
    case 'saw': { const f = ((u / TAU) % 1 + 1) % 1; const s = 0.82; return f < s ? f / s : (1 - f) / (1 - s); }
    default: return 0.5 + 0.5 * Math.cos(u);
  }
}

export function twistAt(p, t) {
  const A = p.twist * Math.PI / 180;
  switch (p.twistMode) {
    case 'ease': return A * t * t * (3 - 2 * t);
    case 'swirl': return A * Math.sin(Math.PI * t);
    case 'zigzag': { const q = t * 4, f = q % 1; return A * (q % 2 < 1 ? f : 1 - f); }   // back and forth, twice
    default: return A * t;
  }
}

function wobbleTerms(seed) {
  const rnd = mulberry32(seed * 7919 + 17);
  const terms = [];
  for (let k = 0; k < 5; k++) terms.push({ m: 1 + Math.floor(rnd() * 4), f: 0.4 + rnd() * 1.8, a: 0.4 + rnd() * 0.6, ph: rnd() * TAU, ph2: rnd() * TAU });
  const s = terms.reduce((q, x) => q + x.a, 0);
  terms.forEach(x => x.a /= s);
  return terms;
}

/** Radius function for a parameter set: returns (t 0..1, θ in shape frame) -> radius in mm. */
export function radiusFn(p) {
  const tab = shapeTable(p);
  const R = p.diameter / 2;
  const rt = p.ridgeTwist * Math.PI / 180;
  const wob = p.wobble > 0 ? wobbleTerms(p.seed) : null;
  return (t, th, base) => {
    let r = base * sampleTab(tab, th);
    if (p.ridges > 0 && p.ridgeDepth > 0) {
      const tp = p.ridgeTaper;
      const mul = tp >= 0 ? 1 - tp * (1 - t) : 1 + tp * t;
      r += p.ridgeDepth * mul * ridgeWave(p.ridgeStyle, p.ridges * (th - rt * t));
    }
    if (p.bandAmp > 0 && p.bands > 0) r += p.bandAmp * Math.sin(TAU * p.bands * t + p.bandSpiral * th);
    if (wob) {
      let w = 0;
      for (const q of wob) w += q.a * Math.sin(q.m * th + q.ph) * Math.sin(TAU * q.f * t + q.ph2);
      r += p.wobble * w * R * 0.25;
    }
    return Math.max(r, MIN_R);
  };
}

/** How finely to sample, from the amount of detail around and up the vase. */
export function resolution(p, fine) {
  let around = 1;
  if (p.ridges > 0 && p.ridgeDepth > 0) around = Math.max(around, p.ridges);
  if (p.shape === 'polygon') around = Math.max(around, p.sides);
  if (p.shape === 'star') around = Math.max(around, p.points * 2);
  if (p.shape === 'flower') around = Math.max(around, p.petals * 2);
  if (p.bandAmp > 0) around = Math.max(around, Math.abs(p.bandSpiral));
  const perFeature = fine ? 28 : 14;
  const N = Math.min(fine ? 1024 : 512, Math.max(fine ? 360 : 180, Math.ceil(around * perFeature / 4) * 4));
  // up: twist moves features sideways, bands add vertical waves
  const twistTurns = Math.abs(p.twist) / 360 * (p.twistMode === 'zigzag' ? 4 : 1) + Math.abs(p.ridgeTwist) / 360;
  const sideways = twistTurns * Math.max(around, 1) * 6;
  const vert = (p.bandAmp > 0 ? p.bands * 16 : 0) + (p.wobble > 0 ? 24 : 0);
  const want = Math.max(p.height / (fine ? 0.6 : 1.2), 60 + sideways + vert);
  const L = Math.min(fine ? 500 : 240, Math.ceil(want));
  return { N, L };
}

/** Side surface grid: (L+1) rings of N points, ring j at z = j/L * height.
 *  Every ring is sampled along the same N rays from the axis; twist turns the shape, not the rays,
 *  so the wall's triangles always stand straight up between two rings (no shearing on strong twist).
 *  Safe mode, bottom to top, per point and the point below it on the same ray:
 *  - outwards it may stick out at most step × tan(min(overhang, lean limit)): no overhang beyond the limit;
 *  - inwards it may pull in at most step × tan(lean limit): every printed layer still rests on at least
 *    half a line width of the layer below, so no gaps open up going upwards.
 *  A triangle between two rings then can't lean (either way) more than these limits. */
export function buildGrid(p, N, L) {
  const rf = radiusFn(p);
  const R = p.diameter / 2;
  const pos = new Float32Array((L + 1) * N * 3);
  const cosT = new Float64Array(N), sinT = new Float64Array(N);
  for (let i = 0; i < N; i++) { cosT[i] = Math.cos(TAU * i / N); sinT[i] = Math.sin(TAU * i / N); }
  const dz = p.height / L, rad = d => (d - 0.5) * Math.PI / 180;
  const lean = maxLean(p);
  const out = p.safe ? Math.tan(rad(Math.min(Math.min(Math.max(p.overhang, 10), 80), lean))) * dz : Infinity;
  const inn = p.safe ? Math.tan(rad(lean)) * dz : Infinity;
  const prev = new Float64Array(N);
  let trimmed = 0, filled = 0, o = 0;
  for (let j = 0; j <= L; j++) {
    const t = j / L, z = t * p.height;
    const tw = twistAt(p, t);
    const base = R * profileAt(p.profile, t);
    for (let i = 0; i < N; i++) {
      let r = rf(t, TAU * i / N - tw, base);
      if (j > 0) {
        if (r > prev[i] + out) { trimmed = Math.max(trimmed, r - prev[i] - out); r = prev[i] + out; }
        else if (r < prev[i] - inn) { filled = Math.max(filled, prev[i] - inn - r); r = prev[i] - inn; }
      }
      prev[i] = r;
      pos[o++] = r * cosT[i]; pos[o++] = r * sinT[i]; pos[o++] = z;
    }
  }
  return { pos, N, L, trimmed, filled };
}

/** Triangle indices of the side wall (outward facing), wrapping around. */
export function sideIndex(N, L) {
  const idx = new Uint32Array(L * N * 6);
  let o = 0;
  for (let j = 0; j < L; j++) for (let i = 0; i < N; i++) {
    const i1 = (i + 1) % N;
    const a = j * N + i, b = j * N + i1, c = (j + 1) * N + i1, d = (j + 1) * N + i;
    idx[o++] = a; idx[o++] = b; idx[o++] = c;
    idx[o++] = a; idx[o++] = c; idx[o++] = d;
  }
  return idx;
}

/** Watertight solid: side wall + bottom fan + top fan. */
export function buildSolid(p, fine = true) {
  const { N, L } = resolution(p, fine);
  const g = buildGrid(p, N, L);
  const G = (L + 1) * N;
  const pos = new Float32Array((G + 2) * 3);
  pos.set(g.pos);
  pos[G * 3 + 2] = 0;                       // bottom centre (0,0,0)
  pos[(G + 1) * 3 + 2] = p.height;          // top centre
  const side = sideIndex(N, L);
  const idx = new Uint32Array(side.length + N * 6);
  idx.set(side);
  let o = side.length;
  const top = L * N;
  for (let i = 0; i < N; i++) {
    const i1 = (i + 1) % N;
    idx[o++] = G; idx[o++] = i1; idx[o++] = i;                 // bottom, facing down
    idx[o++] = G + 1; idx[o++] = top + i; idx[o++] = top + i1; // top, facing up
  }
  return { pos, idx, N, L };
}

/** Binary STL from indexed triangles. */
export function toSTL(pos, idx, name = 'vase') {
  const T = idx.length / 3;
  const buf = new ArrayBuffer(84 + T * 50);
  const dv = new DataView(buf);
  const head = `vase-mode-generator ${name}`.slice(0, 79);
  for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i) & 127);
  dv.setUint32(80, T, true);
  let o = 84;
  for (let f = 0; f < T; f++) {
    const a = idx[f * 3] * 3, b = idx[f * 3 + 1] * 3, c = idx[f * 3 + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    dv.setFloat32(o, nx / l, true); dv.setFloat32(o + 4, ny / l, true); dv.setFloat32(o + 8, nz / l, true); o += 12;
    for (const v of [a, b, c]) { dv.setFloat32(o, pos[v], true); dv.setFloat32(o + 4, pos[v + 1], true); dv.setFloat32(o + 8, pos[v + 2], true); o += 12; }
    o += 2;
  }
  return buf;
}

/** Print facts about the side wall: size, overhangs, area, narrowest radius. */
export function analyze(p, grid, limitDeg = 45) {
  const { pos, N, L } = grid;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minR = Infinity;
  for (let k = 0; k < pos.length; k += 3) {
    const x = pos[k], y = pos[k + 1];
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
    const r = Math.hypot(x, y); if (r < minR) minR = r;
  }
  const lim = Math.sin(limitDeg * Math.PI / 180);
  let area = 0, overArea = 0, worst = 0, steep = 0;
  const idx = sideIndex(N, L);
  for (let f = 0; f < idx.length; f += 3) {
    const a = idx[f] * 3, b = idx[f + 1] * 3, c = idx[f + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz); if (!l) continue;
    const A = l / 2; area += A;
    const down = -nz / l;                      // sine of overhang angle from vertical
    if (Math.abs(nz / l) > steep) steep = Math.abs(nz / l);   // lean either way
    if (down > worst) worst = down;
    if (down > lim) overArea += A;
  }
  // bottom area (shoelace of first ring)
  let bot = 0;
  for (let i = 0; i < N; i++) { const a = i * 3, b = ((i + 1) % N) * 3; bot += pos[a] * pos[b + 1] - pos[b] * pos[a + 1]; }
  return {
    width: maxX - minX, depth: maxY - minY, height: p.height, minR,
    sideArea: area, bottomArea: Math.abs(bot) / 2,
    overhangMax: Math.asin(Math.min(worst, 1)) * 180 / Math.PI,
    overhangShare: area ? overArea / area : 0,
    leanMax: Math.asin(Math.min(steep, 1)) * 180 / Math.PI,
    layerShift: p.layerHeight * Math.tan(Math.min(Math.asin(Math.min(steep, 1)), 1.5607)),   // mm per printed layer
  };
}

/* ---------- random designs ---------- */
export function randomParams(keep, rnd = Math.random) {
  const pick = a => a[Math.floor(rnd() * a.length)];
  const between = (a, b, step = 0) => { const v = a + rnd() * (b - a); return step ? Math.round(v / step) * step : v; };
  const names = Object.keys(PRESETS);
  const base = PRESETS[pick(names)];
  const profile = base.map(v => +Math.min(1, Math.max(0.25, v + between(-0.1, 0.1))).toFixed(3));
  const p = { ...DEFAULTS, height: keep.height, diameter: keep.diameter, profile, safe: keep.safe ?? 1, overhang: keep.overhang ?? 45, lineWidth: keep.lineWidth ?? 0.6, layerHeight: keep.layerHeight ?? 0.2 };
  p.shape = pick(['circle', 'circle', 'polygon', 'polygon', 'star', 'flower', 'oval']);
  p.sides = between(3, 10, 1); p.points = between(4, 10, 1); p.starDepth = +between(0.12, 0.4).toFixed(2);
  p.petals = between(3, 10, 1); p.petalDepth = +between(0.1, 0.35).toFixed(2);
  p.aspect = +between(0.55, 0.9).toFixed(2); p.round = +between(0, 0.8).toFixed(2);
  const ridgeOn = rnd() < 0.75;
  p.ridges = ridgeOn ? between(6, 48, 1) : 0;
  p.ridgeDepth = ridgeOn ? +between(1, Math.min(6, keep.diameter / 25)).toFixed(1) : 0;
  p.ridgeStyle = pick(RIDGE_STYLES);
  p.ridgeTaper = rnd() < 0.3 ? +between(-0.8, 0.8).toFixed(2) : 0;
  p.ridgeTwist = rnd() < 0.25 ? between(-180, 180, 15) : 0;
  p.twist = rnd() < 0.8 ? between(-240, 240, 15) : 0;
  p.twistMode = pick(TWIST_MODES);
  const bandsOn = rnd() < 0.3;
  p.bandAmp = bandsOn ? +between(0.8, 4).toFixed(1) : 0;
  p.bands = between(2, 12, 1); p.bandSpiral = rnd() < 0.4 ? between(-6, 6, 1) : 0;
  p.wobble = rnd() < 0.25 ? +between(0.1, 0.6).toFixed(2) : 0;
  p.seed = Math.floor(rnd() * 9999) + 1;
  return p;
}
