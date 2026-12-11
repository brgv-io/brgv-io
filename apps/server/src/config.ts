/* The server's settings, read from its environment and held to a Zod schema. In its container they come from
   compose.yaml and the untracked .env beside it; nothing secret is written in the repository. */
import { isIP } from 'node:net'
import { z } from 'zod'
import { sentencesOf } from '@brgv/world'

/** The port the server answers on. Not 3000, 3100 or 3200: those are brgv.io, swatch and the lab. */
export const PORT = 3300

/** Where the lab calls from: its Vite page while it is built, and the control center's window (Tauri) on the Mac and
 * the phone. A browser page from anywhere else cannot call the server. */
export const ORIGINS = ['http://localhost:3200', 'tauri://localhost', 'http://tauri.localhost']

/** The host names a call may be addressed to on the Mac mini itself. Other devices call through `tailscale serve`,
 * which passes on the Mac mini's ts.net name: that name is added in BRGV_HOSTS. A call to any other name is refused,
 * so a web page that points its own name at this Mac (DNS rebinding) is not answered. */
export const HOSTS = ['localhost', '127.0.0.1', '::1']

const list = z.string().transform(text => text.split(',').map(each => each.trim()).filter(Boolean))

/** A host name as a Host header names it: lower case, with no port and no final dot. */
const hostName = z.string().transform(name => name.toLowerCase().replace(/\.$/, '')).pipe(z.string().regex(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/, { error: 'must be host names, comma separated, such as mac-mini.example.ts.net, with no port.' }))

const Env = z.object({
  BRGV_DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, { error: 'must be a Postgres address, such as postgres://brgv:…@brgv-postgres:5432/brgv.' }),
  BRGV_PICTURES: z.string().startsWith('/', { error: 'must be the picture folder, as a full path.' }),
  BRGV_LISTEN: z.string().refine(address => isIP(address) !== 0, { error: 'must be an IP address.' }).default('127.0.0.1'),
  BRGV_PORT: z.coerce.number().int().min(1).max(65535).default(PORT),
  BRGV_HOSTS: list.pipe(z.array(hostName)).optional(),
  BRGV_ORIGINS: list.optional(),
})

export interface Config {
  readonly databaseUrl: string
  readonly pictures: string
  readonly listen: string
  readonly port: number
  /** The host names a call may be addressed to. */
  readonly hosts: readonly string[]
  /** The browser origins that may call. */
  readonly origins: readonly string[]
}

export type Read = { readonly ok: true; readonly config: Config } | { readonly ok: false; readonly problems: readonly string[] }

export function readConfig(env: Readonly<Record<string, string | undefined>>): Read {
  const given = Object.fromEntries(Object.entries(env).filter(([key, value]) => key.startsWith('BRGV_') && value !== ''))
  const parsed = Env.safeParse(given)
  if (!parsed.success) {
    return { ok: false, problems: sentencesOf(parsed.error, given, { whole: 'The settings', part: path => `The setting ${path}`, unknown: path => `There is no setting ${path}.` }) }
  }
  const e = parsed.data
  return {
    ok: true,
    config: {
      databaseUrl: e.BRGV_DATABASE_URL,
      pictures: e.BRGV_PICTURES,
      listen: e.BRGV_LISTEN,
      port: e.BRGV_PORT,
      hosts: [...new Set([...HOSTS, ...(e.BRGV_HOSTS ?? [])])],
      origins: e.BRGV_ORIGINS ?? ORIGINS,
    },
  }
}
