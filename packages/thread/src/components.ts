import { z } from 'zod'
import type { Control } from './item.ts'

/** One of a list, under the title a viewer shows it by and what it does; the first is the default. */
const pick = <const Options extends readonly [string, ...string[]]>(title: string, says: string, ...options: Options) => ({ value: options[0] as Options[number], control: z.enum(options).meta({ title, description: says }) })

/** A number in a range with a step, under the title a viewer shows it by and what it does. */
const range = (title: string, says: string, value: number, min: number, max: number, step: number) => ({ value, control: z.number().min(min).max(max).multipleOf(step).meta({ title, description: says }) })

const orientation = pick('Orientation', 'Lays its parts out in a row or in a column.', 'horizontal', 'vertical')
const align = pick('Align', 'Which side of the chat it sits on: the start for the other person, the end for you.', 'start', 'end')

type Choice = { readonly value: string | number; readonly control: Control }

export interface Component {
  readonly name: string
  readonly group: 'Actions' | 'Inputs' | 'Layout' | 'Navigation' | 'Overlays' | 'Feedback' | 'Data' | 'Chat'
  readonly says: string
  /** What its demo lets a viewer change, by the name the demo takes it under. */
  readonly choices?: Readonly<Record<string, Choice>>
}

/** The components in `ui/`, by file name, in the order a viewer lists them. Each has a demo of the same name in `demos/`. */
export const COMPONENTS = {
  button: { name: 'Button', group: 'Actions', says: 'Something to press, in six looks and one size.' },
  'button-group': { name: 'Button group', group: 'Actions', says: 'Buttons joined edge to edge into one control.', choices: { orientation } },
  toggle: { name: 'Toggle', group: 'Actions', says: 'A button that stays on or off.' },
  'toggle-group': { name: 'Toggle group', group: 'Actions', says: 'A row of toggles where one or several stay on.' },

  input: { name: 'Input', group: 'Inputs', says: 'One line to type in.' },
  textarea: { name: 'Textarea', group: 'Inputs', says: 'Several lines to type in; it grows with its words.' },
  'input-group': { name: 'Input group', group: 'Inputs', says: 'An input with icons, words or buttons inside its frame.' },
  'input-otp': { name: 'Input OTP', group: 'Inputs', says: 'A one-time code, one box per character.' },
  field: { name: 'Field', group: 'Inputs', says: 'A control with its label, description and error.' },
  label: { name: 'Label', group: 'Inputs', says: 'The name of a control; pressing it reaches the control.' },
  checkbox: { name: 'Checkbox', group: 'Inputs', says: 'A box to tick: on or off.' },
  'radio-group': { name: 'Radio group', group: 'Inputs', says: 'One choice from a short list, all in view.' },
  switch: { name: 'Switch', group: 'Inputs', says: 'On or off, taking effect at once.' },
  slider: { name: 'Slider', group: 'Inputs', says: 'Drag a thumb to pick a number, or two for a range.' },
  select: { name: 'Select', group: 'Inputs', says: 'One of a list, opened from a button.' },
  'native-select': { name: 'Native select', group: 'Inputs', says: 'One of a list, opened as the device’s own list.' },
  combobox: { name: 'Combobox', group: 'Inputs', says: 'One or several of a list, found by typing.' },
  calendar: { name: 'Calendar', group: 'Inputs', says: 'A month of days to pick one, several or a range.' },

  card: { name: 'Card', group: 'Layout', says: 'A framed block with a header, content and a footer.' },
  separator: { name: 'Separator', group: 'Layout', says: 'A thin line between things, across or upright.' },
  'aspect-ratio': { name: 'Aspect ratio', group: 'Layout', says: 'Holds a box at a fixed shape, whatever its width.' },
  resizable: { name: 'Resizable', group: 'Layout', says: 'Panels that share a space, resized by dragging a handle.', choices: { orientation } },
  'scroll-area': { name: 'Scroll area', group: 'Layout', says: 'A box that scrolls its contents behind a thin bar.' },
  collapsible: { name: 'Collapsible', group: 'Layout', says: 'A section that folds away behind a button.' },
  accordion: { name: 'Accordion', group: 'Layout', says: 'A stack of headings that each open a section below.' },
  item: { name: 'Item', group: 'Layout', says: 'A row with a picture, a title, a line and actions.', choices: { size: pick('Size', 'How tall the row is and how much room it leaves around its parts.', 'default', 'sm', 'xs') } },
  direction: { name: 'Direction', group: 'Layout', says: 'Tells components which way the words read.', choices: { dir: pick('Direction', 'Which way the words read: left to right, or right to left.', 'ltr', 'rtl') } },

  tabs: { name: 'Tabs', group: 'Navigation', says: 'Switches between views that share one place.', choices: { orientation } },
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
  badge: { name: 'Badge', group: 'Data', says: 'A small label for a status, a count or a category.' },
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
} as const satisfies Record<string, Component>

export type ComponentName = keyof typeof COMPONENTS

/** What a component's demo is given: each of its choices at its current value. */
export type ChoicesOf<Name extends ComponentName> = (typeof COMPONENTS)[Name] extends { choices: infer Choices }
  ? { readonly [Key in keyof Choices]: Choices[Key] extends { value: infer Value } ? Value : never }
  : object
