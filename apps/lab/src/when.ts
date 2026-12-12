/* Moments, as the lab says them: "today 14:02", "yesterday 09:30", "8 Dec 17:45", on the device's own clock. */

const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const dated = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

const midnight = (at: Date) => new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime()

/** The time of day: "14:02". */
export const timeOf = (iso: string): string => clock.format(new Date(iso))

/** The day: "today", "yesterday", "8 Dec", or "8 Dec 2025" in another year. */
export function dayOf(iso: string, now = new Date()): string {
  const at = new Date(iso)
  const days = Math.round((midnight(now) - midnight(at)) / 86_400_000)
  if (days === 0) return 'today'
  if (days === 1) return 'yesterday'
  return at.getFullYear() === now.getFullYear() ? date.format(at) : dated.format(at)
}

/** The day and the time: "today 14:02". */
export const whenOf = (iso: string, now = new Date()): string => `${dayOf(iso, now)} ${timeOf(iso)}`

/** The day as a sentence says it: "today", or "on 8 Dec". */
export const onDayOf = (iso: string, now = new Date()): string => {
  const day = dayOf(iso, now)
  return day === 'today' || day === 'yesterday' ? day : `on ${day}`
}
