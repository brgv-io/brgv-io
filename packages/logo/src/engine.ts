/* brgv logo engine. Pure functions, no page code:
   settings -> pose(settings) -> render(pose, frame) -> SVG text.
   Letter shapes are the owner's outline; the v has the deeper bottom cut the owner chose on 2026-12-01. */

export type Point = number[];
export interface Glyph { left: number; right: number; top: number; bottom: number; subs: Point[][] }

const R = 10;
export const LETTERS = ['b', 'r', 'g', 'v'];
// Points are [x, y, corner radius] in the three-layer coordinates.
export const GLYPHS: Glyph[] = [
  { left: 132, right: 355, top: 257, bottom: 619, subs: [
    [[132,257,R],[235,257,R],[235,335,0],[251,319,R],[291,319,R],[355,383,R],[355,555,R],[291,619,R],[132,619,R]],
    [[235,414,7],[252,414,7],[252,525,7],[235,525,0]]] },
  { left: 413, right: 567, top: 319, bottom: 619, subs: [
    [[413,319,R],[497,319,R],[514,336,0],[531,319,R],[567,319,R],[567,429,R],[516,462,0],[516,619,R],[413,619,R]]] },
  { left: 600, right: 823, top: 319, bottom: 731, subs: [
    [[664,319,R],[823,319,R],[823,663,R],[755,731,R],[675,731,R],[675,667,R],[720,622,R],[720,603,0],[704,619,R],[664,619,R],[600,555,R],[600,383,R]],
    [[703,414,7],[720,414,0],[720,525,7],[703,525,7]]] },
  { left: 879, right: 1103, top: 319, bottom: 619, subs: [
    [[879,319,R],[982,319,R],[982,515,0],[999,515,0],[999,319,R],[1103,319,R],[1103,527,R],[1011,619,R],[971,619,R],[879,527,R]]] }
];
const GAP_FLAT = [20, 12, 20];          // no echoes
const GAP_ECHO = [13.4, -11.6, 11.4];   // three layers, 44.6 units of echo
const ECHO_REF = 44.6;

// The owner's gradient, measured against the three-layer word.
const REF = { x: 132, w: 1015.6, y: 257, h: 518.6, cx: 0, cy: 0 };
REF.cx = REF.x + REF.w / 2; REF.cy = REF.y + REF.h / 2;
const AX = { x1: -97.8, y1: 25.3, x2: 934.2, y2: -241.5 };
const axLen = Math.hypot(AX.x2 - AX.x1, AX.y2 - AX.y1);
const axCos = (AX.x2 - AX.x1) / axLen, axSin = (AX.y1 - AX.y2) / axLen;
const ANGLE_OWNER = Math.atan2(axSin, axCos) * 180 / Math.PI;
const tCentre = ((REF.cx - AX.x1) * axCos - (REF.cy - AX.y1) * axSin) / axLen;
const MID_BASE = 0.5 - tCentre;
const FIT = axLen / (REF.w * axCos + REF.h * axSin);

export const PALETTE = { blue: '#3D70FF', red: '#FF3B1F', green: '#4DF590', violet: '#DEA2FD', white: '#FFFFFF' };
const BLACK = '#000000';
const CLOSE = 4 / 3; // in "repeat", a third of a length blends the last colour back to the first

type RGB = number[];
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rgb = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = (c: RGB) => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
const mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => lerp(v, b[i], t));
// Bright mixing: keeps lightness and strength (OKLCH), so colours never pass through grey or olive.
const toLin = (v: number) => (v /= 255) <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
const toS = (v: number) => 255 * (v <= .0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - .055);
function lch(c: RGB) {
  const [r, g, b] = c.map(toLin);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s;
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)];
}
function fromLch([L, C, H]: number[]): RGB {
  for (let i = 0; ; i++, C *= .94) { // pull strength back until the screen can show it
    const A = C * Math.cos(H), B = C * Math.sin(H);
    const l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
    const o = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
    if (i === 23 || o.every(v => v > -.002 && v < 1.002)) return o.map(v => toS(Math.max(0, Math.min(1, v))));
  }
}
function mixBright(a: RGB, b: RGB, t: number): RGB {
  if (t <= 0) return a; if (t >= 1) return b;
  const x = lch(a), y = lch(b); if (x[1] < .02) x[2] = y[2]; if (y[1] < .02) y[2] = x[2];
  let d = y[2] - x[2]; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
  return fromLch([lerp(x[0], y[0], t), lerp(x[1], y[1], t), x[2] + d * t]);
}
const mod = (a: number, n: number) => ((a % n) + n) % n;

/* ---------- easing ---------- */
export const EASE = {
  linear: (u: number) => u,
  smooth: (u: number) => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2,
  gentle: (u: number) => (1 - Math.cos(Math.PI * u)) / 2,
  snappy: (u: number) => u >= 1 ? 1 : 1 - Math.pow(2, -10 * u),
  overshoot: (u: number) => 1 + 2.7 * Math.pow(u - 1, 3) + 1.7 * Math.pow(u - 1, 2),
  spring: (u: number) => u <= 0 ? 0 : u >= 1 ? 1 : Math.pow(2, -9 * u) * Math.sin((u * 10 - .75) * 2 * Math.PI / 3) + 1,
  bounce: (u: number) => { const n = 7.5625, d = 2.75;
    if (u < 1 / d) return n * u * u; if (u < 2 / d) return n * (u -= 1.5 / d) * u + .75;
    if (u < 2.5 / d) return n * (u -= 2.25 / d) * u + .9375; return n * (u -= 2.625 / d) * u + .984375; },
  stepped: (u: number) => Math.min(1, Math.floor(u * 6 + 1e-9) / 5)
};
export type Ease = keyof typeof EASE;
const EASES = Object.keys(EASE) as Ease[];

/* ---------- settings ---------- */
export const ENUMS = {
  mode: ['white', 'gradient', 'letterGradient', 'letters', 'layers', 'layerBlend'],
  edges: ['pad', 'reflect', 'repeat'], growBy: ['layers', 'step'],
  echoMotion: ['none', 'breathe', 'grow', 'fold', 'orbit'], echoStyle: ['together', 'sequence'],
  staggerOrder: ['ltr', 'rtl', 'out', 'in'],
  colourMotion: ['none', 'right', 'left', 'sway', 'turn', 'stretch'],
  anchor: ['centre', 'left'],
  blend: ['plain', 'bright'], front: ['outline', 'whiteOutline', 'white'], ringMotion: ['none', 'in', 'out'],
  lineStyle: ['solid', 'dashes', 'dots'], lineOn: ['all', 'echoes'], lineMotion: ['none', 'draw', 'travel'],
  driftWay: ['round', 'cut'], focusMotion: ['none', 'travel'], hatchMotion: ['none', 'forward', 'back'],
  echoReact: ['none', 'word', 'letter', 'near', 'away', 'toward', 'vanish'], colourReact: ['none', 'follow', 'turn'],
  letters: ['together', 'wave'], drop: ['home', 'stay'], echoShow: ['always', 'held'],
  colourEase: EASES, echoEase: EASES
} as const;
export const RANGES = {
  angle: [-180, 180], position: [-100, 100], spread: [10, 400],
  layers: [1, 16], step: [0, 80], direction: [0, 360], thickness: [0.5, 20], fade: [0, 100], taper: [0, 100],
  growth: [-100, 100], track: [-40, 80],
  echoMin: [0, 100], hold: [0, 80], stagger: [0, 2], passes: [1, 6], amount: [-100, 100], colourStagger: [0, 2],
  duration: [0.5, 20], echoRest: [0, 100], strength: [0, 100], follow: [1, 100],
  seed: [0, 99999999], rings: [0, 8], ringGap: [6, 40], ringWidth: [.5, 10], shade: [0, 100],
  dash: [2, 80], dashGap: [4, 80], lit: [0, 100], litStart: [0, 100], drift: [0, 100],
  vpX: [-250, 250], vpY: [-250, 250], shrink: [1, 30], blur: [0, 100],
  hatchAngle: [-90, 90], hatchGap: [5, 40], hatchWidth: [.5, 12], twist: [-10, 10], bend: [-100, 100],
  glow: [0, 100], split: [0, 100], cornerCut: [0, 60], cornerRound: [0, 60], fxPasses: [1, 6],
  loose: [0, 100], wobble: [0, 100], stretch: [0, 100], motionBlur: [0, 100], lean: [0, 100]
} satisfies Record<string, [number, number]>;
const INTS = ['layers', 'passes', 'rings', 'fxPasses', 'seed'] as const, BOOLS = ['loop', 'seeThrough', 'solid', 'vanish', 'hatch', 'grab', 'blurFront'] as const;

