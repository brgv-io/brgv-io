/* @brgv/logo as a package swatch shows: the kit's looks, drawn live by the engine, the logo files it draws from them,
   the logo lab and the loading screen. Only this file needs the item contract (@brgv/item); the engine has no
   dependencies. */
import { controlsFor, z } from '@brgv/item';
import type { Docs, Item, Level, Sections } from '@brgv/item';
import { ENUMS, RANGES, clean } from './engine.ts';
import type { NumKey, Settings } from './engine.ts';
import { GROUPS } from './controls.ts';
import { FILES, ICONS } from './files.ts';
import type { Range } from './controls.ts';
import { LOOKS } from './kit.ts';

export const name = '@brgv/logo';
export const says = 'The brgv marks: the logo in each of the brand kit’s looks, the logo and icon files that ship, the lab where looks are made, and the loading screen.';
export const icon = 'pen-tool';
export const levels: readonly Level[] = ['kind', 'group'];
export const sections: Sections = {
  look: { says: 'The logo drawn live by the engine, one for each look of the brand kit, with its main settings as controls.' },
  file: {
    says: 'The brand’s SVG files as they ship.',
    groups: {
      Logo: 'The logo, drawn by the engine from the kit’s looks, one file for each use.',
      'App icon': 'The b alone, copied from the kit, for app icons, profile pictures and the browser tab.',
    },
  },
  lab: { says: 'Where looks are made: every setting of the engine, starting points, Surprise me, saving and export.' },
  loading: { says: 'The loading screen, brgv typed a letter at a time.' },
};

/** A look as an item draws it: which of the kit's looks it is, and every setting. */
export interface LookData { look: string; settings: Settings }
/** A logo file as an item draws it: its name and its address once bundled. */
export interface FileData { file: string; url: string }
/** Where the logo lab is. */
export interface LabData { href: string }
/** The loading screen as an item draws it: what it says, and whether it starts by typing or already typed. */
export interface LoadingData { label: string; start: 'typing' | 'typed' }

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
  twist: 'Turns each echo this many degrees more than the one in front, so the trail spirals. Needs echoes.',
  bend: 'Curves the trail of echoes along an arc, one way or the other. Needs echoes.',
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
const FILE_NAMES: Record<keyof typeof FILES, string> = {
  'brgv-main.svg': 'Main',
  'brgv-small.svg': 'Small',
  'brgv-poster.svg': 'Poster',
  'brgv-interactive.svg': 'Interactive',
  'brgv-plain-white.svg': 'Plain white',
  'brgv-main-tile.svg': 'Main on tile',
  'brgv-small-tile.svg': 'Small on tile',
};
/** One per logo file of the kit, still, as it ships. */
const logoFiles: Item<FileData>[] = Object.entries(FILES).map(([file, { use, url }]) => ({
  id: `file/${file.replace(/^brgv-/, '').replace(/\.svg$/, '')}`, name: FILE_NAMES[file as keyof typeof FILES], kind: 'file', group: 'Logo',
  says: `${use}.`, data: { file, url }, controls: z.object({}),
}));
const ICON_NAMES: Record<keyof typeof ICONS, string> = {
  'icon-large.svg': 'Large',
  'icon-small.svg': 'Small',
  'favicon.svg': 'Favicon',
};
/** One per icon file of the kit, the b alone, as it ships. */
const iconFiles: Item<FileData>[] = Object.entries(ICONS).map(([file, { use, url }]) => ({
  id: `file/${file.replace(/\.svg$/, '')}`, name: ICON_NAMES[file as keyof typeof ICONS], kind: 'file', group: 'App icon',
  says: `${use}.`, data: { file, url }, controls: z.object({}),
}));
const files = [...logoFiles, ...iconFiles];

const lab: Item<LabData> = {
  id: 'lab', name: 'Logo lab', kind: 'lab', data: { href: '/logo-lab' }, controls: z.object({}),
  says: 'Where looks are made and moved: every setting of the engine, starting points, Surprise me, playback, saving and export.',
};

