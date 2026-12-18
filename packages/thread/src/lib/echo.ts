/** The echo, the brand's mark of motion, as the echo study settled it (2026-12-15, `brand design/platform/projects/
 * brgv-io/echo-study`; its values set again by Bhargav on 2026-12-16: medium, faint, full width): one smear for every
 * component. A thing that moves leaves a streak between where it was a moment ago and where it is now, a motion blur
 * in its own colour: faint, strongest against the thing and fading to nothing at its far end, as wide as the thing
 * all the way, longest while the thing is fastest and drawn in just after it stops. There are no outlines and no
 * copies, and nothing wears one at rest.
 *
 * - A thing that travels (a switch's thumb, a card arriving, a layer) smears behind it, on the side it comes from.
 * - A shape that grows (a select's list, a slider's fill) smears on its own face, behind its moving edge.
 * - A press leaves none.
 * - A smear is the colour of what it echoes: a thing's fill, or, for a thing only edged in a colour, like a card, its
 *   edge's. Either way it smears its whole shape, at the same strength.
 *
 * The far end of a smear chases the thing as light fades on a screen, closing a fixed share of the gap every moment
 * (`--time-chase`). `smear` works that out ahead for a journey that is known, as plain numbers; `chaser` steps it for
 * a thing moved by hand. `echo` draws it behind a shape that makes a known journey and hands it to the browser, which
 * plays it with the travel itself; `lib/trail.ts` draws it behind a shape that is moved about. */

export type Side = 'left' | 'right' | 'top' | 'bottom'

/** How the smear looks. These are the design system's values; a study may change them while it runs. */
export const feel = {
  /** How strongly it shows where it meets the thing, 0 to 1. */
  peak: 0.55,
  /** How much narrower its far end is than the thing, across the way it travels: 0 the same, 1 down to a point. */
  taper: 0,
  /** The share of that strength the smear of a thing that is only outlined shows at: all of it. */
  quiet: 1,
  /** Under this length, in px, it fades as it shortens, so it goes without a step. */
  fade: 10,
  /** The colour of a thing that has neither a fill nor an edge: any CSS colour. */
  plain: 'var(--muted-foreground)',
  /** How many times slower everything plays, for looking closely. */
  slow: 1,
}

/** How many times slower the motion of `el` plays: `feel.slow`, and `--slow` where a box around it sets one, as a
 * viewer's frame does to slow only what is in it. */
export function slowAt(el: Element) {
  return feel.slow * (parseFloat(getComputedStyle(el).getPropertyValue('--slow')) || 1)
}

/** A token's value, as the page has it. */
export const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
/** A time token in milliseconds, whether the browser gives it in `ms` or `s`. */
export const ms = (name: string) => {
  const value = token(name)
  return parseFloat(value) * (value.endsWith('ms') ? 1 : 1000)
}
/** Whether the viewer asks for less motion: then nothing travels and nothing smears. */
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** How one thing's smear differs from the design system's. Each one left out is as the design system has it. */
export type Look = {
  /** How long its far end takes to catch it up, in ms: the longer, the further it trails and the longer it lingers
   * once the thing stops. The brand's `--time-chase` if left out. */
  length?: number
  /** How strongly it shows where it meets the thing, 0 to 1; 0 for none. 0.55 if left out. */
  strength?: number
  /** How much narrower its far end is than the thing, across the way it travels: 0 the same, 1 down to a point. 0
   * if left out. */
  taper?: number
  /** Its colour, as CSS. The thing's own if left out: its fill, or its edge if it is only outlined. */
  colour?: string
}

/** A CSS `cubic-bezier()` as a function of progress, 0 to 1. Anything else is taken as linear. */
export function easing(css: string): (u: number) => number {
  const points = css.match(/cubic-bezier\(([^)]+)\)/)?.[1].split(',').map(Number)
  if (points?.length !== 4 || points.some(Number.isNaN)) return u => Math.min(1, Math.max(0, u))
  const [x1, y1, x2, y2] = points
  const along = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3
  return u => {
    if (u <= 0) return 0
    if (u >= 1) return 1
    let low = 0
    let high = 1
    for (let i = 0; i < 30; i++) {
      const middle = (low + high) / 2
      if (along(x1, x2, middle) < u) low = middle
      else high = middle
    }
    return along(y1, y2, (low + high) / 2)
  }
}

/** How strongly a smear shows `s` of the way from its far end (0) to the thing (1), when it shows `peak` against the
 * thing. It is what a great many thin layers of the thing add up to, laid evenly between where it was and where it
 * is: strong over most of its length, and gone at its far end. */