export type EnumKey = keyof typeof ENUMS;
export type NumKey = keyof typeof RANGES;
export type BoolKey = typeof BOOLS[number];
/** Every setting of a look, as the logo lab saves it. */
export type Settings = { [K in EnumKey]: typeof ENUMS[K][number] } & { [K in NumKey]: number } & { [K in BoolKey]: boolean }
  & { colors: string[]; stops: number[] };

export const DEFAULTS: Settings = {
  // colour
  mode: 'white', colors: [PALETTE.blue, PALETTE.red, PALETTE.green, PALETTE.violet],
  stops: [0, 35.9, 69.2, 100], angle: 14.5, position: 0, spread: 100, edges: 'pad',
  // echoes
  layers: 1, step: 31.5, direction: 45, thickness: 5.6, fade: 0, taper: 0,
  growth: 0, growBy: 'layers', track: 0,
  // motion
  echoMotion: 'none', echoStyle: 'together', echoMin: 0, hold: 15, echoEase: 'smooth',
  stagger: 0.15, staggerOrder: 'ltr',
  colourMotion: 'none', passes: 1, amount: 50, colourEase: 'linear', colourStagger: 0,
  duration: 4, loop: true, anchor: 'centre',
  // reactions
  echoReact: 'none', echoRest: 0, colourReact: 'none', strength: 60, follow: 50,
  // effects: every one of these is off until chosen
  seed: 1, blend: 'plain', front: 'outline', seeThrough: false,
  rings: 0, ringGap: 13, ringWidth: 3, ringMotion: 'none',
  solid: false, shade: 30,
  lineStyle: 'solid', dash: 18, dashGap: 14, lit: 100, litStart: 0, lineOn: 'all', lineMotion: 'none',
  drift: 0, driftWay: 'round', vanish: false, vpX: 155, vpY: -183, shrink: 10,
  blur: 0, focusMotion: 'none', hatch: false, hatchAngle: 45, hatchGap: 11, hatchWidth: 3, hatchMotion: 'none',
  twist: 0, bend: 0, glow: 0, split: 0, cornerCut: 0, cornerRound: 0, fxPasses: 1,
  // grab and wiggle: nothing happens until grab is on
  grab: false, loose: 55, wobble: 45, stretch: 35, letters: 'together', motionBlur: 45, blurFront: false, drop: 'home', lean: 0, echoShow: 'always'
};
// Loaded files are cleaned: unknown keys dropped, bad values replaced by defaults.
export function clean(raw?: unknown): Settings {
  const s: Settings = JSON.parse(JSON.stringify(DEFAULTS));
  if (!raw || typeof raw !== 'object') return s;
  const r = raw as Record<string, unknown>, out = s as Record<string, unknown>;
  for (const k of Object.keys(RANGES) as NumKey[]) { const v = r[k]; if (typeof v === 'number' && isFinite(v)) s[k] = clamp(v, ...RANGES[k]); }
  INTS.forEach(k => { s[k] = Math.round(s[k]); });
  for (const k of Object.keys(ENUMS) as EnumKey[]) if ((ENUMS[k] as readonly unknown[]).includes(r[k])) out[k] = r[k];
  BOOLS.forEach(k => { if (typeof r[k] === 'boolean') s[k] = r[k]; });
  const colors = r.colors, stops = r.stops;
  if (Array.isArray(colors) && colors.length === 4)
    s.colors = colors.map((c, i) => /^#[0-9a-f]{6}$/i.test(c) ? c.toUpperCase() : DEFAULTS.colors[i]);
  if (Array.isArray(stops) && stops.length === 4 && stops.every(v => typeof v === 'number' && isFinite(v))) {
    let last = 0; s.stops = stops.map(v => (last = clamp(v, last, 100)));
  }
  return s;
}

/* ---------- pose: every number that can be blended ---------- */
// vanish blends too, as a weight from 0 to 1: switched at once, a look's many echoes would fly out straight for a moment.
const FX = ['rings', 'ringGap', 'ringWidth', 'shade', 'dash', 'dashGap', 'lit', 'litStart', 'drift', 'vanish', 'vpX', 'vpY', 'shrink', 'blur',
  'hatchAngle', 'hatchGap', 'hatchWidth', 'twist', 'bend', 'glow', 'split', 'cornerCut', 'cornerRound'] as const;  // blend smoothly
const OPT = ['blend', 'front', 'seeThrough', 'solid', 'lineStyle', 'lineOn', 'driftWay', 'hatch'] as const; // switch at once
type Effects = { [K in typeof FX[number]]: number } & { [K in typeof OPT[number]]: Settings[K] };
/** A look as numbers that can be blended from one look to another. */
export interface Pose {
  mode: Exclude<Settings['mode'], 'white'>; edges: Settings['edges']; style: Settings['echoStyle'];
  counts: number[]; steps: number[]; dir: number[]; nums: number[]; stops: number[]; cols: RGB[];
  fx: number[]; opt: Settings[typeof OPT[number]][];
}
const unpack = (p: Pose) => { const o: Record<string, unknown> = {}; FX.forEach((k, i) => { o[k] = p.fx[i]; }); OPT.forEach((k, i) => { o[k] = p.opt[i]; }); return o as Effects; };
export function pose(s: Settings): Pose {
  const weight = (k: number) => s.growth >= 0 ? 1 - s.growth / 100 * (1 - k / 3) : 1 + s.growth / 100 * (k / 3);
  // 31.5 is shown for the owner's step; the exact value is 22.3 across and 22.3 down.
  const d = Math.abs(s.step - 31.5) < 1e-9 ? 22.3 * Math.SQRT2 : s.step;
  const a = s.direction * Math.PI / 180, white = s.mode === 'white';
  return {
    mode: s.mode === 'white' ? 'gradient' : s.mode, edges: s.edges, style: s.echoStyle,
    counts: [0, 1, 2, 3].map(k => s.growBy === 'layers' ? Math.round(1 + (s.layers - 1) * weight(k)) : s.layers),
    steps: [0, 1, 2, 3].map(k => s.growBy === 'step' ? d * weight(k) : d),
    dir: [Math.cos(a), Math.sin(a)],
    nums: [s.thickness, s.fade, s.taper, s.track,
      Math.abs(s.angle - 14.5) < 1e-9 ? ANGLE_OWNER : s.angle, s.position, s.spread],
    stops: s.stops.map(v => v / 100),
    cols: s.colors.map(c => rgb(white ? PALETTE.white : c)),
    fx: FX.map(k => +s[k]), opt: OPT.map(k => s[k])
  };
}
export function blendPose(a: Pose, b: Pose, t: number): Pose {
  const L = (x: number[], y: number[]) => x.map((v, i) => lerp(v, y[i], t));
  return { mode: b.mode, edges: b.edges, style: b.style, counts: L(a.counts, b.counts), steps: L(a.steps, b.steps),
    dir: L(a.dir, b.dir), nums: L(a.nums, b.nums), stops: L(a.stops, b.stops), cols: a.cols.map((c, i) => L(c, b.cols[i])),
    fx: L(a.fx, b.fx), opt: b.opt };
}

/* ---------- frame: what motion does at time t ---------- */
/** Grab and wiggle, from wiggle.ts: where each letter's layers are and how fast they move. */
export interface Tail { base: number[]; layers: number[][][]; blur: number; blurFront: boolean; lean: number; last: number; lite?: boolean }
/** What motion does to a look at one moment. */
export interface Frame {
  E: number[]; rot: number[]; shift: number[]; cyc: number[]; turn: number[]; stretch: number[]; flowing: boolean; vec: number[] | null;
  ring: number; hatch: number; focus: number | null; vp: number[] | null; line: { start: number; len: number }[] | null; tail: Tail | null;
}
const RANK = { ltr: [0, 1, 2, 3], rtl: [3, 2, 1, 0], out: [1, 0, 0, 1], in: [0, 1, 1, 0] };
export const still = (): Frame => ({ E: [1, 1, 1, 1], rot: [0, 0, 0, 0], shift: [0, 0, 0, 0], cyc: [0, 0, 0, 0],
  turn: [0, 0, 0, 0], stretch: [1, 1, 1, 1], flowing: false, vec: null,
  ring: 0, hatch: 0, focus: null, vp: null, line: null, tail: null }); // tail: offsets and speeds from wiggle.ts
export const moves = (s: Settings) => ({ echo: s.echoMotion !== 'none', colour: s.colourMotion !== 'none' && s.mode !== 'white',
  ring: s.ringMotion !== 'none' && s.rings > 0, hatch: s.hatchMotion !== 'none' && s.hatch,
  line: s.lineMotion !== 'none', focus: s.focusMotion !== 'none' && s.blur > 0 && s.layers > 1 });
export const moving = (s: Settings) => Object.values(moves(s)).some(Boolean);
export function total(s: Settings) {
  const rank = RANK[s.staggerOrder];
  return s.duration + (s.echoMotion === 'none' && s.lineMotion !== 'draw' ? 0 : Math.max(...rank) * s.stagger);
}
const edgesFor = (p: Pose, f: Frame) => f.flowing && p.edges === 'pad' ? 'reflect' : p.edges;
export function frame(s: Settings, t: number): Frame {
  const f = still(), T = total(s), rank = RANK[s.staggerOrder], h = s.hold / 100, lo = s.echoMin / 100;
  const e = EASE[s.echoEase], c = EASE[s.colourEase];
  const m = moves(s), laps = t / T * s.fxPasses;
  if (m.ring) f.ring = (s.ringMotion === 'in' ? 1 : -1) * laps * 2;         // two ring gaps per pass
  if (m.hatch) f.hatch = (s.hatchMotion === 'forward' ? 1 : -1) * laps * 4; // four line gaps per pass
  if (m.focus) f.focus = 1 - mod(laps, 1);
  if (m.line) f.line = [0, 1, 2, 3].map(k => {
    if (s.lineMotion === 'travel') return { start: laps + rank[k] * s.stagger / T, len: 1 };
    const u = mod(clamp((t - rank[k] * s.stagger) / s.duration, 0, 1) * s.fxPasses, 1.0000001), q = (1 - h) / 2;
    // hold, let go from the start point, then draw on again
    if (u < h) return { start: 0, len: 1 };
    const v = u - h; return v < q ? { start: e(v / q), len: 1 - e(v / q) } : { start: 0, len: e(Math.min(1, (v - q) / q)) };
  });
  for (let k = 0; k < 4; k++) {
    if (s.echoMotion !== 'none') {
      const u = clamp((t - rank[k] * s.stagger) / s.duration, 0, 1);
      if (s.echoMotion === 'breathe') {       // starts and ends on the still design
        const m = (1 - h) / 2;
        f.E[k] = u < m ? lerp(1, lo, e(u / m)) : u < m + h / 2 ? lo : u < 2 * m + h / 2 ? lerp(lo, 1, e((u - m - h / 2) / m)) : 1;
      } else {
        const v = e(clamp(u / Math.max(.01, 1 - h), 0, 1));
        if (s.echoMotion === 'grow') f.E[k] = lerp(lo, 1, v);
        else if (s.echoMotion === 'fold') f.E[k] = lerp(1, lo, v);
        else f.rot[k] = 360 * v;
      }
    }
    if (s.colourMotion !== 'none') {
      const run = (t - rank[k] * s.colourStagger) / T * s.passes;
      const whole = Math.floor(run), u = run - whole;
      const period = s.edges === 'repeat' ? CLOSE : 2;
      const pp = u < .5 ? c(u * 2) : c(2 - u * 2), flow = whole + c(u), m = s.colourMotion, amt = s.amount / 100;
      if (m === 'right' || m === 'left') { const d = m === 'right' ? 1 : -1; f.shift[k] = d * flow * period; f.cyc[k] = d * flow; f.flowing = true; }
      else if (m === 'sway') { f.shift[k] = amt * pp; f.cyc[k] = amt * pp; }
      else if (m === 'turn') { f.turn[k] = 360 * flow; f.cyc[k] = flow; }
      else { f.stretch[k] = Math.max(.1, 1 + 2 * amt * pp); f.cyc[k] = amt * pp; }
    }
  }
  return f;
}

/* ---------- letter outlines ---------- */
// One corner of a part: [on] when sharp, [on, control, off] when rounded.
type Seg = Point[];
// A corner is cut or rounded only where the owner's drawing already has a soft corner; notches and counters stay sharp.
function cutCorners(pts: Point[], c: number) {
  const out: Point[] = [], n = pts.length;
  pts.forEach((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], ax = a[0] - p[0], ay = a[1] - p[1], bx = b[0] - p[0], by = b[1] - p[1];
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    if (p[2] >= R && Math.abs(ax * bx + ay * by) < 1 && la > 60 && lb > 60) {
      const t = Math.min(c, la * .42, lb * .42), r = Math.max(0, p[2] - c);
      out.push([p[0] + ax * t / la, p[1] + ay * t / la, r], [p[0] + bx * t / lb, p[1] + by * t / lb, r]);
    } else out.push(p);
  });
  return out;
}
function segments(pts: Point[]) { // [on, control, off] per corner; sharp corners have no control
  const n = pts.length, out: Seg[] = [];
  for (let i = 0; i < n; i++) {
    const [x, y, r] = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const la = Math.hypot(a[0] - x, a[1] - y), lb = Math.hypot(b[0] - x, b[1] - y), t = Math.min(r, la / 2, lb / 2);
    const p = [x + (a[0] - x) * t / la, y + (a[1] - y) * t / la];
    out.push(t ? [p, [x, y], [x + (b[0] - x) * t / lb, y + (b[1] - y) * t / lb]] : [p]);
  }
  return out;
}
// Shape of letter k's parts with extra roundness and cut. Counters never change.
function shape(k: number, round: number, cut: number) {
  return GLYPHS[k].subs.map((pts, j) => {
    if (j || (!round && !cut)) return segments(pts);
    let q = cut ? cutCorners(pts, cut) : pts;
    if (round) q = q.map(p => p[2] >= R ? [p[0], p[1], p[2] + round] : p);
    return segments(q);
  });
}
type Matrix = number[];
const at = (m: Matrix, p: Point) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
const mul = (m: Matrix, n: Matrix) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
function pathOf(segs: Seg[], m: Matrix, dp: number) {
  const q = (p: Point) => { const v = at(m, p); return v[0].toFixed(dp) + ' ' + v[1].toFixed(dp); };
  return segs.map((s, i) => (i ? 'L' : 'M') + q(s[0]) + (s[1] ? 'Q' + q(s[1]) + ' ' + q(s[2]) : '')).join('') + 'Z';
}
function flatten(segs: Seg[], n: number) {
  const out: Point[] = [];
  segs.forEach(([p, c, q]) => {
    out.push(p); if (!c) return;
    for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; out.push([u * u * p[0] + 2 * u * t * c[0] + t * t * q[0], u * u * p[1] + 2 * u * t * c[1] + t * t * q[1]]); }
  });
  return out;
}
const perimeter = (segs: Seg[]) => { const f = flatten(segs, 4); return f.reduce((a, p, i) => { const b = f[(i + 1) % f.length]; return a + Math.hypot(p[0] - b[0], p[1] - b[1]); }, 0); };

