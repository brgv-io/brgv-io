/** The echo, the brand's mark of motion, drawn the way the logo draws it (`documentation/04-logo-and-icon.md`, the
 * logo lab's engine): an echo is the outline of a shape, never a faded picture of what is in it. The outlines stand
 * one behind the other on the side the shape comes from, and each one further back is thinner, fainter and a little
 * out of focus. They move as the logo's do when it is dragged: each is pulled by the one before it, on a spring that
 * never overshoots, so they trail the shape while it travels and close up into it once it stops, the last of them by
 * `--time-settle`.
 *
 * `trail` works the motion out as plain numbers; `echo` draws the outlines and plays it. Nothing here runs a frame
 * loop: the whole motion is worked out when it starts and handed to the browser, which plays it with the travel
 * itself, off the main thread. A shape moved by hand, whose journey is not known ahead, has `follow` instead: the same
 * springs, stepped by whoever moves it. */

export type Side = 'left' | 'right' | 'top' | 'bottom'

/** How the echoes look and move. These are the design system's values; a study may change them while it runs. */
export const feel = {
  /** How many outlines trail. */
  count: 3,
  /** How far apart they trail while the shape travels, in echo steps (`--echo-step`). */
  stretch: 1.6,
  /** How much thinner the last outline is than the shape's own: 0 the same, 1 down to nothing. */
  taper: 0.5,
  /** How far out of focus the last outline is, in px. */
  blur: 1,
  /** The outline of a shape that has no border of its own, in px. */
  line: 2,
  /** The colour of that outline: any CSS colour, or `currentColor` for the colour of the shape's own words. */
  plain: 'var(--muted-foreground)',
  /** How many times slower everything plays, for looking closely. */
  slow: 1,
}

/** How many times slower the motion of `el` plays: `feel.slow`, and `--slow` where a box around it sets one, as a
 * viewer's frame does to slow only what is in it. */
export function slowAt(el: Element) {
  return feel.slow * (parseFloat(getComputedStyle(el).getPropertyValue('--slow')) || 1)
}

/** How one shape's echoes differ from the design system's. Each one left out is as `feel` has it. */
export type Look = {
  /** How many outlines trail it; 0 for none. The design system's three if left out. */
  echoes?: number
  /** How far apart they trail while it travels, in echo steps (`--echo-step`). 1.6 if left out. */
  spacing?: number
  /** How much thinner the last outline is than the first: 0 the same, 1 down to nothing. 0.5 if left out. */
  taper?: number
  /** How far out of focus the last outline is, in px. 1 if left out. */
  blur?: number
  /** How wide the outlines are, in px. As wide as its own border if left out, or 2 if it has none. */
  line?: number
  /** The outlines' colour, as CSS. Its own border's if left out, or the quiet grey if it has none. */
  colour?: string
}

