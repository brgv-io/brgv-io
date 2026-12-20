/* Elements in progress (W-036): an element an agent is building for the kit. The agent registers it with a name and
   one line, then sends its code and its controls as it builds, and the lab shows it live. The agent sees what it
   built by asking for a still: the server's one renderer draws the latest code and answers with the picture. The
   server keeps only the latest code sent. Nothing is deleted.

   Made elements (W-047): Bhargav approves an element's build on its page, and that build's code and controls are kept
   as the made element, whole, for good. Agents may still send newer builds, which are in progress until he approves
   one of them in its turn: the approved build stays made meanwhile. An approval is never changed or taken back; a
   newer one takes its place as the made build. Only an element that is made can be built from in a world.

   Saved versions: a name for an element at one set of control values, in one look. Bhargav sets an element's
   controls on its page and saves them under a name, such as Wide floor. A saved version holds values only, never
   code, so it follows the element's code as that changes. An element of the kit can have them too. */
import { z } from 'zod'
import { ELEMENT_ID, SOME_WORDS, worldIdFrom } from '@brgv/world'
import { Label, When, answers, fn } from './function.ts'
import { Picture } from './pictures.ts'
import { Numbers } from './stills.ts'

/** The most an element's name, its one line and its code may hold, and the most controls it may have. */
export const ELEMENT_NAME_MOST = 60
export const ELEMENT_SAYS_MOST = 160
export const CODE_MOST = 64 * 1024
export const CONTROLS_MOST = 24

/** The id an element gets from its name: "Test block" gives `test-block`. */
export const elementIdFrom = (name: string): string => worldIdFrom(name)

export const ElementId = z.string()
  .regex(ELEMENT_ID, { error: 'must be an element\'s id: lower case words and dashes, such as test-block.' })
  .meta({ description: "The element's id, such as test-block: made from its name when it is registered, and never changed." })

const name = z.string().trim().min(1).max(ELEMENT_NAME_MOST).regex(SOME_WORDS, { error: 'must not be empty.' }).meta({ description: 'What the element is called, such as Test block.' })
const says = z.string().trim().min(1).max(ELEMENT_SAYS_MOST).regex(/^[^\r\n]+$/, { error: 'must be one line.' }).meta({ description: 'One line on what the element is.' })
/** An element's name and its one line, as a plan names an element too (`./plans.ts`). */
export { name as ElementName, says as ElementSays }
const title = z.string().trim().min(1).max(40).meta({ description: 'What the control is shown by, such as Height.' })
const controlSays = z.string().trim().min(1).max(200).meta({ description: 'What the control does, in one or two sentences.' })

/** A control that is a number in a range with a step. */
export const Range = z.strictObject({
  title,
  says: controlSays,
  value: z.number().meta({ description: 'The value it starts at.' }),
  min: z.number().meta({ description: 'The least it can be.' }),
  max: z.number().meta({ description: 'The most it can be.' }),
  step: z.number().positive().meta({ description: 'How far one step moves it.' }),
}).refine(range => range.min <= range.value && range.value <= range.max, { error: 'must start at a value from its least to its most.' })
  .meta({ title: 'Range', description: 'A number in a range with a step.' })
export type Range = z.infer<typeof Range>

/** A control that is one of a list. The first option is the one it starts at. */
export const Pick = z.strictObject({
  title,
  says: controlSays,
  options: z.array(z.string().min(1).max(40)).min(2).max(24).refine(options => new Set(options).size === options.length, { error: 'must not offer a value twice.' })
    .meta({ description: 'The values, in the order they are shown. The first is the one it starts at. A list of thread colour roles is shown as colours.' }),
}).meta({ title: 'Pick', description: 'One of a list.' })
export type Pick = z.infer<typeof Pick>

/** A control's name in the element's code: the key its value comes under. */
export const CONTROL_KEY = /^[a-z][a-zA-Z0-9]*$/

