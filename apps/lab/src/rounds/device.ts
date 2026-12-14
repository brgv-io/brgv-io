/* The device's name, as a round's Check numbers say where they were measured (W-029): what the device is, and what
   drew the lab on it, since the control center and a browser on the same Mac draw at different rates. "Mac · control
   center", "iPhone · Safari". A page can't read the computer's own name ("Mac mini"), so it is the kind of device. */

export interface Seen {
  /** The browser's user agent. */
  readonly agent: string
  /** Whether the lab is inside the control center. */
  readonly app: boolean
  /** How many touch points the screen has: an iPad says it is a Mac, and only this tells them apart. */
  readonly touches: number
}

function kind({ agent, touches }: Seen): string {
  if (/iPhone/.test(agent)) return 'iPhone'
  if (/iPad/.test(agent) || (/Macintosh/.test(agent) && touches > 1)) return 'iPad'
  if (/Macintosh|Mac OS X/.test(agent)) return 'Mac'
  if (/Android/.test(agent)) return 'Android'
  if (/Windows/.test(agent)) return 'Windows'
  if (/Linux|X11/.test(agent)) return 'Linux'
  return 'A device'
}

function drawnBy({ agent, app }: Seen): string {
  if (app) return 'control center'
  if (/Edg\//.test(agent)) return 'Edge'
  if (/Firefox\/|FxiOS/.test(agent)) return 'Firefox'
  if (/Chrome\/|CriOS|HeadlessChrome/.test(agent)) return 'Chrome'
  if (/Safari\//.test(agent)) return 'Safari'
  return 'a browser'
}

/** "Mac · control center", "iPhone · Safari", "Mac · Chrome". */
export const deviceName = (seen: Seen): string => `${kind(seen)} · ${drawnBy(seen)}`