export function shade(s: number, peak = feel.peak) {
  return 1 - (1 - Math.min(1, Math.max(0, peak))) ** Math.min(1, Math.max(0, s))
}

/** How strongly a smear `length` px long shows, as a share of its own strength: in full, but fading as it shortens
 * under `feel.fade`. */
export function showing(length: number) {
  return Math.min(1, Math.max(0, Math.abs(length) / feel.fade))
}

// Where along a smear its strength is set down; the browser draws straight between them.
const STOPS = [0, 0.05, 0.1, 0.2, 0.35, 0.5, 0.7, 0.85, 1]

/** A smear as a CSS gradient in `colour`, brightest at the `toward` side. The last `flat` px there, which lie under
 * the thing's own round corner, are all at full strength. */
export function gradient(colour: string, toward: Side, peak = feel.peak, flat = 0) {
  const at = (s: number) => (flat ? `calc((100% - ${flat}px) * ${s})` : `${s * 100}%`)
  const stops = STOPS.map(s => `color-mix(in srgb, ${colour} ${(shade(s, peak) * 100).toFixed(1)}%, transparent) ${at(s)}`)
  if (flat) stops.push(`color-mix(in srgb, ${colour} ${(shade(1, peak) * 100).toFixed(1)}%, transparent) 100%`)
  return `linear-gradient(to ${toward}, ${stops.join(', ')})`
}

/** What is laid over a thing's own picture to leave a smear of it: a CSS gradient of `ground`, the colour it is
 * painted on, clear where the smear is strongest, at the `toward` side, and whole at its far end. For a thing whose
 * colour is a picture, such as the scroll bar's blend, which no one colour could smear. */
export function veil(ground: string, toward: Side, peak = feel.peak, flat = 0) {
  const at = (s: number) => (flat ? `calc((100% - ${flat}px) * ${s})` : `${s * 100}%`)
  const stops = STOPS.map(s => `color-mix(in srgb, ${ground} ${((1 - shade(s, peak)) * 100).toFixed(1)}%, transparent) ${at(s)}`)
  if (flat) stops.push(`color-mix(in srgb, ${ground} ${((1 - shade(1, peak)) * 100).toFixed(1)}%, transparent) 100%`)
  return `linear-gradient(to ${toward}, ${stops.join(', ')})`
}

/** The shape a smear is cut to so that its far end is narrower, across the way it travels: a CSS `polygon()` for a
 * smear brightest at the `toward` side. Nothing to cut when it does not narrow. */
export function narrowed(toward: Side, taper = feel.taper) {
  if (!(taper > 0)) return 'none'
  const near = `${(Math.min(1, taper) * 50).toFixed(1)}%`
  const far = `${(100 - Math.min(1, taper) * 50).toFixed(1)}%`
  return {
    right: `polygon(0 ${near}, 100% 0, 100% 100%, 0 ${far})`,
    left: `polygon(0 0, 100% ${near}, 100% ${far}, 0 100%)`,
    bottom: `polygon(${near} 0, ${far} 0, 100% 100%, 0 100%)`,
    top: `polygon(0 0, 100% 0, ${far} 100%, ${near} 100%)`,
  }[toward]
}

/** Where a thing and the far end of its smear are at every millisecond, from the start until the smear has drawn
 * in: `at` is where the thing is `t` ms in, and it stops at `time`. The far end closes `1 / chase` of the gap every
 * millisecond, so it trails furthest while the thing is fastest. */
export function chased(at: (t: number) => number, time: number, chase: number) {
  const pull = 1 - Math.exp(-1 / Math.max(1, chase))
  const leads = [at(0)]
  const backs = [at(0)]
  const most = time + 20 * Math.max(1, chase)
  for (let t = 1; t <= most; t++) {
    const lead = at(Math.min(t, time))
    const back = backs[t - 1] + (lead - backs[t - 1]) * pull
    leads.push(lead)
    backs.push(back)
    if (t >= time && Math.abs(lead - back) < DRAWN_IN) break
  }
  return { leads, backs }
}

// A smear shorter than this, in px, has drawn in.
const DRAWN_IN = 0.3

export type Journey = {
  /** How far the thing travels, in px. */
  distance: number
  /** How long it takes, in ms. */
  time: number
  /** Its easing, as CSS. */
  ease: string
}

export type Smear = {
  /** How long it is on the screen, in ms: the journey, and the moment after it in which it draws in. */
  duration: number
  /** How far the thing still has to go at each of its evenly spaced samples, in px. */
  away: number[]
  /** How long the smear is at each sample, in px. The last is 0. */
  gaps: number[]
}

// How many samples a smear that is worked out ahead is drawn with.
const SAMPLES = 80
// The smears worked out so far: the layers of one screen mostly make the same few journeys.
const smears = new Map<string, Smear>()