/** How strongly each echo shows, nearest first: the brand's 62, 36 and 18%, spread over however many there are. */
const STRENGTHS = [0.62, 0.36, 0.18]
export function strength(i: number, count: number) {
  const at = count > 1 ? (i * (STRENGTHS.length - 1)) / (count - 1) : 0
  const from = Math.floor(at)
  const to = Math.min(from + 1, STRENGTHS.length - 1)
  return STRENGTHS[from] + (STRENGTHS[to] - STRENGTHS[from]) * (at - from)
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

export type Journey = {
  /** How far the shape travels, in px. */
  distance: number
  /** How long it takes, in ms. */
  time: number
  /** Its easing, as CSS. */
  ease: string
}

export type Trail = {
  /** The time between two samples, in ms. */
  every: number
  /** How far the shape still has to go at each sample, in px. */
  away: number[]
  /** For each echo, nearest first, how far behind the shape it is at each sample, in px. The last sample is 0. */
  gaps: number[][]
}

// Samples are a 120th of a second apart, close enough to read as the curve on any screen.
const EVERY = 1000 / 120
// An echo this close to the shape, in px, has merged into it.
const MERGED = 0.25
// The trails worked out so far: the layers of one screen mostly make the same few journeys.
const trails = new Map<string, Trail>()

/** The echoes' motion behind a shape making `journey`. Each echo follows the one before it (the first follows the
 * shape) as on a critically damped spring, so it falls behind while the shape travels and closes up once it stops,
 * never passing what it follows. It is also tied to it by a rope `rope` px long, which holds it that close however
 * fast the shape goes: on a fast journey the echoes trail evenly, a rope apart, and close up one after the other as
 * it slows. The springs are as stiff as it takes for the last echo to merge at `settle`. */
export function trail(journey: Journey, { count, rope, settle }: { count: number; rope: number; settle: number }): Trail {
  const key = [journey.distance, journey.time, journey.ease, count, rope, settle].join()
  const known = trails.get(key)
  if (known) return known
  const ease = easing(journey.ease)
  const end = Math.max(Math.ceil(settle), 1)
  // The shape's place at every millisecond, from `-distance` to 0.
  const lead = Array.from({ length: end + 1 }, (_, t) => -journey.distance * (1 - ease(journey.time > 0 ? t / journey.time : 1)))

  /** The gaps at every millisecond with springs of stiffness `omega`, a second. A critically damped spring is two
   * plain lags one after the other, which is how it is stepped: that way no stiffness is too much for the step. */
  const run = (omega: number) => {
    const pull = 1 - Math.exp(-omega / 1000)
    const half = Array.from({ length: count }, () => lead[0])
    const at = Array.from({ length: count }, () => lead[0])
    const gaps = Array.from({ length: count }, () => [0])
    for (let t = 1; t <= end; t++) {
      let ahead = lead[t]
      let gap = 0
      for (let i = 0; i < count; i++) {
        half[i] += (ahead - half[i]) * pull
        at[i] += (half[i] - at[i]) * pull
        // The rope: a small distance behind is kept as it is, a large one is held to the rope's length.
        gap += rope * Math.tanh((ahead - at[i]) / rope)
        gaps[i].push(gap)
        ahead = at[i]
      }
    }
    return gaps
  }

  // A stiffer spring merges sooner, so the stiffness that merges at `settle` is found by halving.
  let soft = 0.5
  let stiff = 2000
  for (let i = 0; i < 24 && count; i++) {
    const middle = Math.sqrt(soft * stiff)
    if (run(middle)[count - 1][end] > MERGED) soft = middle
    else stiff = middle
  }
  const gaps = run(stiff)

  const samples = Math.ceil(end / EVERY)
  const sample = (values: number[], k: number) => {
    const t = Math.min(end, k * EVERY)
    const from = Math.floor(t)
    const to = Math.min(end, from + 1)
    return values[from] + (values[to] - values[from]) * (t - from)
  }
  const sampled = (values: number[]) => Array.from({ length: samples + 1 }, (_, k) => (k === samples ? 0 : sample(values, k)))
  const worked = { every: EVERY, away: sampled(lead.map(x => -x)), gaps: gaps.map(sampled) }
  if (trails.size > 64) trails.clear()
  trails.set(key, worked)
  return worked
}

// How many ropes' length an echo that follows a shape by hand may really fall behind. Further than one, so that it is
// drawn a whole rope behind while the shape moves fast; not much further, so that it can close up in time.
const HOLD = 3

/** How stiff the springs are, a second, for echoes that follow a shape moved by hand to close up into it by `settle`
 * once it stops: from as far behind as they may fall, the last echo has merged at `settle`. */
export function stiffness({ count, rope, settle }: { count: number; rope: number; settle: number }) {
  const end = Math.max(Math.ceil(settle), 1)
  const merged = (omega: number) => {
    const pull = 1 - Math.exp(-omega / 1000)
    const half = Array.from({ length: count }, (_, i) => -rope * HOLD * (i + 1))
    const at = [...half]
    for (let t = 1; t <= end; t++) {
      let ahead = 0
      for (let i = 0; i < count; i++) {
        half[i] += (ahead - half[i]) * pull
        at[i] += (half[i] - at[i]) * pull
        ahead = at[i]
      }
    }
    return -at[count - 1] <= MERGED
  }
  let soft = 0.5
  let stiff = 2000
  for (let i = 0; i < 24 && count; i++) {
    const middle = Math.sqrt(soft * stiff)
    if (merged(middle)) stiff = middle
    else soft = middle
  }
  return stiff
}

export type Follower = {
  /** Moves the echoes on by `dt` ms behind a shape now at `lead` px, and gives how far behind it each one is, nearest
   * first: positive when the shape has come from smaller values, negative when from larger. */
  step: (lead: number, dt: number) => number[]
  /** Puts every echo on the shape at `lead`, merged. */
  rest: (lead: number) => void
}

/** Echoes behind a shape that is moved by hand, such as a scroll bar's thumb, where the journey is not known ahead:
 * the same springs and rope as `trail`, stepped as the shape moves. They trail on the side it comes from, whichever
 * way it goes, and close up into it by `settle` once it stops. */
export function follow({ count, rope, settle }: { count: number; rope: number; settle: number }): Follower {
  const omega = stiffness({ count, rope, settle })
  let half: number[] = []
  let at: number[] = []
  const rest = (lead: number) => {
    half = Array.from({ length: count }, () => lead)
    at = [...half]
  }
  rest(0)
  return {
    rest,
    step(lead, dt) {
      // Long frames are taken a millisecond at a time at most a hundred times, as `trail` takes them.
      const parts = Math.min(100, Math.max(1, Math.ceil(dt)))
      const pull = 1 - Math.exp(-omega * (dt / parts) / 1000)
      for (let k = 0; k < parts; k++) {
        let ahead = lead
        for (let i = 0; i < count; i++) {
          half[i] += (ahead - half[i]) * pull
          at[i] += (half[i] - at[i]) * pull
          // Held for real, a few ropes behind at most, so that however fast the shape went it closes up in time.
          const held = ahead - rope * HOLD * Math.tanh((ahead - at[i]) / (rope * HOLD))
          half[i] += held - at[i]
          at[i] = held
          ahead = at[i]
        }
      }
      let ahead = lead
      let gap = 0
      return at.map(place => {
        gap += rope * Math.tanh((ahead - place) / rope)
        ahead = place
        return gap
      })
    },
  }
}

const AXIS = { left: ['X', -1], right: ['X', 1], top: ['Y', -1], bottom: ['Y', 1] } as const

/** The room behind a box `width` by `height` with corners of radius `corner`, on the side `from`, as far out as
 * `reach`: an SVG path, in the box's own measures, of everything there that the box does not cover. */
function behind(from: Side, width: number, height: number, corner: number, reach: number) {
  const across = from === 'left' || from === 'right' ? height : width
  // A point `along` px in from the side and `over` px across it.
  const point = (along: number, over: number) =>
    ({ left: [along, over], right: [width - along, over], top: [over, along], bottom: [over, height - along] })[from].join(' ')
  const arc = `A${corner} ${corner} 0 0 ${from === 'left' || from === 'bottom' ? 0 : 1} `
  return (
    `M${point(-reach, 0)}L${point(corner, 0)}L${point(corner, across)}L${point(-reach, across)}Z` +
    `M${point(corner, 0)}${arc}${point(0, corner)}L${point(0, across - corner)}${arc}${point(corner, across)}Z`
  )
}

/** The line a shape's echoes are drawn with, from its computed style: as wide as its border and in its colour, or
 * `feel.line` in the quiet grey if it has none. A border that is there but clear, kept only to hold its room, is
 * none. A line or a colour given in `look` is taken instead. */
export function outline(box: CSSStyleDeclaration, look: Look = {}) {
  const own = /[,/]\s*0\)$/.test(box.borderTopColor) ? 0 : parseFloat(box.borderTopWidth)
  return {
    line: look.line ?? (own || feel.line),
    colour: look.colour ?? (own ? box.borderTopColor : feel.plain === 'currentColor' ? box.color : feel.plain),
  }
}

