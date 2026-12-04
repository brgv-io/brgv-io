/* Every control of the logo lab, as data: what it sets, what it is called, when it shows and what it says.
   A page draws them with its own components. The words are the lab's (brand design/logo-lab/lab.js); the order is
   regrouped: six groups, each in short sections, and the pointer apart from the motion. */
import { DEFAULTS, moves } from './engine.ts';
import type { BoolKey, EnumKey, NumKey, Settings } from './engine.ts';

type Show = (s: Settings) => boolean;
/** A number on a slider. step is also how finely it is shown; blend is how long the logo takes to change to it, in ms. */
export interface Range { kind: 'range'; key: NumKey; label: string; step: number; unit?: '°' | '%' | 's'; hint?: string; show?: Show; sub?: boolean; blend?: number }
export interface Choice { kind: 'select'; key: EnumKey; label: string; options: readonly (readonly [string, string])[]; hint?: string; show?: Show; sub?: boolean }
export interface Toggle { kind: 'switch'; key: BoolKey; label: string; hint?: string; show?: Show; sub?: boolean }
export interface Note { kind: 'note'; text: string; show: Show }
/** Drawn by the page: the four colours, where each sits, the ready-made motions, the wiggle button, the reduced motion note. */
export interface Special { kind: 'colours' | 'stops' | 'quick' | 'wiggle' | 'reduced'; show?: Show }
export type Control = Range | Choice | Toggle | Note | Special;
export interface Section { title: string; show?: Show; controls: Control[] }
export interface Reset { label: string; keys: (keyof Settings)[]; also?: Partial<Settings> }
/** sections: always open, one after another. folds: each section folds away, for a long group. */
export interface Group { id: string; title: string; says: string; layout: 'sections' | 'folds'; note?: Note; sections: Section[]; reset: Reset }

const isGrad: Show = s => s.mode === 'gradient' || s.mode === 'letterGradient';
const gradOrBlend: Show = s => isGrad(s) || s.mode === 'layerBlend';
const colourOn: Show = s => s.mode !== 'white';
const cMove: Show = s => colourOn(s) && s.colourMotion !== 'none', eMove: Show = s => s.echoMotion !== 'none';
const anyFx: Show = s => { const m = moves(s); return m.ring || m.hatch || m.line || m.focus; };
const lineOn: Show = s => s.lineStyle !== 'solid' || s.lit < 100 || s.lineMotion !== 'none';
const grab: Show = s => s.grab;

/** The easings, by the names the lab gives them. */
export const EASES = [['linear', 'Even'], ['gentle', 'Gentle'], ['smooth', 'Smooth'], ['snappy', 'Fast, then slow'], ['overshoot', 'Overshoot'], ['spring', 'Spring'], ['bounce', 'Bounce'], ['stepped', 'In steps']] as const;
/** Ready-made motions: each sets the motion controls at once. */
export const QUICK: readonly (readonly [string, Partial<Settings>])[] = [
  ['Breathing echoes', { echoMotion: 'breathe', echoStyle: 'together', echoEase: 'smooth', echoMin: 0, hold: 20, stagger: .12, staggerOrder: 'ltr', duration: 4, colourMotion: 'none' }],
  ['Layer by layer', { echoMotion: 'breathe', echoStyle: 'sequence', echoEase: 'gentle', echoMin: 0, hold: 15, stagger: .25, staggerOrder: 'ltr', duration: 5, colourMotion: 'none' }],
  ['Spring in', { echoMotion: 'grow', echoStyle: 'together', echoEase: 'spring', echoMin: 0, hold: 40, stagger: .14, staggerOrder: 'ltr', duration: 2.6, colourMotion: 'none' }],
  ['Flowing colour', { echoMotion: 'none', colourMotion: 'right', passes: 1, colourEase: 'linear', colourStagger: 0, duration: 8 }],
  ['Breathe and flow', { echoMotion: 'breathe', echoStyle: 'together', echoEase: 'smooth', echoMin: 0, hold: 15, stagger: .2, staggerOrder: 'ltr', colourMotion: 'right', passes: 1, colourEase: 'linear', colourStagger: 0, duration: 7 }],
  ['Orbit', { echoMotion: 'orbit', echoEase: 'linear', hold: 0, stagger: .3, staggerOrder: 'ltr', colourMotion: 'none', duration: 6 }]
];
/** Starting points: they set the picture and keep the motion and the pointer. */
export const PRESETS = [['white', 'White outline'], ['flat', 'No echoes'], ['owner', 'Your design']] as const;
/** The palette's colours by name. */
export const COLOUR_NAMES: Record<string, string> = { blue: 'Blue', red: 'Red', green: 'Green', violet: 'Violet', white: 'White' };
/** What each of the four colours is for, in the colour style chosen. */
export const slotNames = (s: Settings) => s.mode === 'letters' ? ['b', 'r', 'g', 'v'] : s.mode === 'layers' ? ['Layer 1', 'Layer 2', 'Layer 3', 'Layer 4']
  : s.mode === 'layerBlend' ? ['Front', '2nd', '3rd', 'Back'] : ['First', 'Second', 'Third', 'Fourth'];