/** An element's controls, by the name each one's value is given to the element's code under. */
export const ElementControls = z.record(z.string().regex(CONTROL_KEY, { error: 'must be a control\'s name in the code, such as height.' }), z.union([Range, Pick]))
  .refine(controls => Object.keys(controls).length <= CONTROLS_MOST, { error: `must hold at most ${CONTROLS_MOST} controls.` })
  .meta({ title: 'Element controls', description: 'The controls an element has, by name: each a range ({ title, says, value, min, max, step }) or a pick ({ title, says, options }).' })
export type ElementControls = z.infer<typeof ElementControls>

/** A value for each control, by the control's name: what the element's code draws from. */
export const ElementValues = z.record(z.string().regex(CONTROL_KEY, { error: 'must be a control\'s name in the code, such as height.' }), z.union([z.number(), z.string().max(40)]))
  .meta({ title: 'Element values', description: 'A value for a control, by the control\'s name: a number for a range, one of its options for a pick.' })
export type ElementValues = z.infer<typeof ElementValues>

/** A value for every control: the one given, held to its control, and the value the control starts at where none is
 * given. Or why a given value cannot be taken: no control has its name, or the control does not take it. */
export function valuesOf(controls: ElementControls, given: ElementValues = {}): { readonly ok: true; readonly values: ElementValues } | { readonly ok: false; readonly problems: string[] } {
  const names = Object.keys(controls)
  const problems = Object.keys(given).filter(name => !Object.hasOwn(controls, name)).map(name => `The element has no control "${name}": ${names.length ? `its controls are ${names.join(', ')}` : 'it has no controls'}.`)
  const values: Record<string, number | string> = {}
  for (const [name, control] of Object.entries(controls)) {
    const value = Object.hasOwn(given, name) ? given[name]! : 'options' in control ? control.options[0]! : control.value
    if ('options' in control) {
      if (typeof value !== 'string' || !control.options.includes(value)) problems.push(`The control "${name}" takes one of ${control.options.join(', ')}, not ${JSON.stringify(value)}.`)
    } else if (typeof value !== 'number' || !Number.isFinite(value) || value < control.min || value > control.max) problems.push(`The control "${name}" takes a number from ${control.min} to ${control.max}, not ${JSON.stringify(value)}.`)
    values[name] = value
  }
  return problems.length ? { ok: false, problems } : { ok: true, values }
}

/** The look an element is drawn in: one of loom's families, with values for its own controls (W-039). Which families
 * there are, and what each takes, is loom's: the server holds a look to them. */
export const ElementLook = z.strictObject({
  family: z.string().regex(ELEMENT_ID, { error: 'must be a family\'s id, such as storybook.' }).meta({ description: 'The family, by its id, such as storybook.' }),
  values: z.record(z.string().regex(CONTROL_KEY, { error: 'must be a control\'s name, such as grain.' }), z.number()).optional().meta({ description: 'Values for the family\'s own controls, by name. A control left out is at the value it starts at.' }),
}).meta({ title: 'Element look', description: 'The family an element is drawn in, with values for the family\'s own controls.' })
export type ElementLook = z.infer<typeof ElementLook>

/** The values that still fit an element's controls, of the ones given: one whose control is gone, or no longer takes
 * it, is left out. A saved version is held to the controls this way, since the controls may have changed since. */
export function fittingValues(controls: ElementControls, given: ElementValues): ElementValues {
  return Object.fromEntries(Object.entries(given).filter(([name, value]) => {
    const control = controls[name]
    if (!control) return false
    return 'options' in control ? typeof value === 'string' && control.options.includes(value) : typeof value === 'number' && Number.isFinite(value) && value >= control.min && value <= control.max
  }))
}

/** The most a saved version's name may hold, and the most saved versions an element may have. */
export const SAVED_NAME_MOST = 40
export const SAVED_MOST = 40

const savedName = z.string().trim().min(1).max(SAVED_NAME_MOST).regex(/^[^\r\n]*\S[^\r\n]*$/, { error: 'must be one line, and not empty.' })
  .meta({ description: 'What the saved version is called, such as Wide floor.' })

export const SavedId = z.string()
  .regex(ELEMENT_ID, { error: 'must be a saved version\'s id: lower case words and dashes, such as wide-floor.' })
  .meta({ description: "The saved version's id, such as wide-floor: made from its name." })

