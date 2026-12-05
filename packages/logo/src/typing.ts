/* The logo typed at a terminal: the whole word drawn once, cut into four columns, one a letter, that are shown in turn,
   a prompt in front of them and a block cursor at each place it stands while they are typed. Cutting the one drawing
   keeps word-wide layers (blur, hatching, glow) as the word draws them, so the typed word ends as the kit's logo. No dependencies, like the engine:
   the timing is plain numbers, so a page can play it with CSS before any script runs. */
import { GLYPHS, clean, pose, render, still } from './engine.ts';
import type { Settings } from './engine.ts';
import { LOOKS } from './kit.ts';

/** When each letter is typed, in ms from the start: a beat of blinking first, then a quick, uneven hand. */
export const KEYS = [520, 660, 780, 940] as const;
/** When the typing is over and only the cursor blinks. */
export const TYPED_MS = KEYS[3] + 180;
/** The least time a loading screen stays, so the typing is seen whole and the cursor blinks after it. */
export const MIN_MS = 3000;
/** One blink of the cursor, on and off. */
export const BLINK_MS = 1060;

/** The cursor: as tall as the letters without ascenders, and about as wide as a terminal's character cell is. */
const XTOP = 319, XBOTTOM = 619, CURSOR_W = 132, GAP = 34;

export interface Typing {
  viewBox: string;
  /** The whole word's drawing, its defs and body. */
  word: string;
  /** Each letter's column, b, r, g, v, to be shown in this order: together they cover the whole view. */
  columns: { x: number; w: number }[];
  /** The prompt in front of the word, a chevron drawn as a path. */
  prompt: string;
  /** Where the cursor stands: before b, then after each letter. */
  cursors: { x: number; y: number; w: number; h: number }[];
  /** The fill for the cursor: the word's own gradient. */
  cursorFill: string;
}

/** Lays the word out for typing. id prefixes the ids in the drawings, so two on one page do not share gradients. */
export function typing(settings: Partial<Settings> = LOOKS['brgv-main'].settings as Settings, id = 'typed'): Typing {
  const p = pose(clean(settings)), f = still();
  const d = render(p, f, { id: `${id}w`, open: true });
  const lay = d.layout, sw = p.nums[0];
  const lefts = lay.letters.map(l => l.X), rights = lay.letters.map((l, k) => l.X + GLYPHS[k].right - GLYPHS[k].left);
  const y = XTOP, h = XBOTTOM - XTOP;
  const cursors = [lefts[0], ...rights.map(r => r + GAP)].map(x => ({ x, y, w: CURSOR_W, h }));
  // The prompt: a chevron as tall as half the cursor, a cursor's width in front of b.
  const cx = lefts[0] - CURSOR_W - GAP * 2, mid = (XTOP + XBOTTOM) / 2, half = h * .26;
  const prompt = `M${cx} ${mid - half}L${cx + half * 1.15} ${mid}L${cx} ${mid + half}`;
  const pad = Math.max(14, sw + 2, d.bleed), reach = d.reach;
  const x0 = cx - pad, x1 = Math.max(reach.x1, cursors[4].x + CURSOR_W) + pad, y0 = reach.y0 - pad, y1 = reach.y1 + pad;
  // A letter's column reaches halfway across the gap to the next; the first and last reach the view's edges.
  const cuts = [x0, ...[0, 1, 2].map(k => (rights[k] + lefts[k + 1]) / 2), x1];
  const n = (v: number) => +v.toFixed(1);
  return {
    viewBox: `${n(x0)} ${n(y0)} ${n(x1 - x0)} ${n(y1 - y0)}`,
    word: d.defs + d.body,
    columns: [0, 1, 2, 3].map(k => ({ x: n(cuts[k]), w: n(cuts[k + 1] - cuts[k]) })),
    prompt,
    cursors,
    // Flat looks have no gradient; their first stroke's colour is the colour.
    cursorFill: d.defs.includes(`id="${id}w"`) ? `url(#${id}w)` : (d.body.match(/stroke="(#[0-9A-Fa-f]{6})"/)?.[1] ?? '#ffffff'),
  };
}
