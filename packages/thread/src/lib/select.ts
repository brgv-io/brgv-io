import { calm, chased, easing, feel, gradient, showing, slowAt } from '@brgv/thread/lib/echo'

/** The select's motion, as the select study settled it (2026-12-15, `brand design/platform/projects/brgv-io/select-study`):
 * the button grows into the list and folds back into it. What is blue about the list is its ring, so the ring is what
 * leaves the smear (Bhargav, 2026-12-16): the ring grows and folds with the list, and its moving edge trails the one
 * smear everything in thread has (`lib/echo.ts`, the echo study, 2026-12-15), as an outlined thing does, its whole
 * shape. Growing, the smear lies on the ring's own face, behind its edge; folding, where the ring was.
 * It trails furthest while the edge is fastest and draws in just after it stops. It is worked out when it starts and
 * handed to the browser, which plays it with the edge; nothing runs a frame loop. Under reduced motion the list just
 * shows. */

/** How far past its own box the open list shows, for its blue ring (3 px off, 1.5 px wide), in px. */
export const RING_ROOM = 6
/** How many keyframes the smear is drawn with. */
const SAMPLES = 80

export type Fold = {
  /** The button's height, the band the list grows out of and folds back into, in px. */
  band: number
  /** The list's height, in px. */
  height: number
  /** How long the edge travels, in ms. */
  time: number
  /** How the edge travels, as a function of progress, 0 to 1. */
  ease: (u: number) => number
  /** How long the far end of the smear takes to catch the edge up, in ms: the longer, the further it trails and the
   * longer it lingers once the edge stops. */
  chase: number
  /** Opening, or closing. */
  opening: boolean
}

/** Where the edge and the far end of its smear are, in px past the band, from the start until the smear has drawn in:
 * `SAMPLES + 1` evenly spaced moments over `duration` ms. The ring's edge and the list's travel together, the ring a
 * few px ahead; the far end follows as light fades on a screen, closing a fixed share of the gap every millisecond. */
export function smear({ band, height, time, ease, chase, opening }: Fold) {
  const reach = Math.max(0, height - band)
  const edgeAt = (t: number) => {
    const p = ease(Math.min(1, Math.max(0, t / time)))
    return opening ? reach * p : reach * (1 - p)
  }
  const { leads: edges, backs } = chased(edgeAt, time, chase)
  const duration = edges.length - 1
  const frames = Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const at = Math.round((duration * i) / SAMPLES)
    return { edge: edges[at], back: backs[at] }
  })
  return { duration, frames }
}

/** The smear's box is this tall at scale 1, in px. */
export const SMEAR_BOX = 100

/** The smear as keyframes, measured from the band's end of the ring: `carrier` rides the ring's moving edge, which
 * rests `rest` px down when the list is shut, and `tail` is a box `SMEAR_BOX` px tall hung from it. Opening, the tail
 * lies behind the edge, inside the ring; closing, past it where the ring was, starting `corner` px back, where the
 * ring's side begins to round: a smear that narrows begins to curve in there too, with the ring's side and never
 * inside it. */
export function smearFrames(frames: { edge: number; back: number }[], { rest, opening, corner, width }: { rest: number; opening: boolean; corner: number; width: number }): { carrier: Keyframe[]; tail: Keyframe[] } {
  const carrier = frames.map(({ edge }) => ({ transform: `translateY(${(rest + edge).toFixed(2)}px)` }))
  const tail = frames.map(({ edge, back }) => {
    const length = Math.abs(edge - back)
    const reach = opening ? length : length + corner
    return {
      transform: `translateY(${(opening ? -length : -corner).toFixed(2)}px) scaleY(${(reach / SMEAR_BOX).toFixed(4)})`,
      opacity: +showing(length).toFixed(3),
      ...(!opening && { clipPath: wedge(narrowing({ reach, corner, width })) }),
    }
  })
  return { carrier, tail }
}

/** How much narrower the far end of a closing smear is, on each side, as a share of its width: every smear's
 * (`feel.taper`, split between its two sides; the brand's is none, so it keeps the ring's width), but never so much,
 * on a short smear, that its side would curve in faster than the ring's round corner does and leave a gap beside it. */