const loading: Item<LoadingData> = {
  id: 'loading', name: 'Loading', kind: 'loading', data: { label: 'Loading', start: 'typing' },
  controls: z.object({
    start: z.enum(['typing', 'typed']).default('typing').meta({ title: 'Start', description: 'Typing: brgv is typed, then the cursor blinks. Typed: the word is there and only the cursor blinks, for a wait seen before.' }),
  }),
  says: 'The loading screen: brgv typed a letter at a time in a bare terminal, in the main look, then the cursor blinks for as long as the wait lasts.',
};

export const items: readonly Item[] = [...looks, ...files, lab, loading];

const LOGO_PART = {
  name: 'Logo', renders: '<svg>', attributes: [],
  props: [
    { name: 'look', type: 'string', values: Object.keys(LOOKS), default: 'brgv-interactive', required: false, says: 'One of the kit’s looks.' },
    { name: 'settings', type: 'Partial<Settings>', required: false, says: 'Settings laid over the look.' },
    { name: 'motion', type: 'string', values: ['loop', 'once', 'still'], default: 'loop', required: false, says: 'Whether its own motion loops, plays once and ends at rest, or waits.' },
    { name: 'still', type: 'boolean', required: false, says: 'Less motion. Left out, it follows the system’s setting.' },
    { name: 'speed', type: 'number', default: '1', required: false, says: 'Slower than real time, for studies.' },
    { name: 'blend', type: 'number', default: '0', required: false, says: 'When the settings change, how many ms to blend from the old look to the new one, as Surprise me does. 0 changes at once.' },
    { name: 'label', type: 'string', default: 'brgv', required: false, says: 'What a screen reader says.' },
    { name: 'controls', type: 'RefObject', required: false, says: 'Filled with its controls, such as wiggle().' },
  ],
};
const LOADING_DOCS = {
  import: 'import { Loading } from \'@brgv/logo/loading\'',
  parts: [{
    name: 'Loading', renders: '<div role="status">', attributes: [],
    props: [
      { name: 'label', type: 'string', default: 'Loading', required: false, says: 'What a screen reader says, and the title bar shows.' },
      { name: 'title', type: 'string', default: '~/brgv', required: false, says: 'The terminal’s title.' },
      { name: 'typed', type: 'boolean', required: false, says: 'Start with the word typed and only the cursor blinking.' },
      { name: 'look', type: 'string', values: Object.keys(LOOKS), default: 'brgv-main', required: false, says: 'The look the word is typed in.' },
      { name: 'settings', type: 'Partial<Settings>', required: false, says: 'Settings laid over the look.' },
    ],
  }],
  examples: [
    { label: 'A route’s loading screen (app/loading.tsx)', code: 'export default function RouteLoading() {\n  return <Loading className="h-dvh" />\n}' },
    { label: 'A wait the visitor has seen typed before', code: '<Loading typed label="Opening the ring" />' },
  ],
  tokens: [],
  source: 'packages/logo/src/loading.tsx',
} satisfies Docs;
/** How to use each look, and the loading screen, in code. */
export const docs = async (): Promise<Readonly<Record<string, Docs>>> => Object.fromEntries([[loading.id, LOADING_DOCS], ...looks.map(item => [item.id, {
  import: 'import { Logo } from \'@brgv/logo/react\'',
  parts: [LOGO_PART],
  examples: [
    { label: 'This look, live', code: `<Logo look="${item.data.look}" className="h-auto w-80" />` },
    { label: 'Still, with no motion of its own', code: `<Logo look="${item.data.look}" motion="still" />` },
    { label: 'As an SVG file, in Node', code: `import { kitFiles } from '@brgv/logo/kit'\n\nconst svg = kitFiles()['${item.data.look}.svg']` },
  ],
  tokens: [],
  source: 'packages/logo/src/react.tsx',
} satisfies Docs])]);