/** The smear behind a thing making `journey`, its far end taking `chase` ms to catch it up. */
export function smear(journey: Journey, chase: number): Smear {
  const key = [journey.distance, journey.time, journey.ease, chase].join()
  const known = smears.get(key)
  if (known) return known
  const ease = easing(journey.ease)
  const { leads, backs } = chased(t => -journey.distance * (1 - ease(journey.time > 0 ? t / journey.time : 1)), journey.time, chase)
  const duration = leads.length - 1
  const sample = (i: number) => Math.round((duration * i) / SAMPLES)
  const worked = {
    duration,
    away: Array.from({ length: SAMPLES + 1 }, (_, i) => -leads[sample(i)]),
    gaps: Array.from({ length: SAMPLES + 1 }, (_, i) => (i === SAMPLES ? 0 : leads[sample(i)] - backs[sample(i)])),
  }
  if (smears.size > 64) smears.clear()
  smears.set(key, worked)
  return worked
}

export type Chaser = {
  /** Moves the far end on by `dt` ms behind a thing now at `lead` px, and gives how far behind it is: positive when
   * the thing has come from smaller values, negative when from larger. */
  step: (lead: number, dt: number) => number
  /** Puts the far end on the thing at `lead`: no smear. */
  rest: (lead: number) => void
}

/** The far end of the smear of a thing that is moved by hand, where the journey is not known ahead: the same chase
 * as `chased`, stepped as the thing moves. It trails on the side the thing comes from, whichever way it goes. */
export function chaser(chase: number): Chaser {
  let back = 0
  let last = 0
  return {
    rest(lead) {
      back = last = lead
    },
    step(lead, dt) {
      // Within a frame the thing is taken to move evenly, a couple of milliseconds at a time.
      const parts = Math.min(40, Math.max(1, Math.ceil(dt / 2)))
      const pull = 1 - Math.exp(-dt / parts / Math.max(1, chase))
      for (let p = 1; p <= parts; p++) back += (last + ((lead - last) * p) / parts - back) * pull
      last = lead
      return lead - back
    },
  }
}

/** How solid a computed colour is, 0 to 1: its alpha, 1 where it gives none. */
export function solid(colour: string) {
  if (!colour || colour === 'transparent') return 0
  const alpha = colour.match(/[,/]\s*([\d.]+)(%?)\s*\)$/)
  // `rgb(1, 2, 3)` ends in a number too: only a fourth part, or one after a slash, is an alpha.
  if (!alpha || (!colour.includes('/') && colour.split(',').length < 4)) return 1
  return Math.min(1, parseFloat(alpha[1]) / (alpha[2] ? 100 : 1))
}

/** What a thing's smear is drawn in, from its computed style. A thing filled with a colour smears in it. A thing that
 * is only outlined (its edge another colour than its face, like a card) smears in its edge's colour, at `feel.quiet`
 * of its strength, which is all of it. An edge too faint to smear, such as the hairline of a card or a dialog
 * (under half solid), smears in the quiet grey instead, as the echo study drew it; so does a thing with neither edge
 * nor fill. A colour given in `look` is taken instead, and a strength in place of the brand's. */
export function paint(box: CSSStyleDeclaration, look: Look = {}) {
  const clear = (colour: string) => solid(colour) === 0
  const edge = parseFloat(box.borderTopWidth) > 0 && !clear(box.borderTopColor) ? box.borderTopColor : ''
  const fill = clear(box.backgroundColor) ? '' : box.backgroundColor
  const outlined = edge ? edge !== fill : !fill
  return {
    colour: look.colour ?? (outlined ? (solid(edge) >= 0.5 ? edge : feel.plain) : fill),
    peak: (look.strength ?? feel.peak) * (outlined ? feel.quiet : 1),
  }
}

/** Everything within `reach` of a box `width` by `height` with corners of radius `corner`, but the box itself: an SVG
 * path in the box's own measures. A smear is drawn in a room cut to it, so that it shows only around the thing, as if
 * the thing were solid. */
export function around(width: number, height: number, corner: number, reach: number) {
  const arc = `A${corner} ${corner} 0 0 1 `
  return (
    `M${-reach} ${-reach}H${width + reach}V${height + reach}H${-reach}Z` +
    `M${corner} 0H${width - corner}${arc}${width} ${corner}V${height - corner}${arc}${width - corner} ${height}` +
    `H${corner}${arc}0 ${height - corner}V${corner}${arc}${corner} 0Z`
  )
}

const OPPOSITE = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' } as const
const UPRIGHT = { left: false, right: false, top: true, bottom: true } as const