export function narrowing({ reach, corner, width, taper = feel.taper }: { reach: number; corner: number; width: number; taper?: number }) {
  const most = Math.min(1, Math.max(0, taper)) / 2
  if (!(corner > 0) || !(width > 0)) return most
  return Math.min(most, (reach * reach) / (2 * corner * width))
}

// How many straight pieces each curved side of a closing smear is drawn with.
const CURVE = 8

/** The shape a closing smear is cut to: whole at the ring's end, each side curving in from there, gently at first as
 * the ring's own corner does, to be `share` of its width (0 to 0.5) narrower at its far end. */
export function wedge(share: number) {
  const most = Math.min(0.5, Math.max(0, share)) * 100
  const steps = Array.from({ length: CURVE }, (_, i) => (i + 1) / CURVE)
  const right = steps.map(s => `${(100 - most * s * s).toFixed(2)}% ${(s * 100).toFixed(1)}%`)
  const left = steps.map(s => `${(most * s * s).toFixed(2)}% ${(s * 100).toFixed(1)}%`).reverse()
  return `polygon(0 0, 100% 0, ${[...right, ...left].join(', ')})`
}

// Further than any list is tall, in px.
const FAR = 10000

/** What the smear is kept to, as a clip that rides the ring's moving edge (0 is the edge, the ring lies above it):
 * the ring's own shape, `width` px wide with round corners at the edge, when `inside`; everything but that shape
 * otherwise. So a growing ring smears on its own face, and a folding one only where it was, never on the list or the
 * button it folds back to. */
export function tongue({ width, corner, inside }: { width: number; corner: number; inside: boolean }) {
  const r = Math.min(corner, width / 2)
  const arc = `A${r} ${r} 0 0 1`
  const shape = `M0 ${-FAR}H${width}V${-r}${arc} ${width - r} 0H${r}${arc} 0 ${-r}Z`
  return inside ? `path("${shape}")` : `path(evenodd, "M0 ${-FAR}H${width}V${FAR}H0Z${shape}")`
}

/** A time the list's style gives, such as `--select-open`, in ms. */
function msOf(box: CSSStyleDeclaration, name: string) {
  const value = box.getPropertyValue(name).trim()
  return parseFloat(value) * (value.endsWith('ms') ? 1 : 1000)
}

type Playing = {
  /** The list's own edge. */
  card: Animation
  all: Animation[]
  /** The ring while it moves. */
  ring?: HTMLElement
}

const playing = new WeakMap<HTMLElement, Playing>()

function span(slot: string, style: Partial<CSSStyleDeclaration>) {
  const element = document.createElement('span')
  element.dataset.slot = slot
  element.setAttribute('aria-hidden', 'true')
  Object.assign(element.style, style)
  return element
}

/** Grows `list` out of the button, or folds it back in, its ring with it and the ring's smear behind. `button` is
 * what slows it, for swatch's frame: the list itself is drawn outside the frame. Call it opening once the list is
 * placed, and closing as it starts to close. Returns the animations. */
