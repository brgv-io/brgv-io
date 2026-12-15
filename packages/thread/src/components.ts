import { z } from 'zod'
import type { Control } from '@brgv/item'
import { motion } from './tokens.ts'

/** One of a list, under the title a viewer shows it by and what it does; the first is the default. */
const pick = <const Options extends readonly [string, ...string[]]>(title: string, says: string, ...options: Options) => ({ value: options[0] as Options[number], control: z.enum(options).meta({ title, description: says }) })

/** A number in a range with a step, under the title a viewer shows it by and what it does. */
const range = (title: string, says: string, value: number, min: number, max: number, step: number) => ({ value, control: z.number().min(min).max(max).multipleOf(step).meta({ title, description: says }) })

const orientation = pick('Orientation', 'Lays its parts out in a row or in a column.', 'horizontal', 'vertical')
const tone = pick('Tone', 'The tag’s colour: white, or one of the four letter colours.', 'white', 'blue', 'red', 'green', 'violet')

const align = pick('Align', 'Which side of the chat it sits on: the start for the other person, the end for you.', 'start', 'end')

/** A motion demo's choices about the echoes, each a prop of `Arrive` and of `Trail`. They start at the design system's
 * values (`feel` in `lib/echo.ts`, which this file must not reach: a test holds the two together). */
const echoes = {
  echoes: range('Echoes', 'How many outlines trail it; 0 for none.', 3, 0, 6, 1),
  spacing: range('Apart (echo steps)', `How far apart they trail while it moves, in steps of ${motion.distance['echo-step']}.`, 1.6, 0.4, 4, 0.2),
  taper: range('Taper', 'How much thinner the last outline is than the first: 0 the same, 1 down to nothing.', 0.5, 0, 1, 0.1),
  blur: range('Blur (px)', 'How far out of focus the last outline is.', 1, 0, 4, 0.5),
  line: range('Outline (px)', "How wide the outlines are. Without it they are as wide as the thing's own border, or 2 if it has none.", 2, 0.5, 6, 0.5),
  colour: pick('Colour', "Its own is its border's colour, or the quiet grey if it has none.", 'its own', 'grey', 'white', 'blue'),
}
/** A time token as a number of ms. */
const time = (name: keyof typeof motion.time) => parseFloat(motion.time[name])

type Choice = { readonly value: string | number; readonly control: Control }

export interface Component {
  readonly name: string
  readonly group: 'Actions' | 'Inputs' | 'Layout' | 'Navigation' | 'Overlays' | 'Feedback' | 'Data' | 'Chat' | 'Motion'
  readonly says: string
  /** What its demo lets a viewer change, by the name the demo takes it under. */
  readonly choices?: Readonly<Record<string, Choice>>
}