const FX_KEYS: (keyof Settings)[] = ['front', 'seeThrough', 'rings', 'ringGap', 'ringWidth', 'solid', 'shade', 'lineStyle', 'dash', 'dashGap', 'lit', 'litStart', 'lineOn', 'drift', 'driftWay',
  'vanish', 'vpX', 'vpY', 'shrink', 'fan', 'blur', 'hatch', 'hatchAngle', 'hatchGap', 'hatchWidth', 'twist', 'bend', 'glow', 'split', 'cornerCut', 'cornerRound'];
const MOTION_KEYS: (keyof Settings)[] = ['duration', 'loop', 'anchor', 'echoMotion', 'echoStyle', 'echoEase', 'echoMin', 'hold', 'stagger', 'staggerOrder', 'colourMotion', 'passes', 'amount',
  'colourEase', 'colourStagger', 'ringMotion', 'hatchMotion', 'lineMotion', 'focusMotion', 'fxPasses'];
const POINTER_KEYS: (keyof Settings)[] = ['echoReact', 'echoRest', 'colourReact', 'strength', 'follow', 'grab', 'loose', 'wobble', 'stretch', 'letters', 'motionBlur', 'blurFront', 'drop', 'lean', 'echoShow'];
/** What a starting point leaves as it is. */
export const KEEP_ON_PRESET = [...MOTION_KEYS, ...POINTER_KEYS];