/** The id a saved version gets from its name: "Wide floor" gives `wide-floor`. */
export const savedIdFrom = (name: string): string => worldIdFrom(name)

/** An element at one set of control values, in one look, under a name. */
export const ElementSaved = z.strictObject({
  id: SavedId,
  name: savedName,
  values: ElementValues.meta({ description: 'The value of every control the element had when it was saved.' }),
  look: ElementLook.required().meta({ description: 'The family it was saved in, with the value of each of the family\'s controls.' }),
  savedBy: Label.meta({ description: 'Who saved it last: the caller\'s name, as given.' }),
  savedAt: When,
}).meta({ title: 'Saved version', description: 'An element at one set of control values, in one look, under a name.' })
export type ElementSaved = z.infer<typeof ElementSaved>

/** The most lines of what was said while an element was drawn, errors and warnings, that a still answers with, and
 * the most each holds. */
export const SAID_MOST = 20
export const SAID_LINE_MOST = 400

/** An element in progress, as a list shows it. */
export const ElementInProgress = z.strictObject({
  id: ElementId,
  name,
  says,
  registeredBy: Label.meta({ description: 'Who registered it: the caller\'s name, as given.' }),
  registeredAt: When,
  build: z.number().int().min(0).meta({ description: 'How many times code has been sent for it: 0 until the first, and one more with each.' }),
  changedAt: When.meta({ description: 'When it was registered, or code was last sent for it.' }),
}).meta({ title: 'Element in progress', description: 'An element an agent is building.' })
export type ElementInProgress = z.infer<typeof ElementInProgress>

export const register = fn({
  name: 'elements_register',
  module: 'elements',
  description: 'Registers an element to build, with its name and one line on what it is. Its id is made from the name ("Test block" gives test-block) and never changes. It starts in progress, with no code and no controls, and shows at once as a card in the gallery of elements. It refuses a name whose id an element already has, unless that element was registered with the same name and line.',
  args: z.strictObject({
    name: name.refine(given => elementIdFrom(given) !== '', { error: "must hold a letter or a digit, to make the element's id from." }),
    says,
  }),
  answer: answers({ element: ElementInProgress }),
  safeToRepeat: true,
  repeat: 'The same name and line again answer with the element as it is and register nothing.',
  writes: ['elements'],
  callers: ['owner', 'agent'],
})

export const list = fn({
  name: 'elements_list',
  module: 'elements',
  description: 'Lists the elements in progress, the one registered first first: each with its id, its name, its one line, who registered it and when, how many times code has been sent for it, and when it last changed. A viewer asks again every few seconds, and loads an element\'s code when its build has gone up.',
  args: z.strictObject({}),
  answer: answers({ elements: z.array(ElementInProgress) }),
  safeToRepeat: true,
  repeat: 'It only reads.',
  writes: [],
  callers: ['owner', 'agent'],
})

export const push = fn({
  name: 'elements_push',
  module: 'elements',
  description: 'Sends an element in progress its code and its controls, whole, in place of what was sent before: the server keeps only the latest. The code is one JavaScript module with no imports, which exports draw(scene, values, colourOf): it builds the element with scene.three, reads each control\'s value from values by the control\'s name, and returns { object, dispose }. Whoever has the element\'s page open sees it drawn again within a second or two. It refuses an id no element has.',
  args: z.strictObject({
    element: ElementId,
    code: z.string().min(1).max(CODE_MOST).meta({ description: 'The element\'s code: one JavaScript module, with no imports, that exports draw(scene, values, colourOf).' }),
    controls: ElementControls,
  }),
  answer: answers({ element: ElementInProgress }),
  safeToRepeat: true,
  repeat: 'The same code and controls again change nothing, and the build does not go up.',
  writes: ['elements'],
  callers: ['owner', 'agent'],
})

export const show = fn({
  name: 'elements_show',
  module: 'elements',
  description: 'Shows one element in progress with the latest code and controls sent for it. Before any code is sent the code is empty and it has no controls. It refuses an id no element has.',
  args: z.strictObject({ element: ElementId }),
  answer: answers({ element: ElementInProgress, code: z.string().max(CODE_MOST).meta({ description: 'The latest code sent: empty until the first.' }), controls: ElementControls }),
  safeToRepeat: true,
  repeat: 'It only reads.',
  writes: [],
  callers: ['owner', 'agent'],
})

