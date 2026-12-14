/** How smoothly the frame is drawn, read from the times of the animation frames that drew it. */
export interface Reading {
  /** Frames in the last second. */
  readonly live: number
  /** How long it has measured, in seconds. */
  readonly seconds: number
  /** Frames a second over all of it. */
  readonly average: number
  /** The fewest frames any whole second held, once one has passed. */
  readonly worst: number | null
  /** The longest gap between two frames, in ms. */
  readonly longest: number
  /** What the screen refreshes at as the page sees it: one over the median gap between frames, in Hz. */
  readonly refresh: number
}

/** How long the frame draws everything before it is measured, in ms. */
export const WARM = 2000

/** How many of the last gaps the refresh rate is read from. */
const RECENT = 240

/** Counts frames from the time of each (`requestAnimationFrame`'s `now`, in ms). It reads nothing until it has two. */
export function frameMeter() {
  let [first, last, frames, longest, bucket, inBucket, worst] = [0, 0, 0, 0, 0, 0, Infinity]
  let times: number[] = []
  let gaps: number[] = []
  return {
    tick(now: number) {
      if (frames === 0) first = now
      else {
        const gap = now - last
        longest = Math.max(longest, gap)
        gaps.push(gap)
        if (gaps.length > RECENT) gaps.shift()
      }
      last = now
      frames++
      times.push(now)
      while (times[0]! <= now - 1000) times.shift()
      const at = Math.floor((now - first) / 1000)
      if (at > bucket) {
        // A gap over whole seconds leaves seconds that held no frame.
        worst = Math.min(worst, at > bucket + 1 ? 0 : inBucket)
        ;[bucket, inBucket] = [at, 0]
      }
      inBucket++
    },
    read(): Reading | null {
      if (frames < 2) return null
      const seconds = (last - first) / 1000
      const sorted = [...gaps].sort((a, b) => a - b)
      return {
        live: times.length,
        seconds,
        average: (frames - 1) / seconds,
        worst: Number.isFinite(worst) ? worst : null,
        longest,
        refresh: 1000 / sorted[Math.floor(sorted.length / 2)]!,
      }
    },
    /** Starts again: when everything is in the frame, and after the page was hidden, so a pause is not a slow frame. */
    reset() {
      ;[first, last, frames, longest, bucket, inBucket, worst] = [0, 0, 0, 0, 0, 0, Infinity]
      times = []
      gaps = []
    },
  }
}

/** A reading in one line, for a terminal. */
export const lineOf = ({ seconds, average, worst, longest, refresh }: Reading, backend: string) =>
  `${Math.round(seconds)} s, ${average.toFixed(1)} average, ${worst ?? '–'} worst second, ${Math.round(longest)} ms longest frame, ${Math.round(refresh)} Hz, ${backend}`

/** A count of triangles, as the Check line and a round say it: "207 k triangles", "1.2 M triangles". */
export function trianglesOf(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')} M triangles`
  if (count >= 1000) return `${Math.round(count / 1000)} k triangles`
  return `${count} triangles`
}