/* ---------- layout ---------- */
export interface Box { x0: number; x1: number; y0: number; y1: number }
interface Layer { i: number; u: number }
/** One letter laid out: its layers and where each one sits. */
export interface Letter extends Box {
  k: number; layers: Layer[]; mx: number; my: number; far: number; last: number; X: number; round: number; cut: number;
  slide: (u: number) => number[]; scale: (u: number) => number; off: (u: number) => number[];
  matrix: (u: number, i?: number) => Matrix; segs: (u: number) => Seg[][];
}
export interface Layout { letters: Letter[]; box: Box; reach: Box; bleed: number; x: Effects; flip: boolean }
// only: draw just this letter (0 to 3); the others keep their places but draw nothing.
export function layout(p: Pose, f: Frame, only?: number | null): Layout {
  const track = p.nums[3], L: Letter[] = [], x = unpack(p);
  for (let k = 0; k < 4; k++) {
    const E = Math.max(0, f.E[k]), last = Math.max(0, p.counts[k] - 1), n = Math.ceil(last - 1e-6), st = p.steps[k];
    let d = f.vec || p.dir; const r = f.rot[k] * Math.PI / 180;
    if (r) d = [d[0] * Math.cos(r) - d[1] * Math.sin(r), d[0] * Math.sin(r) + d[1] * Math.cos(r)];
    const off = (i: number) => p.style === 'sequence' ? (i >= last ? last * E : Math.min(i, last * E)) : Math.min(i, last) * E;
    // Where a layer at depth u sits. Bend turns the trail along an arc.
    const turn = x.bend / 100 * Math.PI / Math.max(1, last);
    const straight = (u: number) => {
      if (Math.abs(turn) < 1e-6) return [u * st * d[0], u * st * d[1]];
      const a = Math.sin(turn * u) / turn * st, b = (1 - Math.cos(turn * u)) / turn * st;
      return [a * d[0] - b * d[1], a * d[1] + b * d[0]];
    };
    const slide = (u: number) => { // toward the vanishing point, the layers do not slide
      if (x.vanish >= 1) return [0, 0];
      const s = straight(u); return x.vanish ? [s[0] * (1 - x.vanish), s[1] * (1 - x.vanish)] : s;
    };
    const layers = [{ i: 0, u: 0 }], size = Math.max(st, x.vanish ? 400 * x.shrink / 100 * x.vanish : 0, Math.abs(x.twist) * 4, x.drift * .1);
    let prev = 0;
    for (let i = 1; i <= n; i++) { const o = off(i); if (!f.tail && Math.abs(o - prev) * size < .02) continue; prev = o; layers.push({ i, u: o }); } // skip copies that sit exactly behind
    const far = last * E, [mx, my] = slide(far);
    L.push({ k, layers, mx, my, far, last, slide } as Letter);
  }
  let px = REF.x;
  L.forEach((l, k) => {
    if (k) {
      const a = L[k - 1], m = Math.max(0, a.mx, -l.mx);
      px = a.X + (GLYPHS[k - 1].right - GLYPHS[k - 1].left) + Math.max(0, a.mx)
        + lerp(GAP_FLAT[k - 1], GAP_ECHO[k - 1], Math.min(1, m / ECHO_REF)) + track + Math.max(0, -l.mx);
    }
    l.X = px;
  });
  // The vanishing point is placed against the front word: 100 is its right edge or bottom edge.
  const wx0 = L[0].X, wx1 = L[3].X + GLYPHS[3].right - GLYPHS[3].left;
  const vp = f.vp || [x.vpX, x.vpY], V = [(wx0 + wx1) / 2 + vp[0] / 100 * (wx1 - wx0) / 2, 494 + vp[1] / 100 * 237];
  const grown = !!(x.twist || x.bend), tail = f.tail;
  L.forEach((l, k) => {
    const g = GLYPHS[k], mid = [(g.left + g.right) / 2 + l.X - g.left, (g.top + g.bottom) / 2];
    l.round = x.cornerRound; l.cut = x.cornerCut;
    l.scale = u => (x.vanish ? lerp(1, Math.pow(1 - x.shrink / 100, u), x.vanish) : 1) * Math.max(.05, 1 - Math.abs(x.twist) * .00875 * u);
    const rest = (u: number) => { // from the letter's drawn position to where layer u sits
      let m = [1, 0, 0, 1, l.X - g.left, 0];
      if (!u) return m;
      if (x.twist) { const a = x.twist * u * Math.PI / 180, s = Math.max(.05, 1 - Math.abs(x.twist) * .00875 * u), c = Math.cos(a) * s, n = Math.sin(a) * s;
        m = mul([c, n, -n, c, mid[0] - c * mid[0] + n * mid[1], mid[1] - n * mid[0] - c * mid[1]], m); }
      const d = l.slide(u), slid = m.slice(); slid[4] += d[0]; slid[5] += d[1];
      if (!x.vanish) return slid;
      const s = Math.pow(1 - x.shrink / 100, u), v = mul([s, 0, 0, s, V[0] * (1 - s), V[1] * (1 - s)], m);
      return x.vanish >= 1 ? v : v.map((n, i) => lerp(slid[i], n, x.vanish)) as Matrix;
    };
    // Grab and wiggle: how far layer u is from its usual place, and how fast it moves.
    l.off = u => { const a = tail!.layers[k], q = clamp(u, 0, a.length - 1), i = Math.min(a.length - 2, Math.floor(q)); return i < 0 ? a[0] : a[i].map((v, j) => lerp(v, a[i + 1][j], q - i)); };
    l.matrix = !tail ? rest : (u, i) => { // i: the layer's own number, so echoes tucked in behind the front still swing out
      const m = rest(u).slice(), o = l.off(i === undefined ? u : i);
      if (tail.lean) { const a = tail.lean / 100 * 14 * clamp(o[2] / 2200, -1, 1) * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), q = at(m, [(g.left + g.right) / 2, g.bottom]);
        const r = mul([c, n, -n, c, q[0] - c * q[0] + n * q[1], q[1] - n * q[0] - c * q[1]], m); r[4] += o[0]; r[5] += o[1]; return r; }
      m[4] += o[0]; m[5] += o[1]; return m;
    };
    l.segs = u => { const amt = x.drift * .18 * u; return shape(k, l.round + (x.driftWay === 'round' ? amt : 0), l.cut + (x.driftWay === 'cut' ? amt : 0)); };
    if (only != null && k !== only) l.segs = () => [];
    l.x0 = l.X; l.x1 = l.X + g.right - g.left; l.y0 = g.top; l.y1 = g.bottom;
    const us = grown || x.vanish ? l.layers.map(v => v.u) : [l.far];
    us.forEach(u => { if (!u) return; const m = rest(u);
      [[g.left, g.top], [g.right, g.top], [g.left, g.bottom], [g.right, g.bottom]].forEach(c => { const q = at(m, c);
        l.x0 = Math.min(l.x0, q[0]); l.x1 = Math.max(l.x1, q[0]); l.y0 = Math.min(l.y0, q[1]); l.y1 = Math.max(l.y1, q[1]); }); });
  });
  const box = { x0: Math.min(...L.map(l => l.x0)), x1: Math.max(...L.map(l => l.x1)),
    y0: Math.min(...L.map(l => l.y0)), y1: Math.max(...L.map(l => l.y1)) };
  let reach = box; // where things really are while they swing; box stays at rest so the view holds still
  if (f.tail) {
    reach = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
    L.forEach(l => { const g = GLYPHS[l.k]; l.layers.forEach(({ u, i }) => { const m = l.matrix(u, i);
      [[g.left, g.top], [g.right, g.top], [g.left, g.bottom], [g.right, g.bottom]].forEach(c => { const q = at(m, c);
        reach = { x0: Math.min(reach.x0, q[0]), x1: Math.max(reach.x1, q[0]), y0: Math.min(reach.y0, q[1]), y1: Math.max(reach.y1, q[1]) }; }); }); });
  }
  const deep = Math.max(0, ...L.map(l => l.last));
  const bleed = Math.max(x.glow ? 24 + x.glow * .5 : 0, x.split * .12, x.blur / 100 * 6 * deep * 1.6);
  // Echoes to the right: the next letter covers them. Echoes to the left: the previous one does.
  return { letters: L, box, reach, bleed, x, flip: L[1].mx + L[2].mx < -1e-6 };
}