export const GROUPS: Group[] = [
  { id: 'colour', title: 'Colour', says: 'What the logo is drawn in.', layout: 'sections', sections: [
    { title: 'Style', controls: [
      { kind: 'select', key: 'mode', label: 'Colour style', options: [['white', 'White'], ['gradient', 'One gradient across the word'], ['letterGradient', 'The whole gradient in each letter'], ['letters', 'One colour per letter'], ['layers', 'One colour per layer'], ['layerBlend', 'Gradient from front layer to back']] },
      { kind: 'select', key: 'blend', label: 'Blending', options: [['plain', 'Plain'], ['bright', 'Bright']], show: colourOn },
      { kind: 'note', text: 'Bright keeps the in-between colours vivid, so red to green passes through yellow instead of olive.', show: s => colourOn(s) && s.blend === 'bright' }] },
    { title: 'Colours in order', show: colourOn, controls: [{ kind: 'colours' }] },
    { title: 'Gradient', show: gradOrBlend, controls: [
      { kind: 'range', key: 'angle', label: 'Angle', step: .5, unit: '°', show: isGrad, hint: '0 runs left to right. Positive tilts it upward.' },
      { kind: 'range', key: 'position', label: 'Position', step: 1, unit: '%' },
      { kind: 'range', key: 'spread', label: 'Spread', step: 1, unit: '%', show: isGrad, hint: 'Smaller squeezes all four colours together.' },
      { kind: 'select', key: 'edges', label: 'Past the ends', options: [['pad', 'Keep the end colour'], ['reflect', 'Mirror back'], ['repeat', 'Start again']] }] },
    { title: 'Where each colour sits', show: gradOrBlend, controls: [{ kind: 'stops' }] }],
    reset: { label: 'Reset colour', keys: ['mode', 'colors', 'stops', 'angle', 'position', 'spread', 'edges', 'blend'], also: { mode: 'gradient' } } },

  { id: 'echoes', title: 'Echoes', says: 'The outlines standing behind each letter.', layout: 'sections', sections: [
    { title: 'Layers', controls: [
      { kind: 'range', key: 'layers', label: 'Layers', step: 1, blend: 260, hint: 'Counts the front letter. 1 means no echoes.' },
      { kind: 'range', key: 'step', label: 'Step distance', step: .5 },
      { kind: 'range', key: 'direction', label: 'Direction', step: 1, unit: '°', hint: '0 right, 45 down and right, 90 down, 180 left, 270 up.' }] },
    { title: 'Their line', controls: [
      { kind: 'range', key: 'thickness', label: 'Line thickness', step: .1 },
      { kind: 'range', key: 'fade', label: 'Fade towards the back', step: 1, unit: '%' },
      { kind: 'range', key: 'taper', label: 'Thin towards the back', step: 1, unit: '%' }] },
    { title: 'Across the word', controls: [
      { kind: 'range', key: 'growth', label: 'Growth', step: 1, unit: '%', blend: 120, hint: 'Right: echoes build from b to v. Left: from v to b.' },
      { kind: 'select', key: 'growBy', label: 'What grows', options: [['layers', 'Number of layers'], ['step', 'Step distance']], show: s => s.growth !== 0, sub: true },
      { kind: 'range', key: 'track', label: 'Letter spacing', step: 1, hint: '0 keeps your spacing, which adjusts itself to the echoes.' }] }],
    reset: { label: 'Reset echoes', keys: ['layers', 'step', 'direction', 'thickness', 'fade', 'taper', 'growth', 'growBy', 'track'], also: { layers: 3 } } },

  { id: 'effects', title: 'Effects', says: 'What the echoes and letters become. Every one is off until chosen.', layout: 'folds',
    note: { kind: 'note', text: 'Most effects in the first two sections need echoes. Add layers in Echoes to see them.', show: s => s.layers < 2 },
    sections: [
      { title: 'What the echoes become', controls: [
        { kind: 'switch', key: 'solid', label: 'Solid sides' },
        { kind: 'range', key: 'shade', label: 'Shading towards the back', step: 1, unit: '%', show: s => s.solid, sub: true },
        { kind: 'range', key: 'drift', label: 'Verses, not copies', step: 1, unit: '%', hint: 'Each echo differs a little more from the letter in front.' },
        { kind: 'select', key: 'driftWay', label: 'Corners get', options: [['round', 'Rounder'], ['cut', 'More cut']], show: s => s.drift > 0, sub: true },
        { kind: 'range', key: 'blur', label: 'Out of focus', step: 1, unit: '%', hint: 'Echoes blur and dim towards the back.' },
        { kind: 'switch', key: 'seeThrough', label: 'See-through echoes' }] },
      { title: 'Where the echoes go', controls: [
        { kind: 'switch', key: 'vanish', label: 'Vanishing point' },
        { kind: 'range', key: 'vpX', label: 'Point, left to right', step: 1, unit: '%', show: s => s.vanish, sub: true, hint: '100 is the right edge of the word, -100 the left.' },
        { kind: 'range', key: 'vpY', label: 'Point, top to bottom', step: 1, unit: '%', show: s => s.vanish, sub: true, hint: '-100 is the top of the word, 100 the bottom.' },
        { kind: 'range', key: 'shrink', label: 'Shrink per layer', step: .5, unit: '%', show: s => s.vanish, sub: true },
        { kind: 'range', key: 'fan', label: 'Each letter its own way', step: 1, unit: '%', hint: '0: all echoes go the same way. 100: away from the centre.' },
        { kind: 'range', key: 'twist', label: 'Twist', step: .5, unit: '°' },
        { kind: 'range', key: 'bend', label: 'Bend', step: 1, unit: '%' }] },
      { title: 'Inside the letters', controls: [
        { kind: 'range', key: 'rings', label: 'Ripples inside', step: 1, blend: 200, hint: 'Number of rings. 0 is off.' },
        { kind: 'range', key: 'ringGap', label: 'Gap between rings', step: .5, show: s => s.rings > 0, sub: true },
        { kind: 'range', key: 'ringWidth', label: 'Ring thickness', step: .1, show: s => s.rings > 0, sub: true },
        { kind: 'switch', key: 'hatch', label: 'Lines inside' },
        { kind: 'range', key: 'hatchAngle', label: 'Angle of the lines', step: 1, unit: '°', show: s => s.hatch, sub: true },
        { kind: 'range', key: 'hatchGap', label: 'Spacing of the lines', step: .5, show: s => s.hatch, sub: true },
        { kind: 'range', key: 'hatchWidth', label: 'Thickness of the lines', step: .1, show: s => s.hatch, sub: true }] },
      { title: 'The line', controls: [
        { kind: 'select', key: 'lineStyle', label: 'Line style', options: [['solid', 'Solid'], ['dashes', 'Dashes'], ['dots', 'Dots']] },
        { kind: 'range', key: 'dash', label: 'Dash length', step: 1, show: s => s.lineStyle === 'dashes', sub: true },
        { kind: 'range', key: 'dashGap', label: 'Gap', step: 1, show: s => s.lineStyle !== 'solid', sub: true },
        { kind: 'range', key: 'lit', label: 'Lit length', step: 1, unit: '%', hint: 'How much of the line is drawn. A faint grey guide keeps the front letters readable.' },
        { kind: 'range', key: 'litStart', label: 'Start point', step: 1, unit: '%', show: lineOn, sub: true },
        { kind: 'select', key: 'lineOn', label: 'Applies to', options: [['all', 'Front letters and echoes'], ['echoes', 'Echoes only']], show: lineOn, sub: true }] },
      { title: 'Front letters', controls: [
        { kind: 'select', key: 'front', label: 'Front letter style', options: [['outline', 'Outline'], ['whiteOutline', 'White outline'], ['white', 'Solid white']] }] },
      { title: 'Light', controls: [
        { kind: 'range', key: 'glow', label: 'Glow', step: 1, unit: '%' },
        { kind: 'range', key: 'split', label: 'Colour split', step: 1, unit: '%' }] },
      { title: 'Letter shape', controls: [
        { kind: 'note', text: 'This changes your drawing of the front letters. 0 keeps it exactly as drawn.', show: () => true },
        { kind: 'range', key: 'cornerCut', label: 'Corner cut', step: 1 },
        { kind: 'range', key: 'cornerRound', label: 'Corner roundness', step: 1 }] }],
    reset: { label: 'Turn all effects off', keys: FX_KEYS } },

  { id: 'motion', title: 'Motion', says: 'How the logo moves by itself.', layout: 'sections', sections: [
    { title: 'Ready-made', controls: [{ kind: 'quick' }] },
    { title: 'Timing', controls: [
      { kind: 'range', key: 'duration', label: 'Loop length', step: .1, unit: 's', hint: 'Shorter is faster.' },
      { kind: 'switch', key: 'loop', label: 'Loop' },
      { kind: 'select', key: 'anchor', label: 'While it moves', options: [['centre', 'Keep the word centred'], ['left', 'Keep the b in place']] }] },
    { title: 'Echo motion', controls: [
      { kind: 'select', key: 'echoMotion', label: 'Echoes', options: [['none', 'Still'], ['breathe', 'Retract and grow'], ['grow', 'Grow out'], ['fold', 'Retract'], ['orbit', 'Turn in a circle']] },
      { kind: 'select', key: 'echoStyle', label: 'Layers move', options: [['together', 'All together'], ['sequence', 'One after another']], show: s => eMove(s) && s.echoMotion !== 'orbit', sub: true },
      { kind: 'select', key: 'echoEase', label: 'Easing', options: EASES, show: s => eMove(s) || s.lineMotion === 'draw', sub: true },
      { kind: 'range', key: 'echoMin', label: 'Smallest amount', step: 1, unit: '%', show: s => eMove(s) && s.echoMotion !== 'orbit', sub: true },
      { kind: 'range', key: 'hold', label: 'Pause at the ends', step: 1, unit: '%', show: s => eMove(s) || s.lineMotion === 'draw', sub: true },
      { kind: 'range', key: 'stagger', label: 'Delay per letter', step: .01, unit: 's', show: s => eMove(s) || s.lineMotion !== 'none', sub: true },
      { kind: 'select', key: 'staggerOrder', label: 'Letter order', options: [['ltr', 'b to v'], ['rtl', 'v to b'], ['out', 'Middle first'], ['in', 'Ends first']], show: s => eMove(s) || cMove(s) || s.lineMotion !== 'none', sub: true }] },
    { title: 'Colour motion', controls: [
      { kind: 'note', text: 'White has no colour to move. Pick another colour style first.', show: s => !colourOn(s) },
      { kind: 'select', key: 'colourMotion', label: 'Colour', options: [['none', 'Still'], ['right', 'Travel right'], ['left', 'Travel left'], ['sway', 'Sway there and back'], ['turn', 'Turn the angle'], ['stretch', 'Stretch and squeeze']], show: colourOn },
      { kind: 'range', key: 'passes', label: 'Passes per loop', step: 1, show: cMove, sub: true },
      { kind: 'range', key: 'amount', label: 'How far', step: 1, unit: '%', show: s => cMove(s) && (s.colourMotion === 'sway' || s.colourMotion === 'stretch'), sub: true },
      { kind: 'select', key: 'colourEase', label: 'Easing', options: EASES, show: cMove, sub: true },
      { kind: 'range', key: 'colourStagger', label: 'Delay per letter', step: .01, unit: 's', show: cMove, sub: true }] },
    { title: 'Effect motion', controls: [
      { kind: 'note', text: 'Ripples, lines inside and out of focus get their own motion here once they are on in Effects.', show: s => !(s.rings > 0 || s.hatch || s.blur > 0) },
      { kind: 'select', key: 'lineMotion', label: 'The line', options: [['none', 'Still'], ['draw', 'Draws itself'], ['travel', 'Travels round']] },
      { kind: 'note', text: 'A full solid line looks the same as it travels. Lower Lit length, or use dashes or dots.', show: s => s.lineMotion === 'travel' && s.lineStyle === 'solid' && s.lit === 100 },
      { kind: 'select', key: 'ringMotion', label: 'Ripples', options: [['none', 'Still'], ['in', 'Pulse from edge to centre'], ['out', 'Pulse from centre to edge']], show: s => s.rings > 0 },
      { kind: 'select', key: 'hatchMotion', label: 'Lines inside', options: [['none', 'Still'], ['forward', 'Slide forward'], ['back', 'Slide back']], show: s => s.hatch },
      { kind: 'select', key: 'focusMotion', label: 'Focus', options: [['none', 'Still'], ['travel', 'Travels from back to front']], show: s => s.blur > 0 },
      { kind: 'range', key: 'fxPasses', label: 'Passes per loop', step: 1, show: anyFx }] }],
    reset: { label: 'Reset motion', keys: MOTION_KEYS } },

  { id: 'pointer', title: 'Pointer', says: 'How the logo answers a pointer passing over it, and being grabbed.', layout: 'sections', sections: [
    { title: 'Reactions', controls: [
      { kind: 'reduced' },
      { kind: 'select', key: 'echoReact', label: 'Echoes', options: [['none', 'No reaction'], ['word', 'Hover: whole word grows'], ['letter', 'Hover: one letter grows'], ['near', 'Nearest letters grow most'], ['away', 'Echoes trail away from the pointer'], ['toward', 'Echoes reach for the pointer'], ['vanish', 'Vanishing point follows the pointer']] },
      { kind: 'note', text: 'Turn on Vanishing point in Effects to use this.', show: s => s.echoReact === 'vanish' && !s.vanish },
      { kind: 'range', key: 'echoRest', label: 'Echoes at rest', step: 1, unit: '%', show: s => ['word', 'letter', 'near'].includes(s.echoReact), sub: true },
      { kind: 'select', key: 'colourReact', label: 'Colour', options: [['none', 'No reaction'], ['follow', 'Gradient follows the pointer'], ['turn', 'Gradient turns to the pointer']], show: colourOn },
      { kind: 'range', key: 'strength', label: 'Strength', step: 1, unit: '%', show: s => ['away', 'toward', 'vanish'].includes(s.echoReact) || (colourOn(s) && s.colourReact !== 'none') },
      { kind: 'range', key: 'follow', label: 'Follow speed', step: 1, unit: '%', show: s => s.echoReact !== 'none' || (colourOn(s) && s.colourReact !== 'none') }] },
    { title: 'Grab and wiggle', controls: [
      { kind: 'switch', key: 'grab', label: 'Grab', hint: 'Press and hold the logo to move it.' },
      { kind: 'note', text: 'Only the front letters will move. Add layers in Echoes to give them a tail.', show: s => s.grab && s.layers < 2 },
      { kind: 'wiggle', show: grab },
      { kind: 'select', key: 'echoShow', label: 'Echoes show', options: [['always', 'Always'], ['held', 'Only while grabbed']], show: grab, sub: true },
      { kind: 'range', key: 'loose', label: 'Tail looseness', step: 1, unit: '%', show: grab, sub: true, hint: 'How late each deeper echo follows. 0 is rigid, 100 is a long whip.' },
      { kind: 'range', key: 'wobble', label: 'Wobble', step: 1, unit: '%', show: grab, sub: true, hint: 'How many swings before it settles. 100 is jelly.' },
      { kind: 'range', key: 'stretch', label: 'Stretch with speed', step: 1, unit: '%', show: grab, sub: true },
      { kind: 'select', key: 'letters', label: 'Letters move', options: [['together', 'All together'], ['wave', 'One after another, from the one you grab']], show: grab, sub: true },
      { kind: 'range', key: 'motionBlur', label: 'Motion blur', step: 1, unit: '%', show: grab, sub: true },
      { kind: 'switch', key: 'blurFront', label: 'Blur the front letters too', show: grab, sub: true },
      { kind: 'range', key: 'lean', label: 'Lean into the movement', step: 1, unit: '%', show: grab, sub: true },
      { kind: 'select', key: 'drop', label: 'When let go', options: [['home', 'Spring home'], ['stay', 'Stay where dropped']], show: grab, sub: true },
      { kind: 'note', text: 'Double-click the logo or press Escape to send it home.', show: s => s.grab && s.drop === 'stay' }] }],
    reset: { label: 'Reset pointer', keys: POINTER_KEYS } }
];

/** The settings a section sets. */
export function keysOf(section: Section): (keyof Settings)[] {
  return section.controls.flatMap(c => 'key' in c ? [c.key] : c.kind === 'colours' ? ['colors'] : c.kind === 'stops' ? ['stops'] : []);
}
/** How many of a section's settings differ from the defaults. */
export function changed(section: Section, s: Settings) {
  return keysOf(section).filter(k => JSON.stringify(s[k]) !== JSON.stringify(DEFAULTS[k])).length;
}
