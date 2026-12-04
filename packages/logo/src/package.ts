/* @brgv/logo as a package swatch shows: the kit's looks, drawn live by the engine, and the logo lab. The engine itself
   (engine.ts and the rest) does not need the design system; only this file does, for its item contract. */
import { controlsFor, z } from '@brgv/thread';
import type { Docs, Item, Level } from '@brgv/thread';
import { ENUMS, RANGES, clean } from './engine.ts';
import type { NumKey, Settings } from './engine.ts';
import { GROUPS } from './controls.ts';
import type { Range } from './controls.ts';
import { LOOKS } from './kit.ts';

export const name = '@brgv/logo';
export const says = 'The logo engine: the brand kit’s looks drawn live, and the logo lab where looks are made.';
export const icon = 'pen-tool';
export const levels: readonly Level[] = ['kind'];

/** A look as an item draws it: which of the kit's looks it is, and every setting. */
export interface LookData { look: string; settings: Settings }
/** Where the logo lab is. */
export interface LabData { href: string }

const NAMES: Record<string, [string, string]> = {
  'brgv-main': ['Main', 'The main logo, 300 px wide or more: the echoes stand behind each letter.'],
  'brgv-poster': ['Poster', 'The logo for the few places that shout.'],
  'brgv-interactive': ['Interactive', 'The website’s logo: its echoes come out under the pointer and its colours follow it.'],
  'brgv-small': ['Small', 'The logo from 56 to 300 px wide, drawn to stay sharp when small.'],
};
// The settings a look shows as controls, with what each does. Everything else is in the logo lab.
const SHOWN: Partial<Record<NumKey | 'mode', string>> = {
  mode: 'What the letters and echoes are drawn in: white, a gradient, or a colour for each letter or layer.',
  layers: 'Counts the front letter. 1 means no echoes.',
  step: 'How far each echo stands behind the one in front.',
  direction: 'Which way the echoes step: 0 right, 45 down and right, 90 down, 180 left, 270 up.',
  thickness: 'How thick every outline is drawn.',
  fade: 'How much fainter each echo is than the one in front.',
  taper: 'How much thinner each echo’s line is than the one in front.',
};
const RANGE_OF = Object.fromEntries(GROUPS.flatMap(g => g.sections.flatMap(s => s.controls)).filter((c): c is Range => c.kind === 'range').map(c => [c.key, c]));

function lookControls(data: LookData) {
  return controlsFor(data, Object.fromEntries(Object.entries(SHOWN).map(([key, says]) => {
    if (key === 'mode') return ['settings.mode', z.enum(ENUMS.mode).meta({ title: 'Colour style', description: says })];
    const c = RANGE_OF[key], [min, max] = RANGES[key as NumKey];
    return [`settings.${key}`, z.number().min(min).max(max).multipleOf(c.step).meta({ title: c.label, description: says })];
  })));
}

const looks: Item<LookData>[] = Object.entries(LOOKS).map(([look, saved]) => {
  const data = { look, settings: clean(saved.settings) }, [title, line] = NAMES[look];
  return { id: `look/${look.replace(/^brgv-/, '')}`, name: title, kind: 'look', says: line, data, controls: lookControls(data) };
});
const lab: Item<LabData> = {
  id: 'lab', name: 'Logo lab', kind: 'lab', data: { href: '/logo-lab' }, controls: z.object({}),
  says: 'Where looks are made and moved: every setting of the engine, starting points, Surprise me, playback, saving and export.',
};

export const items: readonly Item[] = [...looks, lab];

const LOGO_PART = {
  name: 'Logo', renders: '<svg>', attributes: [],
  props: [
    { name: 'look', type: 'string', values: Object.keys(LOOKS), default: 'brgv-interactive', required: false, says: 'One of the kit’s looks.' },
    { name: 'settings', type: 'Partial<Settings>', required: false, says: 'Settings laid over the look.' },
    { name: 'motion', type: 'string', values: ['loop', 'once', 'still'], default: 'loop', required: false, says: 'Whether its own motion loops, plays once and ends at rest, or waits.' },
    { name: 'still', type: 'boolean', required: false, says: 'Less motion. Left out, it follows the system’s setting.' },
    { name: 'speed', type: 'number', default: '1', required: false, says: 'Slower than real time, for studies.' },
    { name: 'label', type: 'string', default: 'brgv', required: false, says: 'What a screen reader says.' },
    { name: 'controls', type: 'RefObject', required: false, says: 'Filled with its controls, such as wiggle().' },
  ],
};
/** How to use each look in code. */
export const docs = async (): Promise<Readonly<Record<string, Docs>>> => Object.fromEntries(looks.map(item => [item.id, {
  import: 'import { Logo } from \'@brgv/logo/react\'',
  parts: [LOGO_PART],
  examples: [
    { label: 'This look, live', code: `<Logo look="${item.data.look}" className="h-auto w-80" />` },
    { label: 'Still, with no motion of its own', code: `<Logo look="${item.data.look}" motion="still" />` },
    { label: 'As an SVG file, in Node', code: `import { kitFiles } from '@brgv/logo/kit'\n\nconst svg = kitFiles()['${item.data.look}.svg']` },
  ],
  tokens: [],
  source: 'packages/logo/src/react.tsx',
} satisfies Docs]));