/* ---------- drawing ---------- */
function axis(p: Pose, f: Frame, k: number, box: Box | null) { // box given: fit one letter. Otherwise the whole word's reference box.
  const r = box ? { cx: (box.x0 + box.x1) / 2, cy: (box.y0 + box.y1) / 2, w: box.x1 - box.x0, h: box.y1 - box.y0 } : REF;
  const a = (p.nums[4] + f.turn[k]) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const len = FIT * (r.w * Math.abs(c) + r.h * Math.abs(s)) * p.nums[6] / 100 * f.stretch[k];
  const m = (MID_BASE + p.nums[5] / 100 + f.shift[k]) * len, e = edgesFor(p, f), reach = e === 'repeat' ? CLOSE : 1;
  const x1 = r.cx + c * (m - len / 2), y1 = r.cy - s * (m - len / 2);
  return { x1, y1, x2: x1 + c * len * reach, y2: y1 - s * len * reach, e, reach };
}
const mixer = (p: Pose) => p.opt[0] === 'bright' ? mixBright : mix;
function sample(p: Pose, t: number, edges: Pose['edges']) { // colour of the gradient at t
  if (edges === 'repeat') t = mod(t, CLOSE); else if (edges === 'reflect') { t = mod(t, 2); if (t > 1) t = 2 - t; }
  const st = p.stops, c = p.cols, M = mixer(p);
  if (t <= st[0]) return c[0];
  for (let i = 1; i < 4; i++) if (t <= st[i]) return M(c[i - 1], c[i], (t - st[i - 1]) / Math.max(1e-6, st[i] - st[i - 1]));
  return edges === 'repeat' ? M(c[3], c[0], (t - st[3]) / (CLOSE - st[3])) : c[3];
}
const cycle = (p: Pose, i: number) => { i = mod(i, 4); const a = Math.floor(i); return mixer(p)(p.cols[a], p.cols[(a + 1) % 4], i - a); };
const fmt = (v: number, dp: number) => String(+v.toFixed(dp));
function stopList(p: Pose, repeat: boolean) { // [offset, colour]; bright mixing adds in-between stops
  const ends = p.stops.map((v, i): [number, RGB] => [v, p.cols[i]]); if (repeat) ends.push([CLOSE, p.cols[0]]);
  if (p.opt[0] !== 'bright') return ends;
  const out = [ends[0]];
  for (let i = 1; i < ends.length; i++) for (let j = 1; j <= 8; j++) out.push([lerp(ends[i - 1][0], ends[i][0], j / 8), mixBright(ends[i - 1][1], ends[i][1], j / 8)]);
  return out;
}