/** The components in `ui/`, by file name, in the order a viewer lists them. Each has a demo of the same name in `demos/`. */
export const COMPONENTS = {
  button: { name: 'Button', group: 'Actions', says: 'Something to press, in six looks and one size.' },
  'button-group': { name: 'Button group', group: 'Actions', says: 'Buttons joined edge to edge into one control.', choices: { orientation } },
  toggle: { name: 'Toggle', group: 'Actions', says: 'A button that stays on or off.', choices: { variant: pick('Variant', 'How it looks: plain, or with a border.', 'default', 'outline'), size: pick('Size', 'Default for words, icon for a square with only an icon.', 'default', 'icon') } },
  'toggle-group': { name: 'Toggle group', group: 'Actions', says: 'A row of toggles where one or several stay on.' },

  input: { name: 'Input', group: 'Inputs', says: 'One line to type in.' },
  textarea: { name: 'Textarea', group: 'Inputs', says: 'Several lines to type in; it grows with its words.' },
  'input-group': { name: 'Input group', group: 'Inputs', says: 'An input with icons, words or buttons inside its frame.' },
  'input-otp': { name: 'Input OTP', group: 'Inputs', says: 'A one-time code, one box per character.' },
  field: { name: 'Field', group: 'Inputs', says: 'A control with its label, description and error.' },
  label: { name: 'Label', group: 'Inputs', says: 'The name of a control; pressing it reaches the control.' },
  checkbox: { name: 'Checkbox', group: 'Inputs', says: 'A box to tick: on or off.' },
  'radio-group': { name: 'Radio group', group: 'Inputs', says: 'One choice from a short list, all in view.' },
  switch: { name: 'Switch', group: 'Inputs', says: 'On or off, taking effect at once: a blue pill whose white thumb is tapped or dragged across, landing with a bump and trailing three echoes.' },
  slider: { name: 'Slider', group: 'Inputs', says: 'A white pill that fills as it is dragged, its name above and its value riding the fill; two thumbs for a range.' },
  controls: { name: 'Controls', group: 'Inputs', says: 'A row for each thing that can be changed in an item, drawn from its controls: sliders, lists and colours.' },
  select: { name: 'Select', group: 'Inputs', says: 'One of a list: the button grows into the list, trailing a blue blur, and a blue dot marks the one chosen.' },
  'native-select': { name: 'Native select', group: 'Inputs', says: 'One of a list, opened as the device’s own list.' },
  combobox: { name: 'Combobox', group: 'Inputs', says: 'One or several of a list, found by typing.' },
  calendar: { name: 'Calendar', group: 'Inputs', says: 'A month of days to pick one, several or a range.' },

  workbench: { name: 'Workbench', group: 'Layout', says: 'A page to look at one thing and change it: the thing in a frame, its controls beside it.', choices: { side: pick('Side', 'Which side the frame stands on, on a large screen.', 'left', 'right') } },
  card: {
    name: 'Card',
    group: 'Layout',
    says: 'One framed body: a label, a title, words and actions, grouped by space alone, in the forms the study settled on.',
    choices: {
      surface: pick('Surface', 'The black page inside a quiet edge, or ink: white with black words, for the one card that matters most.', 'ground', 'ink'),
      tone: pick('Tone', 'An edge, label and mark in one of the four letter colours, or none.', 'none', 'blue', 'red', 'green', 'violet'),
      size: pick('Size', 'Default, or small for a card inside a list.', 'default', 'sm'),
      echo: pick('Echo', 'Outlines trail it when it is pressed, in the colour of its use.', 'off', 'on'),
      spotlight: pick('Spotlight', 'Its edge lights up nearest the pointer or finger.', 'off', 'on'),
      stack: pick('Stack', 'Three outlines behind it, for a card that stands for a group; they fan out on hover.', 'off', 'on'),
      converge: pick('Converge', 'On first sight, outlines close in to become its edge. Change a control to see it again.', 'off', 'on'),
    },
  },
  separator: { name: 'Separator', group: 'Layout', says: 'A thin line between things, across or upright.' },
  'aspect-ratio': { name: 'Aspect ratio', group: 'Layout', says: 'Holds a box at a fixed shape, whatever its width.' },
  resizable: { name: 'Resizable', group: 'Layout', says: 'Panels that share a space, resized by dragging a handle.', choices: { orientation } },
  'scroll-area': {
    name: 'Scroll area',
    group: 'Layout',
    says: 'A box that scrolls its contents behind a thin bar, its thumb drawn as the logo is.',
    choices: {
      thumb: pick('Thumb', "What fills the thumb's outline: hatch lines as in the logo, the whole blend, or nothing.", 'hatched', 'filled', 'outlined'),
      blend: pick('Blend', 'Along the bar, the thumb shows the colours of where it is; fixed, it keeps the whole blend wherever it goes.', 'along', 'fixed'),
      glow: pick('Glow', 'A soft glow of the outline, as the logo has.', 'on', 'off'),
      echoes: range('Echoes', 'How many outlines trail the thumb while it moves.', 5, 0, 5, 1),
      taper: pick('Echoes further back', "Tapered: each is thinner and softer, as the menu's. Even: all keep the thumb's line.", 'tapered', 'even'),
      thickness: range('Thickness (px)', "The bar's thickness.", 12, 6, 24, 2),
      line: range('Outline (px)', "The thumb's outline.", 2, 0.5, 3, 0.5),
    },
  },
  'metal-card': {
    name: 'Metal card',
    group: 'Layout',
    says: 'A card of smooth metal, square, portrait or landscape; hovered or focused, its edge runs with the logo’s blend.',
    choices: {
      shape: pick('Shape', 'Square, or upright or on its side in the proportions of a bank card.', 'portrait', 'square', 'landscape'),
      turn: range('Turn (ms)', 'How long the blend takes to run once round the edge.', 2400, 600, 8000, 100),
      line: range('Edge (px)', 'How wide the lit edge is.', 1.5, 0.5, 4, 0.5),
      glow: pick('Glow', 'A soft glow of the blend behind the card while it is lit.', 'on', 'off'),
    },
  },
  collapsible: { name: 'Collapsible', group: 'Layout', says: 'A section that folds away behind a button.' },
  accordion: { name: 'Accordion', group: 'Layout', says: 'A stack of headings that each open a section below.' },
  item: { name: 'Item', group: 'Layout', says: 'A row with a picture, a title, a line and actions.', choices: { size: pick('Size', 'How tall the row is and how much room it leaves around its parts.', 'default', 'sm', 'xs') } },
  direction: { name: 'Direction', group: 'Layout', says: 'Tells components which way the words read.', choices: { dir: pick('Direction', 'Which way the words read: left to right, or right to left.', 'ltr', 'rtl') } },

  tabs: { name: 'Tabs', group: 'Navigation', says: 'Switches between views that share one place.', choices: { orientation } },
  stepper: { name: 'Stepper', group: 'Navigation', says: 'The steps a thing is made in, in order: press one to go to it, or go one back or on.', choices: { size: pick('Size', 'Default for a page’s own steps; small for the steps of one part inside a step.', 'default', 'sm') } },
  breadcrumb: { name: 'Breadcrumb', group: 'Navigation', says: 'A trail of links showing where this page sits.' },
  pagination: { name: 'Pagination', group: 'Navigation', says: 'Links for moving between the pages of a long list.' },
  'navigation-menu': { name: 'Navigation menu', group: 'Navigation', says: 'A bar of links, some opening a panel of more links.' },
  menubar: { name: 'Menubar', group: 'Navigation', says: 'A row of menus, like the one along the top of a desktop app.' },
  sidebar: { name: 'Sidebar', group: 'Navigation', says: 'A column of navigation down one side of the screen.' },
  command: { name: 'Command', group: 'Navigation', says: 'A search box over a list of commands, driven by the keyboard.' },
  'wheel-menu': { name: 'Wheel menu', group: 'Navigation', says: 'A bar of icons whose levels open as turning wheels; closed, it keeps the level you are in.' },

  dialog: { name: 'Dialog', group: 'Overlays', says: 'A window over the page that waits for an answer.' },
  'alert-dialog': { name: 'Alert dialog', group: 'Overlays', says: 'A window that stops you until you answer yes or no.' },
  sheet: { name: 'Sheet', group: 'Overlays', says: 'A panel that slides in from an edge of the screen.' },
  drawer: { name: 'Drawer', group: 'Overlays', says: 'A panel you can drag in and out, made for phones.' },
  popover: { name: 'Popover', group: 'Overlays', says: 'A small box that opens beside the button you press.' },
  'hover-card': { name: 'Hover card', group: 'Overlays', says: 'A preview card that shows when you point at a link.' },
  tooltip: { name: 'Tooltip', group: 'Overlays', says: 'A short label that shows when you point at a control.' },
  'dropdown-menu': { name: 'Dropdown menu', group: 'Overlays', says: 'A menu that opens from a button.' },
  'context-menu': { name: 'Context menu', group: 'Overlays', says: 'A menu that opens where you right-click or long-press.' },

  alert: { name: 'Alert', group: 'Feedback', says: 'A boxed note in the page: something happened, or went wrong.' },
  sonner: { name: 'Sonner', group: 'Feedback', says: 'A toast: a short message that slides in at the edge, then leaves.' },
  progress: { name: 'Progress', group: 'Feedback', says: 'A thin bar that fills as a task gets done.', choices: { value: range('Value (%)', 'How much of the task is done, from empty to full.', 60, 0, 100, 5) } },
  spinner: { name: 'Spinner', group: 'Feedback', says: 'A turning ring that says: wait, something is loading.' },
  skeleton: { name: 'Skeleton', group: 'Feedback', says: 'Grey shapes that hold the place of content still loading.' },
  empty: { name: 'Empty', group: 'Feedback', says: 'What a place shows when there is nothing in it yet.' },

  table: { name: 'Table', group: 'Data', says: 'Rows and columns of figures, with a header, a footer and a caption.' },
  chart: { name: 'Chart', group: 'Data', says: 'Figures drawn as bars, lines, areas and a donut, in the chart colours.' },
  avatar: { name: 'Avatar', group: 'Data', says: 'A small round picture or two letters standing for a person.' },
  badge: { name: 'Badge', group: 'Data', says: 'A small label for a status, a count or a category.', choices: { tone } },
  kbd: { name: 'Kbd', group: 'Data', says: 'A key on the keyboard, shown in a line of text or a control.' },
  carousel: { name: 'Carousel', group: 'Data', says: 'A row of slides seen one or a few at a time, moved by buttons or drag.', choices: { orientation } },

  message: { name: 'Message', group: 'Chat', says: 'One turn in a chat: avatar, header, bubbles and footer.', choices: { align } },
  'message-scroller': { name: 'Message scroller', group: 'Chat', says: 'A chat’s scrolling box, with a button back to the newest message.' },
  bubble: { name: 'Bubble', group: 'Chat', says: 'A chat bubble, in seven looks, on either side.', choices: { align } },
  attachment: { name: 'Attachment', group: 'Chat', says: 'A file in a chat: picture or icon, name, state and actions.' },
  marker: { name: 'Marker', group: 'Chat', says: 'A quiet line between messages: a date, an event, a status.' },
  trace: { name: 'Trace', group: 'Chat', says: 'The steps an agent took, line by line, some opening for more.' },
  questionnaire: { name: 'Questionnaire', group: 'Chat', says: 'Questions asked one at a time, by choice or by typing.' },
  'code-block': { name: 'Code block', group: 'Chat', says: 'Code in a frame, coloured, with a title and a copy button.' },

  arrive: {
    name: 'Arrive',
    group: 'Motion',
    says: 'Brings a thing in from the side it comes from, trailing echoes that merge into it.',
    choices: {
      from: pick('From', 'The side it comes from, which is the side its echoes trail on.', 'bottom', 'left', 'top', 'right'),
      distance: range('Travel (px)', 'How far it travels.', parseFloat(motion.distance.travel), 0, 240, 4),
      time: range('Travel time (ms)', 'How long it travels.', time('arrive'), 100, 2000, 10),
      ease: pick('Easing', "How it travels: easing out, the brand's arrival; easing in and out; or at an even pace.", 'out', 'in and out', 'even'),
      delay: range('Wait (ms)', 'How long it waits before it starts.', 0, 0, 1000, 50),
      fade: pick('Fade', 'Whether it fades in as it travels. As built, one by itself does not and those in a Stagger do.', 'as built', 'on', 'off'),
      gap: range('Stagger (ms)', 'In a Stagger, how long after the one before each takes its turn.', time('stagger'), 0, 600, 10),
      settle: range('Merged by (ms)', 'When its last echo has merged into it, from its start; never before it has arrived.', time('settle'), 200, 3000, 10),
      ...echoes,
    },
  },
  trail: {
    name: 'Trail',
    group: 'Motion',
    says: 'Gives a thing echoes while it is moved about; they merge into it when it stops.',
    choices: {
      ...echoes,
      settle: range('Merged by (ms)', 'How long after it stops its last echo has merged into it.', time('settle'), 200, 3000, 10),
    },
  },
  /* Its controls start at the settled look (`CURSOR` in `lib/cursor.ts`, which this file must not reach: a test holds
   * the two together). Each is a prop of `Cursor`. */
  cursor: {
    name: 'Cursor',
    group: 'Motion',
    says: 'brgv’s cursor over everything inside it: a dot with a comet tail, a blue I-beam over words, a blue ring around anything to press.',
    choices: {
      dot: range('Dot (px)', 'How wide the dot is.', 8, 2, 16, 1),
      colour: pick('Dot colour', 'The dot’s colour: white, the quiet grey, or a letter colour.', 'white', 'grey', 'blue', 'red', 'green', 'violet'),
      overWhite: pick('Over white', 'What a white or grey dot does over something white, like an ink card or the white pill: turns black there, keeps a thin black edge everywhere, or nothing.', 'turns dark', 'dark edge', 'nothing'),
      echoes: range('Echoes', 'How many echoes are in the tail while it moves; 0 for none.', 8, 0, 16, 1),
      trail: pick('Trail', 'Along its own path, like a comet; or each echo on a spring behind the one before, like the logo.', 'comet', 'springs'),
      drawn: pick('Echoes drawn as', 'Filled dots, or outlines like the logo’s.', 'filled', 'outlines'),
      length: range('Echo apart (ms)', 'How far behind the one before each echo is along the path.', 11, 4, 60, 1),
      taper: range('Taper', 'How much smaller each echo is than the one before, as a share of the dot.', 0.12, 0, 0.2, 0.01),
      fade: range('Fade', 'How much fainter the last echo is than the first: 0 none, 1 down to nothing.', 0.8, 0, 1, 0.05),
      echoColour: pick('Echo colour', 'The dot’s own, the quiet grey, blue, or the four letter colours in the name’s order.', "the dot's", 'grey', 'blue', 'letters'),
      caret: pick('I-beam height', 'As tall as the line it is over, or always 20 px.', 'the line', 'fixed'),
      caps: range('I-beam caps (px)', 'How wide the caps at each end of the I-beam are.', 8, 0, 14, 1),
      selection: pick('Selection', 'Selected words in the brand’s blue, or as the system shows them.', 'blue', 'system'),
      ring: pick('Ring colour', 'Blue, the colour of focus; or white, the colour of a button’s own hover.', 'blue', 'white'),
      gap: range('Ring gap (px)', 'How far off the edge of what it wraps the ring stands.', 3, 0, 10, 0.5),
      line: range('Ring line (px)', 'How wide the ring’s line is.', 1.5, 0.5, 4, 0.5),
      shape: pick('Ring shape', 'A pill around everything, a circle around an icon; or with the corners of what it wraps.', 'pill', 'its own'),
      arrives: pick('Ring arrives', 'Growing out of the dot, fading in where it stands, or there at once.', 'from the dot', 'fading in', 'at once'),
      dotOnRing: pick('Dot on a ring', 'Whether the dot hides or stays while the ring wraps something.', 'hides', 'stays'),
      press: pick('On press', 'What pressing does to the ring.', 'tightens', 'fills', 'nothing'),
    },
  },
} as const satisfies Record<string, Component>

export type ComponentName = keyof typeof COMPONENTS

/** What a component's demo is given: each of its choices at its current value. */
export type ChoicesOf<Name extends ComponentName> = (typeof COMPONENTS)[Name] extends { choices: infer Choices }
  ? { readonly [Key in keyof Choices]: Choices[Key] extends { value: infer Value } ? Value : never }
  : object
