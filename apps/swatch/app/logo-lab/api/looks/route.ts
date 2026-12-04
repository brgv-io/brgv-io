/* The logo lab's looks folder, brand design/logo-lab/looks/, as its own server (logo-lab/server.js) offers it: the looks
   newest first, and saving a new one with its picture. Only while swatch runs in development on a Mac with the brand folder
   beside brgv-io; elsewhere the lab downloads the file instead. It only ever adds new files. */
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, unlinkSync } from 'node:fs'
import path from 'node:path'
import { clean, pose, still, surprise, toSVG } from '@brgv/logo'

const LOOKS = path.resolve(process.cwd(), '../../../brand design/logo-lab/looks'), MAX = 200000
const here = () => process.env.NODE_ENV === 'development' && existsSync(path.dirname(LOOKS))
const away = () => Response.json({ error: 'The looks folder is only on the Mac with the brand folder.' }, { status: 404 })
const slug = (t: string) => t.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, '-').replace(/^-+|-+$/g, '')
const stamp = (d: Date) => { const p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}` }
// The folder must be a real folder, so a link cannot send files elsewhere.
function folder() { mkdirSync(LOOKS, { recursive: true }); if (!lstatSync(LOOKS).isDirectory()) throw new Error('looks is not a folder') }

export async function GET() {
  if (!here()) return away()
  if (!existsSync(LOOKS)) return Response.json({ looks: [] })
  folder()
  const looks = readdirSync(LOOKS, { withFileTypes: true }).filter(f => f.isFile() && f.name.endsWith('.json') && !f.name.startsWith('.')).flatMap(f => {
    try {
      const full = path.join(LOOKS, f.name), st = statSync(full); if (st.size > MAX) return []
      const j = JSON.parse(readFileSync(full, 'utf8')); if (!j || j.app !== 'brgv-logo-lab' || !j.settings) return []
      return [{ file: f.name, name: String(j.name || f.name.slice(0, -5)).slice(0, 80), time: st.mtimeMs, settings: clean(j.settings) }]
    } catch { return [] }
  }).sort((a, b) => b.time - a.time).slice(0, 200)
  return Response.json({ looks })
}

export async function POST(request: Request) {
  if (!here()) return away()
  // Only the lab's own page may save: another website cannot send this origin, nor this type without asking.
  if (request.headers.get('origin') !== new URL(request.url).origin || !/^application\/json\b/.test(request.headers.get('content-type') ?? ''))
    return Response.json({ error: 'Only the logo lab page can save here.' }, { status: 403 })
  const text = await request.text()
  if (text.length > MAX) return Response.json({ error: 'That is too big for a settings file.' }, { status: 413 })
  let j: { app?: string; name?: unknown; settings?: unknown } | null = null
  try { j = JSON.parse(text) } catch {}
  if (!j || j.app !== 'brgv-logo-lab' || !j.settings || typeof j.settings !== 'object') return Response.json({ error: 'That is not a logo lab settings file.' }, { status: 400 })
  try {
    const s = clean(j.settings), d = new Date(); folder()
    const name = String(j.name || '').trim().slice(0, 60), same = JSON.stringify(clean(surprise(s.seed))) === JSON.stringify(s)
    const label = name || (same ? `seed ${s.seed}` : 'look')
    const base = Array.from(slug(label) || 'look').slice(0, 40).join('') + '-' + stamp(d)
    const body = JSON.stringify({ app: 'brgv-logo-lab', version: 1, name: label, saved: d.toISOString(), settings: s }, null, 2) + '\n'
    const svg = toSVG(pose(s), still(), { background: true })
    for (let i = 1; i < 1000; i++) {
      const b = base + (i > 1 ? '-' + i : ''), a = path.join(LOOKS, b + '.json'), p = path.join(LOOKS, b + '.svg')
      if (existsSync(p)) continue
      try { writeFileSync(a, body, { flag: 'wx' }) } catch (e) { if ((e as NodeJS.ErrnoException).code === 'EEXIST') continue; throw e }
      try { writeFileSync(p, svg, { flag: 'wx' }) } catch (e) { unlinkSync(a); throw e }
      return Response.json({ file: b + '.json', picture: b + '.svg', name: label }, { status: 201 })
    }
    return Response.json({ error: 'Too many looks with that name.' }, { status: 500 })
  } catch (e) {
    console.error((e as Error).message)
    return Response.json({ error: 'The looks folder could not be written to.' }, { status: 500 })
  }
}
