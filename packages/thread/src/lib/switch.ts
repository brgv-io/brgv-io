/** The switch's motion, apart from React so it can be tested. As the switch study settled (2026-12-15): the thumb
 * follows the finger, lands with a bump that passes the end a little, and three echoes trail it whenever it moves.
 * Where the thumb is, is a fraction of the way across: 0 off, 1 on, and a little past either end while it bumps. */

/** The spring the thumb lands on, per second: how hard it pulls toward where it is going, and how much it holds back.
 * Held back this little, it passes the end by about a quarter of the way and settles in under half a second. */
export const SPRING = { pull: 520, hold: 18 }

/** How far, in px, a press moves before it is a drag rather than a tap. */
export const MOVED = 4

/** How far past either end a finger can take the thumb, as a fraction of the way across. */
export const SLACK = 0.05

/** The echoes: how many trail the thumb, and how far back each one is from the one before, in ms. */
export const ECHO = { count: 3, apart: 32 }

/** How far, in px, an echo stands from the thumb before it shows in full; nearer, it fades into it. */
export const MERGE = 8

/** One step of the spring: where the thumb is and how fast it goes, `dt` seconds on. Close enough and slow enough, it
 * is where it is going, and still. */
export function settle(at: number, speed: number, goal: number, dt: number): [number, number] {
  const next = speed + ((goal - at) * SPRING.pull - speed * SPRING.hold) * dt
  const there = at + next * dt
  if (Math.abs(goal - there) < 0.0005 && Math.abs(next) < 0.01) return [goal, 0]
  return [there, next]
}

/** Where the thumb is when a drag that began with it at `from` has gone `dx` px, on a switch whose thumb travels
 * `travel` px from end to end. */
export function dragged(from: number, dx: number, travel: number): number {
  if (!(travel > 0)) return from
  return Math.min(1 + SLACK, Math.max(-SLACK, from + dx / travel))
}

/** Whether a switch let go of with its thumb at `at` lands on: past halfway, however fast it was flicked. */
export function landsOn(at: number): boolean {
  return at > 0.5
}

/** How strongly echo `i` (0 the nearest) of `count` shows, standing `distance` px from the thumb. */
export function shows(distance: number, i: number, count: number): number {
  return Math.min(1, Math.max(0, Math.abs(distance) / MERGE)) * (1 - i / (count + 1))
}

/** Where the thumb was at `time`, from what was seen of it, oldest first: the last place seen no later than `time`, or
 * the oldest if it was not seen that long ago. */
export function was(seen: readonly (readonly [time: number, at: number])[], time: number): number | undefined {
  for (let i = seen.length - 1; i >= 0; i--) if (seen[i][0] <= time) return seen[i][1]
  return seen[0]?.[1]
}