/** id: prefix for ids in the drawing. dp: decimals. open: no fill when nothing overlaps. only: draw one letter (0 to 3). */
export interface RenderOptions { id?: string; dp?: number; open?: boolean; only?: number | null }
export interface Drawing { defs: string; body: string; box: Box; reach: Box; bleed: number; layout: Layout }
type Part = [Letter, number, number?];
export function render(p: Pose, f: Frame, opts?: RenderOptions): Drawing {
  const o = Object.assign({ id: 'g', dp: 1, open: false }, opts), lay = layout(p, f, o.only), x = lay.x, [sw, fade, taper] = p.nums;
  const flat = p.cols.every(c => c.every((v, i) => Math.abs(v - p.cols[0][i]) < .5));
  const grads: Record<string, string> = {}; let defs = '';
  const gradFor = (k: number) => {
    if (flat) return hex(p.cols[0]);
    const own = p.mode === 'letterGradient', a = axis(p, f, k, own ? lay.letters[k] : null);
    const kx = (lay.box.x1 - lay.box.x0) / 1015, tx = lay.box.x0 - REF.x * kx; // 1015: as in the outline files
    const same = own || (Math.abs(kx - 1) < 1e-4 && Math.abs(tx) < .01);
    const st = stopList(p, a.e === 'repeat').map(([v, c]) => `<stop offset="${fmt(v / a.reach, 4)}" stop-color="${hex(c)}"/>`).join('');
    const g = `gradientUnits="userSpaceOnUse" x1="${fmt(a.x1, o.dp)}" y1="${fmt(a.y1, o.dp)}" x2="${fmt(a.x2, o.dp)}" y2="${fmt(a.y2, o.dp)}"`
      + (same ? '' : ` gradientTransform="translate(${fmt(tx, 2)} 0) scale(${fmt(kx, 4)} 1)"`)
      + (a.e === 'pad' ? '' : ` spreadMethod="${a.e}"`) + '>' + st + '</linearGradient>';
    if (!grads[g]) { const n = Object.keys(grads).length; grads[g] = o.id + (n ? n + 1 : ''); defs += `<linearGradient id="${grads[g]}" ${g}`; }
    return `url(#${grads[g]})`;
  };
  const shared = [0, 1, 2, 3].map(k => p.mode === 'gradient' || p.mode === 'letterGradient' ? gradFor(k) : null);
  const e = edgesFor(p, f);
  const colour = (k: number, i: number) => shared[k] || hex(   // i may be fractional (solid sides)
    p.mode === 'letters' ? cycle(p, k - f.cyc[k] * 4)
    : p.mode === 'layers' ? cycle(p, Math.floor(i + 1e-6) - f.cyc[k] * 4)
    : sample(p, (p.counts[k] > 1 ? i / (p.counts[k] - 1) : 0) - f.shift[k] - p.nums[5] / 100, e));

  /* line style: dashes, dots, and the lit part of the line */
  const styled = x.lineStyle !== 'solid' || x.lit < 99.95 || !!f.line;
  const partial = x.lit < 99.95 || (f.line && f.line.some(v => v.len < .9995));
  const dashes = (segs: Seg[], scale: number, k: number, i: number) => {
    if (!styled || (!i && x.lineOn === 'echoes')) return '';
    const len = perimeter(segs) * scale, m = f.line ? f.line[k] : { start: 0, len: 1 };
    const on = clamp(x.lit / 100 * m.len, 0, 1), start = x.litStart / 100 + m.start + (f.line && i ? i * .06 : 0);
    const cap = x.lineStyle === 'dots' ? ' stroke-linecap="round"' : '';
    if (on <= .0005) return ' stroke-dasharray="0 1000" stroke-dashoffset="-1" visibility="hidden"';
    let list: number[];
    if (x.lineStyle === 'solid') { if (on > .9995) return ''; list = [on * 1000, (1 - on) * 1000]; }
    else {
      const a = x.lineStyle === 'dots' ? 0 : x.dash, b = x.lineStyle === 'dots' ? x.dashGap : x.dashGap, n = Math.max(2, Math.round(len / (a + b))), unit = 1000 / n;
      const solid = unit * a / (a + b), gap = unit - solid, lim = on * 1000;
      if (on > .9995) list = [solid, gap];
      else { list = []; let q = 0; while (q < lim - 1e-6) { const d = Math.min(solid, lim - q); list.push(d, gap); q += unit; } list[list.length - 1] += Math.max(0, 1000 - list.reduce((s, v) => s + v, 0)); }
    }
    return ` pathLength="1000" stroke-dasharray="${list.map(v => fmt(v, 2)).join(' ')}" stroke-dashoffset="${fmt(-mod(start, 1) * 1000, 2)}"${cap}`;
  };

  /* echoes */
  const focusGap = (l: Letter, u: number) => { if (f.focus === null) return u; const n = l.last + 1, d = Math.abs(u - f.focus * n) % n; return Math.min(d, n - d); };
  const blurs: Record<string, string> = {};
  const blurId = (sd: number) => {
    const key = fmt(sd, 1); if (!blurs[key]) {
      blurs[key] = o.id + 'f' + Object.keys(blurs).length; const m = 60 + lay.bleed, b = lay.reach;
      defs += `<filter id="${blurs[key]}" filterUnits="userSpaceOnUse" x="${fmt(b.x0 - m, 0)}" y="${fmt(b.y0 - m, 0)}" width="${fmt(b.x1 - b.x0 + 2 * m, 0)}" height="${fmt(b.y1 - b.y0 + 2 * m, 0)}"><feGaussianBlur stdDeviation="${key}"/></filter>`;
    } return blurs[key];
  };
  /* motion blur: along the direction of travel only. sf adds the out of focus blur, so one filter does both. */
  let rush = 0;
  const speedBlur = (v: number[], u: number | null) => { const sd = f.tail!.blur / 100 * .018 * Math.hypot(v[0], v[1]) * (u === null ? .6 : .4 + .6 * Math.min(1, u / f.tail!.last)); return Math.min(48, sd); };
  const smear = (body: string, v: number[], sd: number, sf: number, parts: Part[]) => { // parts: [letter, depth] pairs inside body
    const a = Math.atan2(v[1], v[0]), c = Math.cos(a), s = Math.sin(a), sx = Math.hypot(sd, sf), id = o.id + 'w' + rush++; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    parts.forEach(([l, u, i]) => { const g = GLYPHS[l.k], m = l.matrix(u, i); [[g.left, g.top], [g.right, g.top], [g.left, g.bottom], [g.right, g.bottom]].forEach(p => {
      const q = at(m, p), X = q[0] * c + q[1] * s, Y = q[1] * c - q[0] * s; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }); });
    const px = 3 * sx + sw + 4 + x.split * .12, py = 3 * sf + sw + 4 + (x.glow && parts[0][1] === 0 ? 70 : 0), d = fmt(a * 180 / Math.PI, 2);
    defs += `<filter id="${id}" filterUnits="userSpaceOnUse" x="${fmt(x0 - px, 0)}" y="${fmt(y0 - py, 0)}" width="${fmt(x1 - x0 + 2 * px, 0)}" height="${fmt(y1 - y0 + 2 * py, 0)}"><feGaussianBlur stdDeviation="${fmt(sx, 2)} ${fmt(sf, 2)}"/></filter>`;
    return `<g transform="rotate(${d})"><g filter="url(#${id})"><g transform="rotate(-${d})">${body}</g></g></g>`.replace('rotate(--', 'rotate(');
  };
  const echo = (l: Letter, { i, u }: Layer) => {
    const n = p.counts[l.k], w = Math.max(.2, sw * (1 - taper / 100 * i / n) * l.scale(u)), segs = l.segs(u), m = l.matrix(u, i);
    const op = (1 - fade / 100 * i / n);
    const list = x.seeThrough ? segs : segs.slice(0, 1);
    return list.map(s => `<path d="${pathOf(s, m, o.dp)}" fill="${x.seeThrough ? 'none' : BLACK}" stroke="${colour(l.k, i)}" stroke-width="${fmt(w, 2)}"`
      + (op < .999 ? ` stroke-opacity="${fmt(Math.max(0, op), 3)}"` : '') + dashes(s, l.scale(u), l.k, i) + '/>').join('');
  };
  const side = (l: Letter) => { // echo steps joined into one block
    if (l.far < .01) return '';
    const bent = x.bend || x.twist || x.vanish || x.drift || f.tail, many = x.shade > 0 || !shared[l.k] && p.mode !== 'letters' || bent;
    const M = many ? Math.max(8, Math.min(24, Math.round(l.far * 4))) : 1; let out = '';
    const pts = (u: number) => { const m = l.matrix(u); return l.segs(u).map(g => flatten(g, 3).map(q => at(m, q))); }; // outer edge, then the counter
    const str = (q: Point[]) => 'M' + q.map(v => v[0].toFixed(1) + ' ' + v[1].toFixed(1)).join('L') + 'Z';
    const area = (q: Point[]) => q.reduce((a, v, i) => { const b = q[(i + 1) % q.length]; return a + v[0] * b[1] - b[0] * v[1]; }, 0);
    const pos = (q: Point[]) => area(q) < 0 ? q.slice().reverse() : q;
    for (let j = M; j > 0; j--) {
      const u1 = l.far * j / M, u0 = l.far * (j - 1) / M, A = pts(u0), B = pts(u1);
      let d = B.map((q, g) => str(g ? pos(q).slice().reverse() : pos(q))).join(''); // the counter stays a hole until its own sides fill it
      A.forEach((a, g) => { const b = B[g]; if (a.length === b.length) a.forEach((v, i) => { const n = (i + 1) % a.length, q = [v, a[n], b[n], b[i]]; if (Math.abs(area(q)) > .01) d += str(pos(q)); }); });
      const c = colour(l.k, u1);
      out += `<path d="${d}" fill="${c}" stroke="${c}" stroke-width="1"/>`;
      const dark = x.shade / 100 * (M > 1 ? (j - .5) / M : 0) * .9;
      if (dark > .004) out += `<path d="${d}" fill="${BLACK}" fill-opacity="${fmt(dark, 3)}" stroke="${BLACK}" stroke-opacity="${fmt(dark, 3)}" stroke-width="1"/>`;
    }
    return out;
  };

  /* front letters */
  const plain = x.front === 'outline' && x.rings < .01 && !x.hatch && !x.solid && !x.glow && !x.split && !styled;
  const single = o.open && plain && !f.tail && lay.letters.every(l => l.layers.length === 1) && p.nums[3] > -8;
  const WHITE = PALETTE.white;
  const face = (l: Letter) => {
    const k = l.k, segs = l.segs(0), m = l.matrix(0), paint = colour(k, 0), line = x.front === 'outline' ? paint : WHITE;
    if (single) return `<path id="${LETTERS[k]}" d="${segs.map(s => pathOf(s, m, o.dp)).join('')}" fill="none" stroke="${line}" stroke-width="${fmt(sw, 2)}"/>`;
    const base = x.front === 'white' ? WHITE : x.seeThrough && !x.solid ? 'none' : BLACK;
    const ds = segs.map(s => pathOf(s, m, o.dp)), W = `stroke-width="${fmt(sw, 2)}"`;
    const inside = x.rings > .01 || x.hatch, hollow = x.solid;
    if (!inside && !hollow && !x.glow && !x.split && !styled) // today's drawing
      return ds.map((d, j) => `<path d="${d}" fill="${j && base === WHITE ? BLACK : base}" stroke="${line}" ${W}/>`).join('');
    let out = '', all = ds.join('');
    if (base !== 'none') out += hollow ? `<path d="${all}" fill="${base}" fill-rule="evenodd"/>` : ds.map((d, j) => `<path d="${d}" fill="${j ? BLACK : base}"/>`).join('');
    if (inside) {
      const id = o.id + 'c' + k; defs += `<clipPath id="${id}"><path d="${all}" clip-rule="evenodd"/></clipPath>`;
      let g = ''; const ground = base === WHITE ? WHITE : BLACK;
      if (x.rings > .01) {
        const N = x.rings, u = mod(f.ring, 1), list: number[][] = [];
        for (let j = 0; j <= Math.ceil(N); j++) { const q = u + j, w = x.ringWidth * clamp(N + 1 - q, 0, 1); if (q > .02 && w > .05) list.push([q * x.ringGap, w]); }
        list.reverse().forEach(([d, w]) => { // paint a wide band of colour, then cover all but its inner edge
          g += `<path d="${all}" fill="none" stroke="${paint}" stroke-width="${fmt(2 * d + w, 2)}"/><path d="${all}" fill="none" stroke="${ground}" stroke-width="${fmt(Math.max(0, 2 * d - w), 2)}"/>`;
        });
      }
      if (x.hatch) {
        const a = -x.hatchAngle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c, B = GLYPHS[k];
        const cor = [[l.X, B.top], [l.X + B.right - B.left, B.top], [l.X, B.bottom], [l.X + B.right - B.left, B.bottom]];
        const ns = cor.map(q => q[0] * nx + q[1] * ny), ts = cor.map(q => q[0] * c + q[1] * s);
        const n0 = Math.min(...ns), n1 = Math.max(...ns), t0 = Math.min(...ts) - 10, t1 = Math.max(...ts) + 10, G = x.hatchGap, ph = mod(f.hatch, 1) * G;
        const put = (X: number, Y: number) => { if (f.tail) [X, Y] = at(m, [X - l.X + B.left, Y]); return fmt(X, 1) + ' ' + fmt(Y, 1); }; // the lines ride along with their letter
        let d = ''; for (let q = Math.floor((n0 - ph) / G) * G + ph; q <= n1 + G; q += G) d += `M${put(nx * q + c * t0, ny * q + s * t0)}L${put(nx * q + c * t1, ny * q + s * t1)}`;
        g += `<path d="${d}" fill="none" stroke="${paint}" stroke-width="${fmt(x.hatchWidth, 2)}"/>`;
      }
      out += `<g clip-path="url(#${id})">${g}</g>`;
    }
    return out;
  };
  const faceLine = (l: Letter) => { // the crisp outline, always last
    if (single) return '';
    const inside = x.rings > .01 || x.hatch;
    if (!inside && !x.solid && !x.glow && !x.split && !styled) return '';
    const segs = l.segs(0), m = l.matrix(0), line = x.front === 'outline' ? colour(l.k, 0) : WHITE;
    return segs.map(s => {
      const d = pathOf(s, m, o.dp), da = dashes(s, 1, l.k, 0);
      return (partial && x.lineOn === 'all' ? `<path d="${d}" fill="none" stroke="#757575" stroke-width="1.5"/>` : '')
        + `<path d="${d}" fill="none" stroke="${line}" stroke-width="${fmt(sw, 2)}"${da}/>`;
    }).join('');
  };
  /* light */
  const light = () => {
    let out = '';
    if (x.split > .05) {
      const c = flat ? (['blue', 'red', 'green', 'violet'] as const).map(n => PALETTE[n]) : p.cols.map(hex), a = x.split / 100;
      const all = lay.letters.map(l => l.segs(0).map(s => pathOf(s, l.matrix(0), o.dp)).join('')).join('');
      out += '<g style="isolation:isolate">' + c.map((v, i) => `<path d="${all}" fill="none" stroke="${v}" stroke-width="${fmt(sw * 1.5, 2)}" style="mix-blend-mode:screen" transform="translate(${fmt([-9, 9, -3, 3][i] * a * 1.3, 2)} ${fmt([-5, -5, 8, 8][i] * a * 1.3, 2)})"/>`).join('') + '</g>';
    }
    if (x.glow > .05) {
      const g = lay.letters.map(l => `<path d="${l.segs(0).map(s => pathOf(s, l.matrix(0), o.dp)).join('')}" fill="none" stroke="${colour(l.k, 0)}" stroke-width="${fmt(sw + x.glow * .1, 2)}"/>`).join('');
      out += `<g filter="url(#${blurId(6 + x.glow * .14)})" opacity="${fmt(.25 + .65 * x.glow / 100, 3)}">${g}</g>`;
    }
    return out;
  };

  const order = lay.flip ? lay.letters.slice().reverse() : lay.letters;
  const wordwise = x.vanish || x.twist || x.bend || x.blur || f.tail;   // all echoes first, so none can cover a front letter
  const lit = x.glow > .05 || x.split > .05;
  let body = '';
  if (!wordwise && !lit) {
    body = order.map(l => {
      const inner = single ? face(l) : (x.solid ? side(l) : l.layers.slice(1).reverse().map(v => echo(l, v)).join('')) + face(l) + faceLine(l);
      return single ? inner : `<g id="${LETTERS[l.k]}">${inner}</g>`;
    }).join('');
  } else {
    let back = '';
    if (!wordwise) { // light only: keep the usual letter order for the echoes
      back = order.map(l => (x.solid ? side(l) : l.layers.slice(1).reverse().map(v => echo(l, v)).join('')) + (lay.letters[1].layers.length > 1 ? face(l) : '')).join('');
    } else if (x.solid) back = order.map(l => {
      const b = side(l); if (!b || !f.tail || !f.tail.blur) return b;
      const u = l.far * .6, v = l.off(u).slice(2), sd = speedBlur(v, u); return sd > .5 ? smear(b, v, sd, 0, [[l, 0], [l, l.far / 2], [l, l.far]]) : b;
    }).join('');
    else {
      const top = Math.max(...lay.letters.map(l => l.layers[l.layers.length - 1].i));
      for (let i = top; i > 0; i--) {
        let gap = 0; const parts: Part[] = [], each: string[] = [];
        order.forEach(l => { const v = l.layers.find(q => q.i === i); if (v) { parts.push([l, v.u, i]); each.push(echo(l, v)); gap = Math.max(gap, focusGap(l, v.u)); } });
        if (!parts.length) continue;
        let s = each.join('');
        const sd = x.blur / 100 * 4.4 * gap;
        if (f.tail && f.tail.blur) {
          const vs = parts.map(([l]) => l.off(i).slice(2)), as = vs.map(v => speedBlur(v, i)), top = Math.max(...as);
          if (top > .5) {
            const mean = [0, 1].map(j => vs.reduce((a, v) => a + v[j], 0) / vs.length), alike = f.tail.lite || vs.every(v => Math.hypot(v[0] - mean[0], v[1] - mean[1]) < 60 + .08 * Math.hypot(mean[0], mean[1]));
            s = alike ? smear(s, mean, speedBlur(mean, i), sd, parts) : each.map((b, j) => as[j] > .5 || sd > .15 ? smear(b, vs[j], as[j], sd, [parts[j]]) : b).join('');
            back += x.blur ? `<g opacity="${fmt(Math.max(.15, 1 - .1 * gap * x.blur / 50), 3)}">${s}</g>` : s; continue;
          }
        }
        back += x.blur ? `<g opacity="${fmt(Math.max(.15, 1 - .1 * gap * x.blur / 50), 3)}"${sd > .15 ? ` filter="url(#${blurId(sd)})"` : ''}>${s}</g>` : s;
      }
    }
    const faces = order.map(l => face(l)).join(''), lines = order.map(l => `<g id="${LETTERS[l.k]}">${faceLine(l)}</g>`).join('');
    const L = light();
    let top = x.front === 'white' ? L + faces + lines : faces + L + lines;
    if (f.tail && f.tail.blur && f.tail.blurFront) { // only when asked: the front letters otherwise stay crisp
      const vs = lay.letters.map(l => l.off(0).slice(2)), v = [0, 1].map(j => vs.reduce((a, q) => a + q[j], 0) / 4), sd = speedBlur(v, null);
      if (sd > .4) top = smear(top, v, sd, 0, lay.letters.map((l): Part => [l, 0]));
    }
    body = `<g id="echoes">${back}</g>` + top;
  }
  let reach = lay.reach;
  if (f.tail) { const [bx, by] = f.tail.base, m = f.tail.blur ? 60 : 0; body = `<g transform="translate(${fmt(bx, 2)} ${fmt(by, 2)})">${body}</g>`; reach = { x0: reach.x0 + bx - m, x1: reach.x1 + bx + m, y0: reach.y0 + by - m, y1: reach.y1 + by + m }; }
  return { defs: defs ? `<defs>${defs}</defs>` : '', body, box: lay.box, reach, bleed: lay.bleed, layout: lay };
}
/** background: a black ground. pad: room around the logo. */
export interface SVGOptions extends RenderOptions { background?: boolean; pad?: number }
export function toSVG(p: Pose, f: Frame, opts?: SVGOptions) {
  const o = Object.assign({ background: false, pad: 14, open: true }, opts), r = render(p, f, o);
  const pad = Math.max(o.pad, p.nums[0] + 2, r.bleed), n = (v: number) => fmt(v, 1);
  const x = r.reach.x0 - pad, y = r.reach.y0 - pad, w = r.reach.x1 - r.reach.x0 + 2 * pad, h = r.reach.y1 - r.reach.y0 + 2 * pad;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x)} ${n(y)} ${n(w)} ${n(h)}" width="${n(w)}" height="${n(h)}" role="img" aria-label="brgv">`
    + r.defs + (o.background ? `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${BLACK}"/>` : '') + r.body + '</svg>';
}
// A view that fits the still and every moment of the motion, so the logo does not jump in size.
export function view(s: Settings) {
  const p = pose(s), full = layout(p, still()); let w = full.box.x1 - full.box.x0, h = full.box.y1 - full.box.y0;
  if (s.echoMotion !== 'none') for (let i = 0; i <= 24; i++) { const b = layout(p, frame(s, total(s) * i / 24)).box; w = Math.max(w, b.x1 - b.x0); h = Math.max(h, b.y1 - b.y0); }
  const pad = p.nums[0] / 2 + 4 + full.bleed;
  return { w, h, pad, box: full.box, layout: full };
}