export const still = fn({
  name: 'elements_still',
  module: 'elements',
  description: "Draws an element in progress from the latest code sent for it, with the server's one renderer, and answers with the picture and what the renderer measured: triangles, how long draw took, and how long a frame takes. This is how an agent sees what it built. The element is drawn alone, as its page first shows it, from the front left and above, with each control at the value it starts at unless another is given, and in the family it starts in unless another look is given; or as one of its saved versions, by the saved version's id. The answer also holds the errors and warnings said on the page's console while it drew, which is where three.js says what it cannot do, since code can draw and still be wrong. The code runs in the renderer's own page, which holds nothing and may fetch from no one. Nothing is kept: the same build is drawn again each time. It refuses an id no element has, an element with no code yet, a saved version it does not have, a value no control takes, a family there is not, and code that cannot be loaded or drawn, with what went wrong.",
  args: z.strictObject({
    element: ElementId,
    saved: SavedId.optional().meta({ description: 'A saved version of the element to draw it as, by its id. Values and a look given with it are used in place of the saved version\'s.' }),
    values: ElementValues.optional().meta({ description: 'Values to draw it at, by control name. A control left out is at the saved version\'s value, or with none at the value it starts at.' }),
    look: ElementLook.optional().meta({ description: 'The family to draw it in, with values for the family\'s own controls. Left out, it is drawn in the family its page starts in.' }),
  }),
  answer: answers({
    element: ElementInProgress.meta({ description: 'The element, with the build that was drawn.' }),
    values: ElementValues.meta({ description: 'The value every control was drawn at.' }),
    look: ElementLook.required().meta({ description: 'The family it was drawn in, with the value each of the family\'s controls was drawn at.' }),
    picture: Picture,
    numbers: Numbers.meta({ description: "What the renderer measured: the element's triangles, how long its draw took (buildMs), and how long a frame takes to draw." }),
    said: z.array(z.string().max(SAID_LINE_MOST)).max(SAID_MOST).meta({ description: 'The errors and warnings said on the console while it drew, three.js\'s among them, oldest first. Empty when there were none.' }),
  }),
  safeToRepeat: true,
  repeat: 'It only reads: the element is drawn again each time, and nothing is kept.',
  writes: [],
  callers: ['owner', 'agent'],
})

/** An element of the kit or one in progress, by its id: saved versions are kept for either. */
const savedOf = z.string()
  .regex(ELEMENT_ID, { error: 'must be an element\'s id: lower case words and dashes, such as test-block.' })
  .meta({ description: "The element, by its id: one of the kit's, such as tile, or one in progress, such as test-block." })

export const save = fn({
  name: 'elements_save',
  module: 'elements',
  description: `Saves an element at one set of control values, in one look, under a name: a saved version, such as Wide floor. Its id is made from its name, and saving under a name the element already has a saved version by saves over that one. The element is one of the kit's or one in progress. A control left out is saved at the value it starts at, and a look left out is the family an element starts in. A saved version holds values only, so it follows the element's code. It refuses an id no element has, a value no control takes, a family there is not, and a new name once the element has ${SAVED_MOST}.`,
  args: z.strictObject({
    element: savedOf,
    name: savedName.refine(given => worldIdFrom(given) !== '', { error: 'must hold a letter or a digit, to make its id from.' }),
    values: ElementValues.optional().meta({ description: 'The values to save, by control name. A control left out is saved at the value it starts at.' }),
    look: ElementLook.optional().meta({ description: 'The look to save. Left out, it is the family an element starts in.' }),
  }),
  answer: answers({ saved: ElementSaved }),
  safeToRepeat: true,
  repeat: 'The same name again saves over the saved version with that name, so the same save twice leaves one.',
  writes: ['elements'],
  callers: ['owner'],
})

