/* The live logo: a look's own motion, its reactions to the pointer, and grab and wiggle, played as the logo lab plays
   them (brand design/logo-lab/lab.js). No page code: attach.ts wires it to an <svg>. Positions are in the logo's units. */
import * as E from './engine.ts';
import * as W from './wiggle.ts';
import type { Frame, Pose, Settings } from './engine.ts';

/** loop: the look's own motion starts by itself and loops if the look does. once: it plays one time and ends at rest.
 * still: it waits for play(). */
export type Motion = 'loop' | 'once' | 'still';
/** still: reduced motion, so nothing plays or reacts until play(), and a grabbed letter follows the hand rigidly. */
export interface LiveOptions { motion?: Motion; still?: boolean }

export function live(start: Settings, { motion = 'loop', still = false }: LiveOptions = {}) {
  let S = start, allowed = !still, shown = E.pose(S);
  let full = { box: E.view(S).box, layout: E.view(S).layout }, size = { w: 0, h: 0, pad: 0 }, drawn = size;
  let tween: { from: Pose; to: Pose; t: number; ms: number; size: typeof size } | null = null;
  let time = 0, playing = false, engaged = false, slow = 0, lag: number[] = [];
  let viewNow = { cx: 0, cy: 0 };
  function measure() { const v = E.view(S); full = { box: v.box, layout: v.layout }; size = { w: v.w, h: v.h, pad: v.pad }; }
  measure(); drawn = size;

  /* pointer reactions */
  const ptr = { on: false, x: .5, y: .5 };               // fractions of the full word's box
  const growReact = () => ['word', 'letter', 'near'].includes(S.echoReact);
  const restTarget = () => { const v = allowed && growReact() ? S.echoRest / 100 : 1; return [v, v, v, v]; };
  function targets() {
    const r = S.echoRest / 100;
    if (!allowed || !growReact()) return [1, 1, 1, 1];
    if (!ptr.on) return [r, r, r, r];
    if (S.echoReact === 'word') return [1, 1, 1, 1];
    const L = full.layout.letters, box = full.box, x = E.lerp(box.x0, box.x1, ptr.x), y = E.lerp(box.y0, box.y1, ptr.y);
    if (S.echoReact === 'letter') {
      const inside = y > box.y0 - 40 && y < box.y1 + 40 && x > box.x0 - 40 && x < box.x1 + 40; let hit = -1, best = 1e9;
      if (inside) L.forEach((l, k) => { const d = Math.max(l.x0 - x, 0, x - l.x1) * 1e3 + Math.abs(x - (l.x0 + l.x1) / 2); if (d < best) { best = d; hit = k; } });
      return [0, 1, 2, 3].map(k => k === hit ? 1 : r);
    }
    return L.map(l => r + (1 - r) * Math.exp(-Math.pow(Math.hypot(x - (l.x0 + l.x1) / 2, (y - (l.y0 + l.y1) / 2) * .7) / 240, 2)));
  }
  const felt = { h: restTarget(), x: 0, y: 0, on: 0 };   // smoothed; starts at rest, so nothing grows on arrival
  function calm() { ptr.on = false; felt.h = restTarget(); felt.x = felt.y = felt.on = 0; }

  /* grab and wiggle: the springs are in wiggle.ts */
  const wig = W.create(), hand = { held: false, dx: 0, dy: 0, ox: 0, oy: 0, at: [0, 0], show: -1 };
  const feel = () => W.feel(S, !allowed);

  function frameNow(): Frame {
    const f = engaged ? E.frame(S, time) : E.still();
    const form = W.formed(wig, feel()); for (let k = 0; k < 4; k++) f.E[k] *= form;
    f.tail = W.tail(wig, feel()); if (f.tail) f.tail.lite = slow > 1;
    if (!allowed) return f;
    for (let k = 0; k < 4; k++) if (!feel().only) f.E[k] *= felt.h[k];
    const st = S.strength / 100;
    if ((S.echoReact === 'away' || S.echoReact === 'toward') && felt.on > .001) {
      const sg = S.echoReact === 'toward' ? 1 : -1, d = shown.dir, a = felt.on * st, c = (v: number) => E.clamp(v * 1.6, -1.1, 1.1);
      f.vec = [E.lerp(d[0], sg * c(felt.x), a), E.lerp(d[1], sg * c(felt.y), a)];
    }
    if (S.echoReact === 'vanish' && S.vanish && felt.on > .001) {
      const a = felt.on * st; f.vp = [E.lerp(S.vpX, felt.x * 2 * 160, a), E.lerp(S.vpY, felt.y * 2 * 190, a)];
    }
    if (S.colourReact !== 'none') for (let k = 0; k < 4; k++) {
      if (S.colourReact === 'follow') { f.shift[k] += felt.x * felt.on * st * 1.6; f.cyc[k] += felt.x * felt.on * st; }
      else { f.turn[k] += felt.x * felt.on * st * 180; f.cyc[k] += felt.x * felt.on * st; }
    }
    return f;
  }
  function whereLead() { // the held letter's place without the wiggle
    const L = E.layout(shown, { ...frameNow(), tail: null }), b = L.box, l = L.letters[wig.lead], left = S.anchor === 'left' && (engaged || growReact());
    return [l.X - (left ? 0 : (b.x0 + b.x1) / 2), left ? 0 : -(b.y0 + b.y1) / 2];
  }
  function wiggleStep(dt: number) { // true while anything still moves
    if (!S.grab && (wig.held || wig.home[0] || wig.home[1])) sendHome();
    if (hand.show >= 0) {
      hand.show += dt; const p = W.canned(hand.show); hand.dx = p[0]; hand.dy = p[1];
      if (hand.show >= W.CANNED.end) { hand.show = -1; W.release(wig, { ...feel(), stay: false }); }
    }
    if (!dt) return hand.show >= 0 || !W.settled(wig) || wig.held;
    let cx = 0, cy = 0;
    if (hand.held && feel().only) { const a = whereLead(); cx = hand.at[0] - a[0]; cy = hand.at[1] - a[1]; } // keep the held letter under the pointer as the word opens up
    W.step(wig, feel(), hand.dx + cx, hand.dy + cy, dt);
    return hand.show >= 0 || !W.settled(wig);
  }
  function sendHome() { hand.show = -1; hand.held = false; W.goHome(wig); }
  // Keeping the wiggle smooth: after two slow stretches of frames, one blur per layer instead of one per letter.
  function watchSpeed(on: boolean, dt: number) {
    if (!on) { lag = []; slow = 0; return; }
    if (!dt) return; lag.push(dt); if (lag.length < 18) return;
    const mid = lag.slice().sort((a, b) => a - b)[9]; lag = [];
    if (mid > .021 && slow < 2) slow++;
  }

  /* playback */
  function play() {
    allowed = true;
    if (!E.moving(S)) return false;
    if (!S.loop && time >= E.total(S) - 1e-3) time = 0;
    playing = engaged = true; return true;
  }
  function stop() { playing = engaged = false; time = 0; }
  if (motion !== 'still' && allowed && E.moving(S)) play();

  return {
    /** The size the logo is drawn at, in its own units, so it never jumps while it moves. */
    get size() { return { w: drawn.w + 2 * drawn.pad, h: drawn.h + 2 * drawn.pad }; },
    get settings() { return S; },
    /** Changes the look, blending to it over ms. Its motion and any wiggle carry on. */
    set(next: Settings, ms = 0) {
      S = next; measure(); const to = E.pose(S);
      if (!ms || !allowed) { tween = null; shown = to; drawn = size; }
      else tween = { from: shown, to, t: 0, ms, size: drawn };
    },
    /** Plays the look's own motion; false when it has none. Also allows motion under reduced motion. */
    play,
    pause() { playing = false; },
    /** Back to the still design. */
    stop,
    /** Shows the moment t seconds in, paused. */
    seek(t: number) { playing = false; engaged = true; time = E.clamp(t, 0, E.total(S)); },
    status() { return { playing, engaged, time, total: E.total(S), moving: E.moving(S), allowed }; },
    /** The system asks for less motion (true) or no longer does. */
    reduce(on: boolean) { if (on) { allowed = false; tween = null; shown = E.pose(S); drawn = size; stop(); calm(); } else allowed = true; },
    /** Which letter (0 to 3) is under a point, or -1. Only when the look can be grabbed. */
    hit(x: number, y: number) {
      if (!S.grab) return -1;
      const f = W.tail(wig, feel()), L = E.layout(shown, { ...frameNow(), tail: f }), b = f ? f.base : [0, 0];
      x -= b[0]; y -= b[1]; const R = L.reach, pad = 26;
      if (x < R.x0 - pad || x > R.x1 + pad || y < R.y0 - pad || y > R.y1 + pad) return -1;
      let k = 0, best = 1e9; L.letters.forEach((l, i) => { const g = E.GLYPHS[i], mid = l.X + (g.right - g.left) / 2 + (f ? f.layers[i][0][0] : 0), d = Math.abs(x - mid) - (g.right - g.left) / 2; if (d < best) { best = d; k = i; } });
      return k;
    },
    /** The pointer is over the logo at (x, y), or has left it (null). */
    point(at: [number, number] | null) {
      if (!at) { ptr.on = false; return; }
      if (wig.held) return;
      // Read against the resting full-size box, so letters sliding about cannot flicker under the pointer.
      ptr.x = (at[0] - viewNow.cx) / (full.box.x1 - full.box.x0) + .5; ptr.y = (at[1] - viewNow.cy) / (full.box.y1 - full.box.y0) + .5; ptr.on = true;
    },
    /** Moves the pointer by a fraction of the word, for the arrow keys; from the middle when it is not over the logo. */
    nudge(dx: number, dy: number) {
      if (!ptr.on) { ptr.on = true; ptr.x = ptr.y = .5; }
      ptr.x = E.clamp(ptr.x + dx, 0, 1); ptr.y = E.clamp(ptr.y + dy, 0, 1);
    },
    /** Takes hold of letter k. */
    grab(k: number) { hand.show = -1; W.grab(wig, k); hand.held = true; hand.dx = hand.ox = wig.front[k].x; hand.dy = hand.oy = wig.front[k].y; ptr.on = false; hand.at = whereLead(); },
    /** The hand has moved (dx, dy) since it took hold. */
    drag(dx: number, dy: number) { if (hand.held) { hand.dx = hand.ox + dx; hand.dy = hand.oy + dy; } },
    /** Lets go: the letters spring home, or stay where dropped if the look says so. */
    letGo() { if (!hand.held) return; hand.held = false; W.release(wig, feel()); },
    sendHome,
    /** Plays the lab's canned wiggle: two quick shakes, a circle, let go. False under reduced motion. */
    wiggle() { if (!allowed) return false; if (!hand.held) { W.rest(wig); slow = 0; W.grab(wig, W.CANNED.lead); hand.show = 0; } return true; },
    /** Moves everything on by dt seconds. True while anything still moves. */
    tick(dt: number) {
      let more = false;
      if (tween) {
        tween.t += dt * 1000; const u = E.clamp(tween.t / tween.ms, 0, 1), p = E.EASE.smooth(u), a = tween.size;
        shown = E.blendPose(tween.from, tween.to, p); drawn = { w: E.lerp(a.w, size.w, p), h: E.lerp(a.h, size.h, p), pad: E.lerp(a.pad, size.pad, p) };
        if (u >= 1) { shown = tween.to; drawn = size; tween = null; } else more = true;
      }
      if (playing) {
        const T = E.total(S); time += dt;
        if (time >= T) {
          if (motion === 'once') { time = 0; playing = engaged = false; }
          else if (S.loop) time %= T; else { time = T; playing = false; }
        }
        more = more || playing;
      }
      const reacting = allowed && (S.echoReact !== 'none' || S.colourReact !== 'none');
      const tg = targets(), k = dt ? 1 - Math.exp(-dt * (1.5 + S.follow / 100 * 16)) : 0; let gap = 0;
      const ease = (a: number, b: number) => { const v = a + (b - a) * k; gap = Math.max(gap, Math.abs(b - v)); return v; };
      if (reacting || felt.h.some((v, i) => v !== tg[i]) || felt.on > 0) {
        felt.h = felt.h.map((v, i) => ease(v, tg[i])); const on = ptr.on && reacting;
        if (on) { felt.x = ease(felt.x, ptr.x - .5); felt.y = ease(felt.y, ptr.y - .5); }
        felt.on = ease(felt.on, on ? 1 : 0);
        if (gap > .0008) more = true; else { felt.h = tg; felt.on = on ? 1 : 0; }
      }
      const swinging = wiggleStep(dt); watchSpeed(swinging, dt);
      return more || swinging;
    },
    /** The drawing now, and the view box that keeps the word in place. */
    draw(id = 'live') {
      const r = E.render(shown, frameNow(), { dp: 2, id }), b = r.box, w = drawn.w + 2 * drawn.pad, h = drawn.h + 2 * drawn.pad;
      const left = S.anchor === 'left' && (engaged || growReact());
      const cx = left ? full.box.x0 + drawn.w / 2 : (b.x0 + b.x1) / 2, cy = left ? full.box.y0 + drawn.h / 2 : (b.y0 + b.y1) / 2;
      viewNow = { cx, cy };
      return { viewBox: `${(cx - w / 2).toFixed(2)} ${(cy - h / 2).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`, svg: r.defs + r.body };
    },
    /** What is shown now as an SVG file, as the lab's Download SVG makes it. */
    picture(background: boolean) { return E.toSVG(shown, frameNow(), { background }); }
  };
}
export type Live = ReturnType<typeof live>;
