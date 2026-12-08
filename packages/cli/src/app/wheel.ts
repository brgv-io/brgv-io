/* One wheel's motion, as thread's Wheel turns (packages/thread/src/ui/wheel-menu.tsx), measured in entries rather
   than pixels: a terminal moves by whole rows, so the glide is the same curve, drawn on a coarser grid. */

// The same measures as the web wheel, in ms: how fast it closes the distance to where it is headed (the time to
// cover about two thirds of it), how long after the last input it comes to rest on the nearest entry, how long an
// entry stays in the middle before the wheel counts as resting on it.
export const EASE = 110
export const IDLE = 120
export const SETTLE = 90

/** How far one notch of a mouse wheel, or one event of a trackpad's scroll, turns it, in entries. */
export const NOTCH = 0.34

export class Wheel {
  /** Where the wheel is, and where it is headed: the index of the entry in the middle, between entries while it turns. */
  at: number
  to: number
  /** The entry its owner knows it rests on. */
  told: number
  readonly count: number
  /** When the layer arrived, for its entrance. */
  readonly born: number
  private idleFrom: number | undefined
  /** The entry a run of scrolling started from. */
  private scrolledFrom = 0
  private shown: number
  private shownFrom = 0
  /** Gliding to an entry it was given, which is nothing to tell. */
  private led = false

  constructor(count: number, rest: number, now: number) {
    this.count = count
    this.at = this.to = this.told = this.shown = rest
    this.born = now
  }

  private clamp = (i: number) => Math.max(0, Math.min(this.count - 1, i))

  /** A mouse wheel or trackpad: glide by `delta` entries, and come to rest on the nearest one once input stops. */
  scroll(delta: number, now: number) {
    if (this.idleFrom === undefined) this.scrolledFrom = Math.round(this.to)
    this.led = false
    this.to = this.clamp(this.to + delta)
    this.idleFrom = now
  }

  /** A key: one entry on, told at once, as a key is a choice with nothing to settle. */
  step(by: number): number | undefined {
    const to = this.clamp(Math.round(this.to) + by)
    if (to === Math.round(this.to)) return undefined
    this.go(to)
    return to
  }

  /** Glide to an entry, which the owner already knows. */
  go(index: number) {
    this.to = this.told = this.clamp(index)
    this.idleFrom = undefined
    this.led = true
  }

  /** Moves the wheel on to `now`. Returns the entry it has come to rest on, when someone turned it there. */
  tick(now: number, dt: number): number | undefined {
    if (this.idleFrom !== undefined && now - this.idleFrom >= IDLE) {
      this.idleFrom = undefined
      // A mouse's single notch is less than an entry; it still turns the wheel one, never back to where it was.
      const near = Math.round(this.to)
      this.to = near === this.scrolledFrom && this.to !== this.scrolledFrom ? this.clamp(near + Math.sign(this.to - near)) : near
    }
    this.at += (this.to - this.at) * (1 - Math.exp(-Math.min(dt, 50) / EASE))
    if (Math.abs(this.to - this.at) < 0.01) this.at = this.to
    const shown = Math.round(this.at)
    if (shown !== this.shown) {
      this.shown = shown
      this.shownFrom = now
    }
    if (this.led) {
      if (this.at === this.to) this.led = false
      return undefined
    }
    // Nothing but a person moves a terminal's wheel, so unlike the web, every move that was not led is a turn.
    if (shown === this.told || now - this.shownFrom < SETTLE) return undefined
    this.told = shown
    return shown
  }

  get moving() {
    return this.at !== this.to || this.idleFrom !== undefined || (!this.led && Math.round(this.at) !== this.told)
  }
}