export const PRESETS: Record<string, Partial<Settings>> = {
  white: { mode: 'white', layers: 1 },
  flat: { mode: 'gradient', layers: 1 },
  owner: { mode: 'gradient', layers: 3 }
};
/* ---------- Surprise me: one seed in, one look and one motion out ---------- */
function random(seed: number) { // mulberry32
  let a = (seed >>> 0) + 0x9E3779B9 | 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
/* Lines inside are never paired with thin echo lines: together they hide the letters.
   At most two effect families, one motion, front letters never reshaped and never covered, palette colours only. */
export function surprise(seed: number): Settings {
  const rnd = random(seed); for (let i = 0; i < 4; i++) rnd();
  const pick = <T>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)], num = (a: number, b: number, st = 1) => +(Math.round((a + rnd() * (b - a)) / st) * st).toFixed(2), chance = (v: number) => rnd() < v;
  const s: Settings = JSON.parse(JSON.stringify(DEFAULTS)); s.seed = seed;
  const TRAIL = ['solid', 'lines', 'verses', 'vanish', 'focus', 'twist', 'bend', 'seeThrough'], INSIDE = ['ripples', 'hatch'], TOP = ['white'], LIGHT = ['glow', 'split'];
  const FAM: Record<string, () => void> = {
    solid: () => Object.assign(s, { solid: true, layers: num(3, 5), step: num(18, 27, .5), shade: num(10, 60, 5), front: 'whiteOutline' }),
    lines: () => Object.assign(s, { layers: num(4, 6), step: num(20, 28, .5), lineOn: 'echoes' }, chance(.5) ? { lineStyle: pick(['dashes', 'dots'] as const), dash: num(14, 30), dashGap: num(12, 18), thickness: 6.5 } : { lit: num(35, 60), litStart: num(0, 90) }),
    verses: () => Object.assign(s, { layers: num(5, 7), step: num(18, 25, .5), drift: num(45, 85), driftWay: pick(['round', 'round', 'cut'] as const) }),
    vanish: () => Object.assign(s, { layers: num(7, 10), vanish: true, shrink: num(7, 11), vpX: pick([-1, 1]) * num(60, 135, 5), vpY: pick([-1, 1]) * num(90, 170, 5) }),
    focus: () => Object.assign(s, { layers: num(5, 6), step: num(24, 32, .5), blur: num(45, 75) }),
    twist: () => Object.assign(s, { layers: num(6, 9), step: num(0, 5), twist: pick([-1, 1]) * num(2.5, 4.5, .5), seeThrough: true, fade: 50, taper: 45 }),
    bend: () => Object.assign(s, { layers: num(7, 10), step: num(20, 28), bend: pick([-1, 1]) * num(45, 90, 5), direction: pick([0, 45, 45, 20]) }),
    seeThrough: () => Object.assign(s, { layers: num(4, 6), step: num(14, 20), seeThrough: true }),
    ripples: () => Object.assign(s, { rings: num(3, 5), ringGap: num(11, 15), ringWidth: num(2, 3.2, .1) }),
    hatch: () => Object.assign(s, { hatch: true, hatchAngle: pick([45, -45, 30, 60, 0, 90]), hatchGap: num(9, 14), hatchWidth: num(2.2, 3.6, .1) }),
    white: () => Object.assign(s, { front: 'white' }),
    glow: () => Object.assign(s, { glow: num(30, 60) }),
    split: () => Object.assign(s, { split: num(45, 80) })
  };
  const first = pick([...TRAIL, ...TRAIL, ...INSIDE, ...INSIDE, ...INSIDE, ...TOP, ...TOP, ...LIGHT, ...LIGHT]);
  const others = ({ solid: ['hatch', 'ripples'], lines: ['glow', 'white'], verses: ['white', 'glow'], vanish: ['white', 'glow'],
    focus: ['white', 'hatch'], twist: ['glow'], bend: ['white'], seeThrough: ['glow'], ripples: ['solid', 'verses', 'glow', 'focus'], hatch: ['solid', 'focus', 'glow'],
    white: ['verses', 'vanish', 'focus', 'bend', 'lines'], glow: ['ripples', 'hatch'], split: ['hatch'] } as Record<string, string[]>)[first];
  const fams = [first]; if (chance(.55)) fams.push(pick(others));
  if (!fams.some(v => TRAIL.includes(v))) { // a plain base of echoes when nothing else sets one
    if (first === 'white' || (LIGHT.includes(first) && chance(.6))) Object.assign(s, { layers: num(3, 5), step: num(20, 30, .5) });
    else s.layers = 1;
  }
  s.thickness = num(3.6, 5.6, .1); s.direction = pick([45, 45, 45, 135, 225, 315]);
  fams.slice().sort().forEach(v => FAM[v]());
  if (fams.includes('solid') && fams.length > 1 && fams.some(v => INSIDE.includes(v))) s.front = 'outline';
  // colour
  const c = DEFAULTS.colors.slice(); for (let i = 3; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
  s.colors = chance(.5) ? DEFAULTS.colors.slice() : c;
  const deep = s.layers > 2;
  s.mode = pick(deep ? ['gradient', 'gradient', 'letters', 'layers', 'layerBlend', 'letterGradient'] as const : ['gradient', 'gradient', 'letters', 'letterGradient'] as const);
  if (s.mode === 'layers' && s.layers > 6) s.mode = 'layerBlend';
  s.blend = chance(.7) ? 'bright' : 'plain'; s.angle = pick([14.5, 14.5, 0, -20, 35, 60, 90]); s.spread = num(80, 130, 5);
  // one motion
  const own: string[] = [];
  if (fams.includes('ripples')) own.push('ring', 'ring'); if (fams.includes('hatch')) own.push('hatch', 'hatch');
  if (fams.includes('focus')) own.push('focus', 'focus'); if (fams.includes('lines')) own.push('line', 'line', 'line');
  const echoes = s.layers > 1;
  const orbit = echoes && !s.vanish && !s.twist && !s.bend && !s.blur;
  const motion = pick([...own, ...(echoes ? ['breathe', 'breathe', 'breathe'] : []), ...(orbit ? ['orbit'] : []), 'flow', 'flow']);
  s.duration = num(4, 6.4, .2); s.loop = true; s.stagger = 0;
  if (motion === 'breathe') Object.assign(s, { echoMotion: 'breathe', echoStyle: pick(['together', 'sequence'] as const), echoEase: pick(['smooth', 'gentle', 'overshoot', 'bounce'] as const), hold: num(15, 35, 5), echoMin: pick([0, 0, 15]), stagger: num(0, .3, .05), staggerOrder: pick(['ltr', 'ltr', 'rtl', 'out', 'in'] as const) });
  else if (motion === 'orbit') Object.assign(s, { echoMotion: 'orbit', echoEase: pick(['linear', 'smooth'] as const), hold: 0 });
  else if (motion === 'flow') Object.assign(s, { colourMotion: pick(['right', 'left'] as const), colourEase: 'linear' });
  else if (motion === 'ring') Object.assign(s, { ringMotion: pick(['in', 'out'] as const), fxPasses: pick([1, 2]) });
  else if (motion === 'hatch') Object.assign(s, { hatchMotion: pick(['forward', 'back'] as const), fxPasses: pick([1, 2]) });
  else if (motion === 'focus') Object.assign(s, { focusMotion: 'travel' });
  else Object.assign(s, { lineMotion: s.lit < 100 ? pick(['travel', 'travel', 'draw'] as const) : 'travel', hold: 20, echoEase: 'smooth', stagger: .1 });
  return clean(s);
}
// Plain-language list of what a look uses, for reports and the status line.
export function effects(s: Settings) {
  const o: string[] = [], m = moves(s), add = (c: unknown, t: string) => { if (c) o.push(t); };
  add(s.rings > 0, 'ripples inside'); add(s.hatch, 'lines inside'); add(s.solid, 'solid sides'); add(s.drift > 0, 'verses, not copies'); add(s.vanish, 'vanishing point');
  add(s.blur > 0, 'out of focus'); add(s.twist !== 0, 'twist'); add(s.bend !== 0, 'bend'); add(s.seeThrough && !s.twist, 'see-through echoes');
  add(s.lineStyle !== 'solid', s.lineStyle); add(s.lit < 100, 'lit section of the line'); add(s.front === 'white', 'solid white front'); add(s.glow > 0, 'glow'); add(s.split > 0, 'colour split');
  add(s.cornerCut > 0 || s.cornerRound > 0, 'changed letter shape'); add(!o.length && s.layers > 1, 'plain echoes');
  const mo: string[] = []; const ad = (c: unknown, t: string) => { if (c) mo.push(t); };
  ad(m.echo, ({ breathe: 'echoes retract and grow', grow: 'echoes grow', fold: 'echoes retract', orbit: 'echoes turn in a circle' } as Record<string, string>)[s.echoMotion]); ad(m.colour, 'colour travels');
  ad(m.ring, 'rings pulse'); ad(m.hatch, 'lines slide'); ad(m.focus, 'focus travels'); ad(m.line, s.lineMotion === 'draw' ? 'line draws itself' : 'line travels round');
  return { look: o, motion: mo };
}
