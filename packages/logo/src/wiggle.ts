/* Grab and wiggle: the springs. No page code, so the lab and video.js move exactly alike.
   Positions are offsets from where the look normally sits, in the logo's own units.
   Each echo follows the front letter's path a little later than the layer before it (that is the wave),
   on its own spring (that is the wobble). engine.ts only draws the result: frame.tail. */
import type { Settings, Tail } from './engine.ts';

const N = 16, STEP = 1 / 240, MAXV = 4200;   // deepest layer, longest physics step, fastest speed used
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), lerp = (a: number, b: number, t: number) => a + (b - a) * t;
interface Body { x: number; y: number; vx: number; vy: number }
const body = (): Body => ({ x: 0, y: 0, vx: 0, vy: 0 });
export function create() {
  return { t: 0, lead: 0, held: false, px: 0, py: 0, home: [0, 0], front: [0, 1, 2, 3].map(body), rel: [0, 1, 2, 3].map(body),
    link: [0, 1, 2, 3].map(() => Array.from({ length: N }, body)), hist: [[], [], [], []] as number[][][], form: body(), quiet: 1 }; // form.x: how far the echoes have formed, 0 to 1
}
/** Where every letter and echo is, and how fast it moves. */
export type World = ReturnType<typeof create>;
// What the sliders mean. still: reduced motion, so everything follows rigidly and stops at once.
export function feel(s: Settings, still: boolean) {
  const last = Math.max(1, s.layers - 1), L = still ? 0 : s.loose / 100, w = still ? 0 : s.wobble / 100;
  return { still, last, L, delay: L * Math.min(.085, .55 / last), zeta: 1 - .91 * Math.pow(w, .6), homeZeta: 1 - .8 * Math.pow(w, .7),
    pull: still ? 0 : s.stretch / 100 * .03, wave: s.letters === 'wave' && !still ? .065 : 0, stay: s.drop === 'stay', only: s.grab && s.echoShow === 'held',
    blur: still ? 0 : s.motionBlur, blurFront: s.blurFront, lean: still ? 0 : s.lean };
}
export type Feel = ReturnType<typeof feel>;
// One exact step of a damped spring towards (tx, ty): steady at any stiffness.
function spring(b: Body, tx: number, ty: number, w: number, z: number, h: number) {
  const go = (p: number, v: number, T: number) => {
    const d = p - T;
    if (z > .999) { const e = Math.exp(-w * h), c = v + w * d; return [T + (d + c * h) * e, (v - c * w * h) * e]; }
    const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * h), C = Math.cos(wd * h), S = Math.sin(wd * h), a = (v + z * w * d) / wd;
    return [T + e * (d * C + a * S), e * (v * C - (d * wd + z * w * a) * S)];
  };
  [b.x, b.vx] = go(b.x, b.vx, tx); [b.y, b.vy] = go(b.y, b.vy, ty);
}
function past(hist: number[][], t: number, b: Body) { // where this letter's front was at time t
  for (let i = hist.length - 1; i >= 0; i--) if (hist[i][0] <= t) {
    const a = hist[i], c = hist[i + 1]; if (!c) return [a[1], a[2]];
    const u = (t - a[0]) / Math.max(1e-9, c[0] - a[0]); return [lerp(a[1], c[1], u), lerp(a[2], c[2], u)];
  }
  return hist.length ? [hist[0][1], hist[0][2]] : [b.x, b.y];
}
const soft = (x: number, y: number, R: number) => { const r = Math.hypot(x, y); if (r < 1e-6) return [x, y]; const k = R * Math.tanh(r / R) / r; return [x * k, y * k]; };
// Letters ripple up and down freely but only a little sideways, so the word stays readable.
const apart = (x: number, y: number) => [9 * Math.tanh(x / 60), 95 * Math.tanh(y / 95)];
function wake(w: World) { w.quiet = 0; }
export function grab(w: World, letter: number) {
  const o = w.front[letter]; w.rel.forEach((q, k) => { const b = w.front[k]; q.x = b.x - o.x; q.y = b.y - o.y; q.vx = b.vx - o.vx; q.vy = b.vy - o.vy; });
  w.lead = letter; w.held = true; w.px = w.front[letter].x; w.py = w.front[letter].y; w.home = [0, 0]; wake(w);
}
export function release(w: World, F: Feel) {
  if (!w.held) return; w.held = false; const b = w.front[w.lead];
  if (F.stay) { w.home = [b.x, b.y]; b.vx = b.vy = 0; }
  else { const v = Math.hypot(b.vx, b.vy), k = v > 2600 ? 2600 / v : 1; b.vx *= k; b.vy *= k; w.home = [0, 0]; }
  wake(w);
}
export function goHome(w: World) { w.held = false; w.home = [0, 0]; wake(w); }
export function rest(w: World) { const n = create(); Object.assign(w, n, { lead: w.lead }); }

