/** How the components take the brand: four rules every component keeps. Each names the test that fails when a
 * component breaks it, and its demo in `demos/rules/` sets the way before the rule beside brgv's. */

export interface DesignRule {
  readonly name: string
  /** The rule, in one sentence. */
  readonly says: string
  readonly why: string
  /** Where it does not apply, so nobody "fixes" them. */
  readonly exceptions: readonly string[]
  /** The design tokens it reads, as CSS variables. */
  readonly tokens: readonly string[]
  /** The test that fails when a component breaks it, from the repository's root. */
  readonly guard: string
}

export const RULES = {
  'blue-is-state': {
    name: 'Blue is the one colour of state',
    says: 'Focus is a thin blue edge at full strength, and whatever is chosen is filled blue with black words.',
    why: 'A faded grey halo for focus and a white or grey fill for a choice make state look like any other surface. brgv has one colour for "this one": the blue of the wheel menu\'s lens. Focus is as thin as that lens, 1 px outside a control\'s own border, which also turns blue, or 2 px where there is no border. A choice that is a whole card is outlined in blue, not filled; inside a hierarchy the way to the chosen thing is blue words in semibold, unfilled.',
    exceptions: [
      'Pointing stays grey: hover, and the highlighted row of a menu or command list.',
      'A value stays white: progress and a slider\'s range are amounts, not states.',
    ],
    tokens: ['--ring', '--selected', '--selected-foreground', '--sidebar-ring', '--sidebar-primary'],
    guard: 'packages/thread/test/state.test.mjs',
  },
  arrival: {
    name: 'Arrival',
    says: 'A layer that takes over part of the screen travels in from the side it comes from and smears as it goes: a streak in its own colour that draws in as it stops.',
    why: 'This is the brand\'s Echo feel (documentation/08-motion.md). Echoes mark motion, so nothing wears one at rest. The echo is one smear, the same for every component (lib/echo.ts, the echo study of 2026-12-15). It is the colour of what it echoes: the wheel menu\'s lens is blue, so its smear is; a dialog smears in its edge\'s colour, as anything only outlined does. The brand keeps one moment per page, so only a layer gets an arrival: a dialog rises by --travel, a sheet comes from past its own edge, the wheel menu comes from the left. Quick answers to a press only fade, in --time-quick, with no zoom and no travel. Use useArrive, or arrive, from lib/arrive.ts.',
    exceptions: [
      'A drawer keeps its own slide, which follows the finger.',
      'Under reduced motion nothing travels or trails.',
      'A sheet\'s smear trails off the screen, so a sheet reads as a plain slide.',
      'A select\'s button grows into its list and folds back: a shape that grows smears on its own face, behind its moving edge (the select study).',
    ],
    tokens: ['--time-arrive', '--time-stagger', '--time-chase', '--time-quick', '--ease-out', '--travel', '--muted-foreground'],
    guard: 'packages/thread/test/motion.test.mjs',
  },
  'one-muted': {
    name: 'One Muted',
    says: 'Quiet words and icons take the brand\'s one quiet grey, never a faded copy of another colour.',
    why: 'Quiet words made by fading white, grey or red to 60, 70, 80 or 90 per cent each come out a different grey on black. With one Muted, quiet reads the same everywhere. Red words are red at full strength. The one fade is half strength, for what cannot be used yet: a disabled control, a step still waiting, a file still uploading.',
    exceptions: [
      'On a blue fill, quiet words are black, since grey on blue cannot be read.',
      'Surfaces and lines may still be tints: a hover wash, an input\'s ground, a chart\'s grid.',
    ],
    tokens: ['--muted-foreground', '--destructive'],
    guard: 'packages/thread/test/muted.test.mjs',
  },
  'reading-left': {
    name: 'Reading text starts at the left',
    says: 'Words people read start at the left, at every width and in every size of dialog, drawer and empty state.',
    why: 'Centred lines each start somewhere else, so the eye hunts for the next one; at the left every line starts where the eye goes back to. The study moved the wheel menu card\'s words left, and every component followed. An empty message lines up with the words of the rows it stands in for. Lines wrap pretty, never balanced, which evens lines for a centred heading.',
    exceptions: [
      'A label inside a shape centres on it: a button\'s words, a wheel menu entry, a day and a week number in the calendar, a separator\'s label between its lines.',
    ],
    tokens: [],
    guard: 'packages/thread/test/align.test.mjs',
  },
} as const satisfies Record<string, DesignRule>

export type RuleName = keyof typeof RULES