type Echo = {
  /** The side the shape comes from, which is the side its echoes trail on. */
  from: Side
  trail: Trail
  /** The distance between two echoes at rest in the brand's kit (`--echo-step`), in px. */
  step: number
  /** How long the echoes wait before they start, in ms. */
  delay?: number
  /** How these echoes are drawn, where not as the design system's. Their number and spacing are the trail's. */
  look?: Look
}

/** Draws the echoes of `shape` and plays `trail` on them: outlines of its box, with its corners, in its border's
 * colour, or the quiet grey if it has none (an echo is the colour of what it echoes, and blue is for state). They lie
 * in a room of their own under the shape, which shows them only behind it, on the side they trail on, as if the shape
 * were solid. Each fades as it closes up on the one before, and the room is taken away when the last has merged; until
 * then it keeps to the shape's box if that changes. Returns the room, which keeps the shape's place and so must travel
 * as the shape does unless it is inside what travels, and the echoes' animations. */
export function echo(shape: HTMLElement, { from, trail, step, delay = 0, look = {} }: Echo) {
  const holder = shape.parentElement
  const count = trail.gaps.length
  if (!holder || !count || !shape.offsetWidth || !shape.offsetHeight) return
  const box = getComputedStyle(shape)
  const fixed = box.position === 'fixed'
  if (!fixed && getComputedStyle(holder).position === 'static') holder.style.position = 'relative'
  const { line, colour } = outline(box, look)
  const taper = look.taper ?? feel.taper
  const blur = look.blur ?? feel.blur
  const reach = Math.max(...trail.gaps[count - 1]) + line + 2 * blur
  const [axis, sign] = AXIS[from]
  const samples = trail.away.length - 1

  const room = document.createElement('span')
  room.dataset.echo = ''
  room.setAttribute('aria-hidden', 'true')
  Object.assign(room.style, { position: fixed ? 'fixed' : 'absolute', margin: '0', translate: box.translate, zIndex: box.zIndex, pointerEvents: 'none' })
  const fit = () => {
    const { offsetWidth: width, offsetHeight: height } = shape
    const corner = Math.min(parseFloat(box.borderTopLeftRadius) || 0, width / 2, height / 2)
    Object.assign(room.style, {
      left: `${shape.offsetLeft}px`,
      top: `${shape.offsetTop}px`,
      width: `${width}px`,
      height: `${height}px`,
      clipPath: `path(evenodd, '${behind(from, width, height, corner, reach)}')`,
    })
  }
  fit()
  const animations = trail.gaps.map((gaps, i) => {
    const depth = (i + 1) / count
    const sheet = document.createElement('span')
    Object.assign(sheet.style, {
      position: 'absolute',
      inset: '0',
      boxSizing: 'border-box',
      border: `${line * (1 - taper * depth)}px solid ${colour}`,
      borderRadius: box.borderRadius,
      filter: blur ? `blur(${blur * depth}px)` : '',
      opacity: '0',
      willChange: 'transform, opacity',
    })
    // The furthest echo lies lowest.
    room.prepend(sheet)
    const before = trail.gaps[i - 1]
    const frames = gaps.map((gap, k) => {
      const clear = Math.min(1, (gap - (before?.[k] ?? 0)) / (step / 2))
      return { offset: k / samples, transform: `translate${axis}(${sign * gap}px)`, opacity: strength(i, count) * clear * clear * (3 - 2 * clear) }
    })
    return sheet.animate(frames, { duration: samples * trail.every, delay, fill: 'both' })
  })
  // Before the shape in the page, so painted under it.
  holder.insertBefore(room, shape)
  const sized = new ResizeObserver(fit)
  sized.observe(shape)
  Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
    sized.disconnect()
    room.remove()
  })
  return { room, animations }
}