// Moves everything on by dt seconds. (tx, ty): where the held letter should be at the end of it.
export function step(w: World, F: Feel, tx: number, ty: number, dt: number) {
  if (dt <= 0) return;
  const full = w.held ? 1 : 0;
  if (F.still || !F.only) Object.assign(w.form, { x: full, vx: 0 }); else spring(w.form, full, 0, w.held ? 15 : 9, 1, dt);
  if (F.still) { // reduced motion: follow the hand, nothing else
    const p = w.held ? [tx, ty] : w.home; w.px = tx; w.py = ty;
    w.front.forEach(b => Object.assign(b, { x: p[0], y: p[1], vx: 0, vy: 0 })); w.link.forEach(a => a.forEach(b => Object.assign(b, { x: p[0], y: p[1], vx: 0, vy: 0 })));
    w.hist = [[], [], [], []]; w.t += dt; w.quiet = 1; return;
  }
  const n = Math.ceil(dt / STEP), h = dt / n, x0 = w.px, y0 = w.py; let busy = false;
  const keep = F.delay * N + .4;
  for (let q = 1; q <= n; q++) {
    w.t += h; const lead = w.front[w.lead];
    if (w.held) {
      const nx = lerp(x0, tx, q / n), ny = lerp(y0, ty, q / n), k = 1 - Math.exp(-h / .022), lx = lead.x, ly = lead.y;
      lead.vx += ((nx - lx) / h - lead.vx) * k; lead.vy += ((ny - ly) / h - lead.vy) * k; lead.x = nx; lead.y = ny;
      if (Math.abs(nx - lx) > .002 || Math.abs(ny - ly) > .002 || Math.hypot(lead.vx, lead.vy) > 2) busy = true;
    } else {
      spring(lead, w.home[0], w.home[1], 15, F.homeZeta, h);
      if (Math.hypot(lead.x - w.home[0], lead.y - w.home[1]) > .12 || Math.hypot(lead.vx, lead.vy) > 3) busy = true;
    }
    const note = (k: number) => { const a = w.hist[k]; a.push([w.t, w.front[k].x, w.front[k].y]); if (a.length > 40 && a[20][0] < w.t - keep) a.splice(0, 20); };
    note(w.lead);
    for (let k = 0; k < 4; k++) if (k !== w.lead) {
      const b = w.front[k];
      if (!F.wave) { Object.assign(b, lead); Object.assign(w.rel[k], body()); }
      else {
        const p = past(w.hist[w.lead], w.t - F.wave * Math.abs(k - w.lead), lead), c = apart(p[0] - lead.x, p[1] - lead.y);
        const q = w.rel[k]; spring(q, c[0], c[1], 34, Math.max(.4, F.homeZeta), h); // beside the lead letter, so it never trails off
        b.x = lead.x + q.x; b.y = lead.y + q.y; b.vx = lead.vx + q.vx; b.vy = lead.vy + q.vy;
        if (Math.hypot(b.x - lead.x, b.y - lead.y) > .12 || Math.hypot(b.vx, b.vy) > 3) busy = true;
      }
      note(k);
    }
    for (let k = 0; k < 4; k++) for (let i = 1; i <= F.last; i++) {
      const b = w.link[k][i], fr = w.front[k];
      if (F.L < .004) { Object.assign(b, fr); continue; }
      const p = past(w.hist[k], w.t - F.delay * i, fr), W = Math.min(260, 1 / (F.L * (.014 + .034 * i / Math.max(4, F.last))));
      spring(b, p[0], p[1], W, F.zeta, h);
      if (Math.hypot(b.x - fr.x, b.y - fr.y) > .12 || Math.hypot(b.vx, b.vy) > 3) busy = true;
    }
  }
  w.px = tx; w.py = ty;
  if (F.only && (Math.abs(w.form.x - full) > .002 || Math.abs(w.form.vx) > .02)) busy = true;
  w.quiet = busy ? 0 : w.quiet + dt;
  if (w.quiet > .05) { Object.assign(w.form, { x: full, vx: 0 }); w.rel.forEach(q => Object.assign(q, body())); // at rest: exact, so the look is exactly as set
    const p = w.held ? [tx, ty] : w.home;
    [...w.front, ...w.link.flat()].forEach(b => Object.assign(b, { x: p[0], y: p[1], vx: 0, vy: 0 })); w.hist = [[], [], [], []];
  }
}
export const formed = (w: World, F: Feel) => F.only ? clamp(w.form.x, 0, 1) : 1; // multiply the echoes by this
export const settled = (w: World) => w.quiet > .05;

