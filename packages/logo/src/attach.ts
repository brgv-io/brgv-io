/* Wires a live logo (live.ts) to an <svg>: the pointer, frames while anything moves, and the system's reduced motion. */
import { live } from './live.ts';
import type { Settings } from './engine.ts';
import type { Live, LiveOptions } from './live.ts';

/** id: prefix for ids in the drawing, unique on the page; the drawing itself is `${id}-art`, for <use>.
 * speed: 1 is real time; less plays it slower, for studies. Given as a function, it is read every frame, so it can change
 * while the logo plays, as a viewer's speed setting does. still: leave it out to follow the system's reduced motion.
 * onDraw: called with the view box after every frame drawn. */
export interface AttachOptions extends LiveOptions { id?: string; speed?: number | (() => number); onDraw?: (viewBox: string, logo: Live) => void }

/** Wraps a drawing so the pointer passes through it to the <svg>. */
export const inert = (svg: string, id?: string) => `<g${id ? ` id="${id}-art"` : ''} pointer-events="none">${svg}</g>`;

export function attach(svg: SVGSVGElement, settings: Settings, opts: AttachOptions = {}) {
  const rm = matchMedia('(prefers-reduced-motion: reduce)'), speedOf = typeof opts.speed === 'function' ? opts.speed : () => (opts.speed as number | undefined) ?? 1, id = opts.id ?? 'live';
  const L = live(settings, { motion: opts.motion, still: opts.still ?? rm.matches });
  let raf = 0, last = 0, held: number | null = null, from = [0, 0];

  // The drawing is replaced every frame, so the pointer is never over a part of it: always over the <svg>, which stays.
  // Otherwise the browser loses track of it and never says when it leaves.
  const draw = () => { const d = L.draw(id); svg.setAttribute('viewBox', d.viewBox); svg.innerHTML = inert(d.svg, id); opts.onDraw?.(d.viewBox, L); };
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
  function tick(now: number) {
    raf = 0; const dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now;
    const more = L.tick(dt * speedOf()); draw(); if (more) wake(); else last = 0;
  }

  const at = (e: PointerEvent | MouseEvent): [number, number] | null => { const m = svg.getScreenCTM(); return m && m.a ? [(e.clientX - m.e) / m.a, (e.clientY - m.f) / m.d] : null; };
  const unit = () => { const m = svg.getScreenCTM(); return m && m.a ? 1 / m.a : 1; };
  const letGo = () => {
    if (held === null) return; if (svg.hasPointerCapture(held)) svg.releasePointerCapture(held);
    held = null; svg.style.cursor = ''; L.letGo(); wake();
  };
  const down = (e: PointerEvent) => {
    const p = at(e);
    if (e.isPrimary && !e.button && held === null && p) {
      const k = L.hit(...p);
      if (k >= 0) { held = e.pointerId; from = [e.clientX, e.clientY]; try { svg.setPointerCapture(held); } catch {} svg.style.cursor = 'grabbing'; L.grab(k); }
    }
    L.point(p); wake();
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId === held) { const u = unit(); L.drag((e.clientX - from[0]) * u, (e.clientY - from[1]) * u); }
    else {
      const p = at(e); L.point(p);
      if (held === null && e.pointerType === 'mouse') svg.style.cursor = p && L.hit(...p) >= 0 ? 'grab' : '';
    }
    wake();
  };
  const up = (e: PointerEvent) => { if (e.pointerId === held) letGo(); };
  const leave = () => { L.point(null); wake(); };
  const home = (e: MouseEvent) => { if (L.settings.grab) { e.preventDefault(); letGo(); L.sendHome(); wake(); } };
  const system = () => { if (opts.still === undefined) { L.reduce(rm.matches); wake(); } };

  svg.style.overflow = 'visible';                          // a grabbed letter may swing past the edge
  if (settings.grab) svg.style.touchAction = 'none';       // a finger on the logo grabs it instead of scrolling
  svg.addEventListener('pointerdown', down); svg.addEventListener('pointermove', move); svg.addEventListener('pointerleave', leave);
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) svg.addEventListener(n, up);
  svg.addEventListener('dblclick', home); addEventListener('blur', letGo); rm.addEventListener('change', system);
  draw(); wake();

  return {
    /** Does something to the live logo and draws what follows. */
    run<T>(fn: (logo: Live) => T): T { const r = fn(L); if (L.settings.grab) svg.style.touchAction = 'none'; else svg.style.touchAction = ''; draw(); wake(); return r; },
    /** Lets go of a held letter. */
    letGo,
    /** Plays the canned wiggle: two quick shakes, a circle, let go. */
    wiggle() { const r = L.wiggle(); wake(); return r; },
    destroy() {
      cancelAnimationFrame(raf); raf = 0;
      svg.removeEventListener('pointerdown', down); svg.removeEventListener('pointermove', move); svg.removeEventListener('pointerleave', leave);
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) svg.removeEventListener(n, up);
      svg.removeEventListener('dblclick', home); removeEventListener('blur', letGo); rm.removeEventListener('change', system);
      svg.style.overflow = svg.style.touchAction = svg.style.cursor = '';
    }
  };
}
export type Attached = ReturnType<typeof attach>;
