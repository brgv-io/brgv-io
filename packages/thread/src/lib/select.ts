import { easing, slowAt } from '@brgv/thread/lib/echo'
import { calm } from '@brgv/thread/lib/arrive'

/** The select's motion, as the select study settled it (2026-12-15, `brand design/platform/projects/brgv-io/select-study`):
 * the button grows into the list and folds back into it, and the moving edge leaves a blue smear behind it, a motion
 * blur, that trails furthest while the edge is fastest and draws in just after it stops. Like the echoes, it is worked
 * out when it starts and handed to the browser, which plays it with the edge, off the main thread; nothing runs a
 * frame loop. Under reduced motion the list just shows. */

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
 * `SAMPLES + 1` evenly spaced moments over `duration` ms. The edge is where the list's clip ends, never past the list
 * itself; the far end follows it as light fades on a screen, closing a fixed share of the gap every millisecond. */
export function smear({ band, height, time, ease, chase, opening }: Fold) {
  const reach = Math.max(0, height - band)
  const span = reach + RING_ROOM
  const edgeAt = (t: number) => {
    const p = ease(Math.min(1, Math.max(0, t / time)))
    // How far in from the list's far side the clip stands.
    const inset = opening ? reach - span * p : -RING_ROOM + span * p
    return reach - Math.max(0, inset)
  }
  const pull = 1 - Math.exp(-1 / Math.max(1, chase))
  const edges = [edgeAt(0)]
  const backs = [edgeAt(0)]
  const most = time + 20 * chase
  for (let t = 1; t <= most; t++) {
    const edge = edgeAt(t)
    const back = backs[t - 1] + (edge - backs[t - 1]) * pull
    edges.push(edge)
    backs.push(back)
    if (t > time && Math.abs(edge - back) < 0.3) break
  }
  const duration = edges.length - 1
  const frames = Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const at = Math.round((duration * i) / SAMPLES)
    return { edge: edges[at], back: backs[at] }
  })
  return { duration, frames }
}

/** How strongly the smear shows at its brightest, 0 to 1. */
const PEAK = 1
/** Under this length, in px, the smear fades as it shortens, so it goes without a step. */
const FADE_UNDER = 12
/** The smear's box is this tall at scale 1, in px. */
export const SMEAR_BOX = 100

type Side = 'top' | 'bottom'

/** The smear as keyframes for a box `SMEAR_BOX` px tall at the top of the list: where it starts and how far it
 * reaches, between the edge and its far end. Opening, it lies inside the list, behind the edge; closing, past the
 * edge where the list was, starting `corner` px back under the list so that its round corners smear too. */
export function smearFrames(frames: { edge: number; back: number }[], { band, height, side, opening, corner }: { band: number; height: number; side: Side; opening: boolean; corner: number }): Keyframe[] {
  return frames.map(({ edge, back }) => {
    const length = Math.abs(edge - back)
    // The two ends as distances down from the top of the list.
    const at = (past: number) => (side === 'bottom' ? band + past : height - band - past)
    let from: number
    let to: number
    if (opening) [from, to] = side === 'bottom' ? [at(back), at(edge) + 2] : [at(edge) - 2, at(back)]
    else [from, to] = side === 'bottom' ? [at(edge) - corner, at(back)] : [at(back), at(edge) + corner]
    return {
      transform: `translateY(${from.toFixed(2)}px) scaleY(${(Math.max(0, to - from) / SMEAR_BOX).toFixed(4)})`,
      opacity: +(PEAK * Math.min(1, length / FADE_UNDER)).toFixed(3),
    }
  })
}

/** A time the list's style gives, such as `--select-open`, in ms. */
function msOf(box: CSSStyleDeclaration, name: string) {
  const value = box.getPropertyValue(name).trim()
  return parseFloat(value) * (value.endsWith('ms') ? 1 : 1000)
}

const playing = new WeakMap<HTMLElement, Animation[]>()

/** Grows `list` out of the button, or folds it back in, with its smear. `button` is what slows it, for swatch's
 * frame: the list itself is drawn outside the frame. Call it opening once the list is placed, and closing as it
 * starts to close. Returns the animations. */
export function unfold(list: HTMLElement, { opening, button }: { opening: boolean; button?: HTMLElement | null }): Animation[] {
  const before = playing.get(list)
  const turning = before?.some(animation => animation.playState === 'running') ?? false
  // Where the clip stands now, if it turns back half way.
  const from = turning ? getComputedStyle(list).clipPath : ''
  before?.forEach(animation => animation.cancel())
  playing.delete(list)
  if (opening) list.dataset.unfolded = ''
  else delete list.dataset.unfolded
  if (calm()) return []

  const box = getComputedStyle(list)
  const slow = slowAt(button ?? list)
  list.style.setProperty('--select-slow', String(slow))
  const side: Side = list.dataset.side === 'top' ? 'top' : 'bottom'
  const band = parseFloat(box.getPropertyValue('--radix-select-trigger-height')) || 0
  const height = list.offsetHeight
  const corner = parseFloat(box.borderTopLeftRadius) || 0
  const time = msOf(box, opening ? '--select-open' : '--select-close') * slow
  const chase = msOf(box, '--select-chase') * slow
  const curve = box.getPropertyValue('--ease-out').trim()
  const shut = side === 'bottom' ? `inset(0px 0px ${height - band}px 0px round ${corner}px)` : `inset(${height - band}px 0px 0px 0px round ${corner}px)`
  const open = `inset(${-RING_ROOM}px round ${corner + RING_ROOM}px)`
  const card = list.animate([{ clipPath: from && from !== 'none' ? from : opening ? shut : open }, { clipPath: opening ? open : shut }], { duration: time, easing: curve })
  const all = [card]
  playing.set(list, all)
  // Turning back half way draws no smear: it would start from where the edge never was.
  if (turning || !band || height <= band) return all

  const { duration, frames } = smear({ band, height, time, ease: easing(curve), chase, opening })
  const keyframes = smearFrames(frames, { band, height, side, opening, corner })
  const timing = { duration, easing: 'linear' }
  if (opening) {
    const tail = list.querySelector<HTMLElement>(':scope > [data-slot="select-smear"]')
    if (tail) {
      tail.dataset.toward = side === 'bottom' ? 'bottom' : 'top'
      all.push(tail.animate(keyframes, timing))
    }
  } else {
    // Closing, the smear lies where the list was, under it, in a room of its own that outlasts it.
    const place = list.getBoundingClientRect()
    const room = document.createElement('span')
    room.dataset.slot = 'select-wake'
    room.setAttribute('aria-hidden', 'true')
    Object.assign(room.style, {
      left: `${place.left}px`,
      top: `${place.top}px`,
      width: `${place.width}px`,
      height: `${place.height}px`,
      borderRadius: `${corner}px`,
      zIndex: String((parseInt(getComputedStyle(list.parentElement ?? list).zIndex) || 50) - 1),
    })
    const tail = document.createElement('span')
    tail.dataset.slot = 'select-smear'
    tail.dataset.toward = side === 'bottom' ? 'top' : 'bottom'
    room.append(tail)
    document.body.append(room)
    const wake = tail.animate(keyframes, timing)
    wake.finished.then(() => room.remove(), () => room.remove())
    all.push(wake)
  }
  // Everything starts in the same frame as the edge.
  card.ready.then(
    () => {
      if (card.startTime !== null) for (const animation of all) animation.startTime = card.startTime
    },
    () => {},
  )
  return all
}