// The numbers engine.ts draws. null when everything sits where the look puts it.
export function tail(w: World, F: Feel): Tail | null {
  const any = [...w.front, ...w.link.flat()].some(b => Math.abs(b.x) > .005 || Math.abs(b.y) > .005 || Math.abs(b.vx) > .5 || Math.abs(b.vy) > .5);
  if (!any) return null;
  const base = [0, 1].map(j => w.front.reduce((a, b) => a + (j ? b.y : b.x), 0) / 4);
  const cap = (b: Body) => { const v = Math.hypot(b.vx, b.vy), k = v > MAXV ? MAXV / v : 1; return [b.vx * k, b.vy * k]; };
  const layers = w.front.map((fr, k) => {
    const out = [[fr.x - base[0], fr.y - base[1], ...cap(fr)]];
    for (let i = 1; i <= F.last; i++) {
      const b = w.link[k][i], v = cap(b);
      const d = soft(b.x - fr.x - v[0] * F.pull * i, b.y - fr.y - v[1] * F.pull * i, 120 + (55 + F.pull * 900) * i);
      out.push([fr.x - base[0] + d[0], fr.y - base[1] + d[1], ...v]);
    }
    return out;
  });
  return { base, layers, blur: F.blur, blurFront: F.blurFront, lean: F.lean, last: F.last };
}

/* The canned wiggle: two quick shakes, a circle, let go. Starts at rest. */
export const CANNED = { lead: 1, start: .2, end: 2.5 };
const ramp = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
export function canned(t: number) {
  const a = t - CANNED.start; if (a <= 0) return [0, 0];
  if (a < 1.15) { const e = ramp(a / .12) * ramp((1.15 - a) / .2), p = 2 * Math.PI * a / .56; return [140 * Math.sin(p) * e, -34 * Math.sin(p * .5 + .4) * e]; }
  const c = Math.min(a, CANNED.end - CANNED.start) - 1.15, r = 110 * ramp(c / .3), g = 2 * Math.PI * c / .78;
  return [r * Math.sin(g), -r * .85 * Math.cos(g)];
}
// For video: plays the whole wiggle at fps and returns one tail per frame, until it has settled.
export function record(s: Settings, fps: number, max?: number) {
  const F = feel(s, false), w = create(), out = Object.assign([] as (Tail | null)[], { form: [] as number[] }); let down = false, up = false;
  for (let i = 0; i < (max || 12) * fps; i++) {
    const t = i / fps, p = canned(t);
    if (!down && t >= CANNED.start) { grab(w, CANNED.lead); down = true; }
    if (i) step(w, F, p[0], p[1], 1 / fps);
    out.push(tail(w, F)); out.form.push(formed(w, F));
    if (!up && t >= CANNED.end) { release(w, { ...F, stay: false }); up = true; }
    if (up && settled(w)) break;
  }
  return out;
}
