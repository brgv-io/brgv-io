/* What the scripts read from Tailscale on the Mac mini, without changing anything: its ts.net name, and whether
   `tailscale serve` forwards https to the server. Nothing here is written into the repository. */
import { execFileSync } from 'node:child_process'

const COMMANDS = ['tailscale', '/Applications/Tailscale.app/Contents/MacOS/Tailscale']

/** The server's port on the Mac mini's localhost, where tailscale serve forwards to. */
export const LOCAL = 'http://127.0.0.1:3300'

function json(args: readonly string[]): any {
  for (const command of COMMANDS) {
    try {
      return JSON.parse(execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))
    } catch {}
  }
  return undefined
}

/** The Mac mini's ts.net name, such as mac-mini.example.ts.net: undefined without Tailscale or MagicDNS. */
export function tsName(): string | undefined {
  const name = json(['status', '--json'])?.Self?.DNSName
  return typeof name === 'string' && name.endsWith('.ts.net.') ? name.slice(0, -1) : typeof name === 'string' && name.endsWith('.ts.net') ? name : undefined
}

/** Whether tailscale serve forwards https on `name`, port 443, to the server. */
export function serving(name: string): boolean {
  const handlers = json(['serve', 'status', '--json'])?.Web?.[`${name}:443`]?.Handlers
  return Object.values(handlers ?? {}).some(handler => /^(http:\/\/)?(127\.0\.0\.1|localhost):3300\/?$/.test((handler as { Proxy?: string }).Proxy ?? ''))
}

/** The one command that sets tailscale serve up for the server, as Bhargav runs it on the Mac mini. */
export const SERVE = `tailscale serve --bg --https=443 ${LOCAL}`
