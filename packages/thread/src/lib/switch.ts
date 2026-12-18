/** The switch's motion, apart from React so it can be tested. As the switch study settled (2026-12-15): the thumb
 * follows the finger and lands with a bump that passes the end a little. Whenever it moves it smears, as everything
 * in thread does (`lib/echo.ts`, the echo study, 2026-12-15).
 * Where the thumb is, is a fraction of the way across: 0 off, 1 on, and a little past either end while it bumps. */

/** The spring the thumb lands on, per second: how hard it pulls toward where it is going, and how much it holds back.
 * Held back this little, it passes the end by about a quarter of the way and settles in under half a second. */
export const SPRING = { pull: 520, hold: 18 }

/** How far, in px, a press moves before it is a drag rather than a tap. */
export const MOVED = 4

/** How far past either end a finger can take the thumb, as a fraction of the way across. */
export const SLACK = 0.05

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