export function unfold(list: HTMLElement, { opening, button }: { opening: boolean; button?: HTMLElement | null }): Animation[] {
  const before = playing.get(list)
  // Turning back half way means the edge is still travelling. The smear outlasts the edge by most of a second, nearly
  // all of it too short to see, and a list closed in that time is a list closed: it gets its smear.
  const turning = before?.card.playState === 'running'
  // Where the list's clip and the ring stand now, if it turns back half way.
  const from = turning ? getComputedStyle(list).clipPath : ''
  const ringFrom = turning ? before?.ring?.getBoundingClientRect().height : undefined
  before?.all.forEach(animation => animation.cancel())
  playing.delete(list)
  if (opening) list.dataset.unfolded = ''
  else delete list.dataset.unfolded
  if (calm()) return []

  const box = getComputedStyle(list)
  const slow = slowAt(button ?? list)
  list.style.setProperty('--select-slow', String(slow))
  const upwards = list.dataset.side === 'top'
  const band = parseFloat(box.getPropertyValue('--radix-select-trigger-height')) || 0
  const height = list.offsetHeight
  const corner = parseFloat(box.borderTopLeftRadius) || 0
  const time = msOf(box, opening ? '--select-open' : '--select-close') * slow
  const chase = msOf(box, '--select-chase') * slow
  const curve = box.getPropertyValue('--ease-out').trim()
  // While it moves the list is cut to its own box, and its ring is drawn beside it, moving; at rest the ring is the
  // list's own outline again.
  const shut = upwards ? `inset(${height - band}px 0px 0px 0px round ${corner}px)` : `inset(0px 0px ${height - band}px 0px round ${corner}px)`
  const open = `inset(0px round ${corner}px)`
  const card = list.animate([{ clipPath: from && from !== 'none' ? from : opening ? shut : open }, { clipPath: opening ? open : shut }], { duration: time, easing: curve })
  // The edge comes first: `turning` reads it.
  const now: Playing = { card, all: [card] }
  playing.set(list, now)
  if (!band || height <= band) return now.all

  // The ring: as far off the list and as wide as the list's own outline.
  const line = parseFloat(box.outlineWidth) || 0
  const off = (parseFloat(box.outlineOffset) || 0) + line
  const round = corner + off
  const place = list.getBoundingClientRect()
  const width = place.width + off * 2
  const rest = band + off * 2
  // A room of its own, over the list, that outlasts it. A list that opens upwards is the same thing turned over.
  const room = span('select-wake', {
    left: `${place.left - off}px`,
    top: `${place.top - off}px`,
    width: `${width}px`,
    height: `${place.height + off * 2}px`,
    borderRadius: `${round}px`,
    transform: upwards ? 'scaleY(-1)' : '',
    zIndex: String(parseInt(getComputedStyle(list.parentElement ?? list).zIndex) || 50),
  })
  const ring = span('select-ring', { borderWidth: `${line}px`, borderRadius: `${round}px` })
  const full = place.height + off * 2
  const heights = [ringFrom ?? (opening ? rest : full), opening ? full : rest]
  const grow = ring.animate([{ height: `${heights[0]}px` }, { height: `${heights[1]}px` }], { duration: time, easing: curve, fill: 'both' })
  room.append(ring)
  now.ring = ring
  now.all.push(grow)
  // Once the edge is home: open, the list's own outline is the ring again; shut, the ring fades off the button,
  // as quickly as a small answer does.
  const gone = new Promise<void>(done => {
    const drop = () => {
      ring.remove()
      done()
    }
    grow.finished.then(() => {
      if (opening) return drop()
      const fade = ring.animate([{ opacity: 1 }, { opacity: 0 }], { duration: (msOf(box, '--time-quick') || 160) * slow, easing: 'linear', fill: 'both' })
      now.all.push(fade)
      fade.finished.then(drop, drop)
    }, drop)
  })

  let last: Animation = grow
  // Turning back half way draws no smear: it would start from where the edge never was.
  if (!turning) {
    const { duration, frames } = smear({ band, height, time, ease: easing(curve), chase, opening })
    const keyframes = smearFrames(frames, { rest, opening, corner: round, width })
    const timing = { duration, easing: 'linear' }
    const carrier = span('select-carrier', { clipPath: tongue({ width, corner: round, inside: opening }) })
    // Strongest at the ring's edge, at the strength of an outlined thing's smear.
    const tail = span('select-smear', { background: gradient('var(--selected)', opening ? 'bottom' : 'top', feel.peak * feel.quiet) })
    carrier.append(tail)
    room.prepend(carrier)
    last = tail.animate(keyframes.tail, timing)
    now.all.push(carrier.animate(keyframes.carrier, timing), last)
  }
  document.body.append(room)
  // The room goes once the smear has drawn in and the ring has gone.
  const clear = () => gone.then(() => room.remove())
  last.finished.then(clear, clear)
  // Everything starts in the same frame as the edge.
  card.ready.then(
    () => {
      if (card.startTime !== null) for (const animation of now.all) animation.startTime = card.startTime
    },
    () => {},
  )
  return now.all
}