export const saved = fn({
  name: 'elements_saved',
  module: 'elements',
  description: "Lists an element's saved versions, the one saved first first, each with its values and its look. The element is one of the kit's or one in progress. The values are as they were saved: a control the element no longer has, or a value it no longer takes, is still listed, and is left out when the saved version is drawn. It refuses an id no element has.",
  args: z.strictObject({ element: savedOf }),
  answer: answers({ saved: z.array(ElementSaved) }),
  safeToRepeat: true,
  repeat: 'It only reads.',
  writes: [],
  callers: ['owner', 'agent'],
})

export const unsave = fn({
  name: 'elements_unsave',
  module: 'elements',
  description: "Puts one of an element's saved versions away: it leaves the list, and nothing is deleted. Saving under its name again brings the name back with the new values. It answers with the saved versions left. It refuses an id no element has and a saved version the element does not have.",
  args: z.strictObject({ element: savedOf, saved: SavedId }),
  answer: answers({ saved: z.array(ElementSaved) }),
  safeToRepeat: true,
  repeat: 'A saved version already put away stays put away, and the answer is the same list.',
  writes: ['elements'],
  callers: ['owner'],
})

/** A made element (W-047): one Bhargav approved a build of, and that build, with who approved it and when. */
export const ElementMade = z.strictObject({
  id: ElementId,
  name,
  says,
  build: z.number().int().min(1).meta({ description: 'The build he approved: the made element is drawn from its code and controls.' }),
  approvedBy: Label.meta({ description: 'Who approved it: the caller\'s name, as given, which is Bhargav\'s.' }),
  approvedAt: When,
}).meta({ title: 'Made element', description: 'An element Bhargav approved a build of: that build is the made element, whatever is sent for it later.' })
export type ElementMade = z.infer<typeof ElementMade>

export const approve = fn({
  name: 'elements_approve',
  module: 'elements',
  description: "Approves a build of an element in progress: Bhargav's yes, on the element's page in the lab, which makes it a made element (W-047). The build's code and controls are kept as the made element, whole and for good, with who approved it and when, and the gallery shows it as made. The call names the build by its number, so what is approved is what he saw: when a newer build has been sent since, it is refused and says so. Agents may send newer builds after it: those are in progress, and the approved build stays made until he approves a newer one, which then takes its place. Nothing is changed or taken back. It refuses an id no element in progress has, a build it has not had, and an element with no code yet.",
  args: z.strictObject({
    element: ElementId,
    build: z.number().int().min(1).meta({ description: 'The build he approves, by its number: the one the page drew for him.' }),
  }),
  answer: answers({ made: ElementMade }),
  safeToRepeat: true,
  repeat: 'Approving the build that is already made changes nothing, and answers with the approval as it was first given.',
  writes: ['elements'],
  callers: ['owner'],
})

export const made = fn({
  name: 'elements_made',
  module: 'elements',
  description: "Lists the made elements: those Bhargav approved a build of (W-047), the one registered first first, each with the build that is made, who approved it and when. elements_list says each one's latest build: when it is higher than the made build, a newer build is in progress. The kit's own elements, such as tile, are made too, and are not listed here. A world is built from made elements only.",
  args: z.strictObject({}),
  answer: answers({ made: z.array(ElementMade) }),
  safeToRepeat: true,
  repeat: 'It only reads.',
  writes: [],
  callers: ['owner', 'agent'],
})

export const approved = fn({
  name: 'elements_approved',
  module: 'elements',
  description: "Shows one made element whole: the build Bhargav approved (W-047), with its code and controls as they were when he approved it, whatever has been sent for the element since. This is what a world draws it from. It refuses an id no element in progress has, and one with no approved build yet.",
  args: z.strictObject({ element: ElementId }),
  answer: answers({
    made: ElementMade,
    code: z.string().min(1).max(CODE_MOST).meta({ description: 'The approved build\'s code.' }),
    controls: ElementControls.meta({ description: 'The approved build\'s controls.' }),
  }),
  safeToRepeat: true,
  repeat: 'It only reads.',
  writes: [],
  callers: ['owner', 'agent'],
})

export const functions = [register, list, push, show, still, save, saved, unsave, approve, made, approved] as const
