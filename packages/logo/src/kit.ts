/* The brand kit's logo files, drawn by the engine: what brand-kit/logo/ holds and this package ships in assets/.
   looks/ holds the kit's settings (brand-kit/logo/settings/). */
import { PRESETS, clean, pose, still, toSVG } from './engine.ts';
import MAIN from '../looks/brgv-main.json' with { type: 'json' };
import POSTER from '../looks/brgv-poster.json' with { type: 'json' };
import INTERACTIVE from '../looks/brgv-interactive.json' with { type: 'json' };
import SMALL from '../looks/brgv-small.json' with { type: 'json' };

/** A look as the logo lab saves it. */
export interface Look { app: string; name: string; settings: unknown }
export const LOOKS: Record<string, Look> = { 'brgv-main': MAIN, 'brgv-poster': POSTER, 'brgv-interactive': INTERACTIVE, 'brgv-small': SMALL };

const drawn = (look: Look) => toSVG(pose(clean(look.settings)), still(), { background: true });
// The logo on its own black tile, for someone else's light page: brgv has no light version, so it brings its ground.
function tile(svg: string) {
  const [x, y, w, h] = svg.match(/viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/)!.slice(1).map(Number);
  const pad = w * .08, X = x - pad, Y = y - pad, W = w + 2 * pad, H = h + 2 * pad, r = (v: number) => +v.toFixed(1);
  return svg.replace(/<svg[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r(X)} ${r(Y)} ${r(W)} ${r(H)}" width="${r(W)}" height="${r(H)}" role="img" aria-label="brgv">`
    + `<rect x="${r(X)}" y="${r(Y)}" width="${r(W)}" height="${r(H)}" rx="${r(H * .09)}" fill="#000000"/>`);
}

/** Every logo file of the kit, by file name. */
export function kitFiles(): Record<string, string> {
  const main = drawn(LOOKS['brgv-main']), small = drawn(LOOKS['brgv-small']);
  return {
    'brgv-main.svg': main,
    'brgv-poster.svg': drawn(LOOKS['brgv-poster']),
    'brgv-interactive.svg': drawn(LOOKS['brgv-interactive']),
    'brgv-small.svg': small,
    'brgv-main-tile.svg': tile(main),
    'brgv-small-tile.svg': tile(small),
    // The lab's "White outline" preset, with no ground of its own. The kit's file ends with a new line.
    'brgv-plain-white.svg': toSVG(pose(clean(PRESETS.white)), still()) + '\n'
  };
}