type Box = { width: number; height: number; corner: number }
type Drawn = { colour: string; peak: number; taper: number }

/** Makes `tail` the streak of a smear behind a box `width` by `height` with corners of radius `corner`, on the side
 * `from`. `tail` lies in a room on the box (a span as large as it and where it is). Returns which of its sizes is
 * its length, and `length`, which gives that size for a smear reaching `gap` px behind the box. It starts under the
 * box's own round corner, so that the corner smears too, and ends as round as the box does. */
export function dress(tail: HTMLElement, from: Side, { width, height, corner }: Box, { colour, peak, taper }: Drawn) {
  const upright = UPRIGHT[from]
  const toward = OPPOSITE[from]
  const round = `${corner}px`
  Object.assign(tail.style, { left: '', right: '', top: '', bottom: '', transform: '' })
  Object.assign(tail.style, {
    position: 'absolute',
    [toward]: `${(upright ? height : width) - corner}px`,
    [upright ? 'left' : 'top']: '0',
    [upright ? 'width' : 'height']: `${upright ? width : height}px`,
    [upright ? 'height' : 'width']: `${corner}px`,
    borderRadius: { left: `${round} 0 0 ${round}`, right: `0 ${round} ${round} 0`, top: `${round} ${round} 0 0`, bottom: `0 0 ${round} ${round}` }[from],
    background: gradient(colour, toward, peak, corner),
    clipPath: narrowed(toward, taper),
    pointerEvents: 'none',
    opacity: '0',
  })
  const size = upright ? 'height' : 'width'
  return { size, length: (gap: number) => `${Math.max(0, gap) + corner}px` } as const
}

/** A new streak, as `dress` makes one. */
export function streak(from: Side, box: Box, drawn: Drawn) {
  const tail = document.createElement('span')
  return { tail, ...dress(tail, from, box, drawn) }
}

type Echo = {
  /** The side the thing comes from, which is the side its smear trails on. */
  from: Side
  /** Its smear, worked out for its journey. */
  smear: Smear
  /** How long it waits before it starts, in ms. */
  delay?: number
  /** How it is drawn, where not as the design system's. Its length is the smear's. */
  look?: Look
}

/** Draws the smear of `shape` and plays it: a streak in its colour, in a room of its own under the shape, which shows
 * it only around the shape, as if the shape were solid. The room is taken away when the smear has drawn in; until
 * then it keeps to the shape's box if that changes. Returns the room, which keeps the shape's place and so must
 * travel as the shape does unless it is inside what travels, and the smear's animation. */
export function echo(shape: HTMLElement, { from, smear, delay = 0, look = {} }: Echo) {
  const holder = shape.parentElement
  if (!holder || !shape.offsetWidth || !shape.offsetHeight) return
  const box = getComputedStyle(shape)
  const { colour, peak } = paint(box, look)
  const reach = Math.max(...smear.gaps)
  if (!(peak > 0) || !(reach > DRAWN_IN)) return
  const fixed = box.position === 'fixed'
  if (!fixed && getComputedStyle(holder).position === 'static') holder.style.position = 'relative'

  const room = document.createElement('span')
  room.dataset.echo = ''
  room.setAttribute('aria-hidden', 'true')
  Object.assign(room.style, { position: fixed ? 'fixed' : 'absolute', margin: '0', translate: box.translate, zIndex: box.zIndex, pointerEvents: 'none' })
  const measured = () => {
    const { offsetWidth: width, offsetHeight: height } = shape
    return { width, height, corner: Math.min(parseFloat(box.borderTopLeftRadius) || 0, width / 2, height / 2) }
  }
  const { tail, size, length } = streak(from, measured(), { colour, peak, taper: look.taper ?? feel.taper })
  room.append(tail)
  const fit = () => {
    const { width, height, corner } = measured()
    Object.assign(room.style, {
      left: `${shape.offsetLeft}px`,
      top: `${shape.offsetTop}px`,
      width: `${width}px`,
      height: `${height}px`,
      clipPath: `path(evenodd, '${around(width, height, corner, reach + 2)}')`,
    })
  }
  fit()
  const last = smear.gaps.length - 1
  const animation = tail.animate(
    smear.gaps.map((gap, k) => ({ offset: k / last, [size]: length(gap), opacity: showing(gap) })),
    { duration: smear.duration, delay, fill: 'both' },
  )
  // Before the shape in the page, so painted under it.
  holder.insertBefore(room, shape)
  const sized = new ResizeObserver(fit)
  sized.observe(shape)
  const done = () => {
    sized.disconnect()
    room.remove()
  }
  animation.finished.then(done, done)
  return { room, animations: [animation] }
}
