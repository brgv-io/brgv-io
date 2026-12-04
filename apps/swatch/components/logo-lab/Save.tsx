'use client'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { clean, pose, still, toSVG } from '@brgv/logo'
import type { Settings } from '@brgv/logo'
import { Button } from '@brgv/thread/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@brgv/thread/ui/card'
import { Input } from '@brgv/thread/ui/input'
import { Label } from '@brgv/thread/ui/label'
import { Switch } from '@brgv/thread/ui/switch'
import { store } from './store'

const HEADING = '[font:var(--type-label)] tracking-(--label-tracking) text-muted-foreground uppercase'
const API = '/logo-lab/api/looks'
interface Look { name: string; settings: Settings; file?: string }

export function download(name: string, text: string, type: string) {
  const u = URL.createObjectURL(new Blob([text], { type })), a = Object.assign(document.createElement('a'), { href: u, download: name })
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000)
}
const fileName = (name: string) => {
  const d = new Date(), p = (n: number) => String(n).padStart(2, '0')
  return (name.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, '-').replace(/^-+|-+$/g, '') || 'brgv-look') + `-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`
}

/** Export the picture, save the look as a file or keep it in the browser, open one, and make a video of it. */
export function SavePanel({ s, picture, open, say }: { s: Settings; picture: (background: boolean) => string; open: (settings: Settings, name: string) => void; say: (t: string) => void }) {
  const [background, setBackground] = useState(false), [name, setName] = useState(''), [saving, setSaving] = useState(false)
  const [kept, setKept] = useState<Look[]>([]), [folder, setFolder] = useState<Look[] | null>(null), [lastSaved, setLastSaved] = useState('')
  const fileInput = useRef<HTMLInputElement>(null), id = useId()

  useEffect(() => { const l = store.get('looks'); setKept(Array.isArray(l) ? l : []) }, [])
  const readFolder = useCallback(async () => {
    try { const r = await fetch(API, { cache: 'no-store' }); setFolder(r.ok ? (await r.json()).looks : null) } catch { setFolder(null) }
  }, [])
  useEffect(() => { readFolder(); addEventListener('focus', readFolder); return () => removeEventListener('focus', readFolder) }, [readFolder])

  const save = async () => {
    if (saving) return; setSaving(true)
    const body = { app: 'brgv-logo-lab', version: 1, name: name.trim(), settings: s }
    let r: Response | null = null, j: { file?: string; error?: string } | null = null
    try { r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); j = await r.json() } catch {}
    if (r?.ok && j?.file) { setName(''); setLastSaved(j.file); say(`Saved ${j.file} and its picture in logo-lab/looks.`) }
    else { const f = fileName(body.name); download(f, JSON.stringify(body, null, 2), 'application/json'); say(`${j?.error ? j.error + ' ' : 'The looks folder is only on the Mac with the brand folder. '}Downloaded ${f} instead.`) }
    setSaving(false); readFolder()
  }
  const keep = () => {
    const n = name.trim() || `Look ${kept.length + 1}`, next = [{ name: n, settings: s }, ...kept]
    if (store.set('looks', next)) { setKept(next); setName(''); say(`Kept ${n} in this browser.`) } else say('This browser would not keep it. Use Save settings.')
  }
  const remove = (i: number) => { const t = kept[i].name, next = kept.filter((_, j) => j !== i); store.set('looks', next); setKept(next); say(`Deleted ${t}.`) }
  const openFile = async (f: File) => {
    try { const j = JSON.parse(await f.text()); if (!j || j.app !== 'brgv-logo-lab' || !j.settings) throw 0; open(clean(j.settings), f.name) }
    catch { say('That file is not a logo lab settings file, so nothing changed.') }
  }
  const copy = async () => { try { await navigator.clipboard.writeText(picture(background)); say('SVG copied.') } catch { say('Copying was blocked by the browser. Use Download SVG.') } }

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-4">
        <h3 className={HEADING}>Export this picture</h3>
        <p className="type-caption text-muted-foreground">Saves exactly what is on the stage now, including a paused moment of the motion.</p>
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor={`${id}-bg`} className="type-caption font-medium">Include the black background</Label>
          <Switch id={`${id}-bg`} checked={background} onCheckedChange={setBackground} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => { download('brgv-logo.svg', picture(background), 'image/svg+xml'); say('SVG downloaded.') }}>Download SVG</Button>
          <Button variant="outline" onClick={copy}>Copy SVG</Button>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h3 className={HEADING}>Save this look</h3>
        <p className="type-caption text-muted-foreground">Saves every control, including motion, as a settings file with a picture beside it. The date and time are added to the name.</p>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-name`} className="type-caption font-medium">Name (optional)</Label>
          <div className="flex gap-2">
            <Input id={`${id}-name`} maxLength={60} placeholder="My look" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') save() }} />
            <Button disabled={saving} onClick={save}>Save settings</Button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={keep}>Keep in this browser only</Button>
          <Button variant="outline" onClick={() => fileInput.current?.click()}>Open a settings file</Button>
          <input ref={fileInput} type="file" accept=".json,application/json" className="sr-only" tabIndex={-1} aria-hidden="true"
            onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) openFile(f) }} />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h3 className={HEADING}>Looks folder</h3>
        <p className="type-caption text-muted-foreground">
          {folder === null ? 'The looks folder is only on the Mac with the brand folder, so Save settings downloads the file instead.'
            : folder.length ? 'Newest first, from logo-lab/looks. To remove one, delete its files in Finder.' : 'Nothing saved in logo-lab/looks yet.'}
        </p>
        {folder && folder.length > 0 && <Looks looks={folder} prefix="dir" open={open} />}
      </section>

      {kept.length > 0 && (
        <section className="flex flex-col gap-4">
          <h3 className={HEADING}>Kept in this browser</h3>
          <Looks looks={kept} prefix="kept" open={open} remove={remove} />
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h3 className={HEADING}>Video</h3>
        <p className="type-caption text-muted-foreground">Videos are made outside the page so every frame is exact. In a terminal in the brand folder, for this seed:</p>
        <Code>{`node logo-lab/video.js --seed ${s.seed} --out logo-lab/videos/seed-${s.seed}.mp4`}</Code>
        <p className="type-caption text-muted-foreground">Or for a saved look{lastSaved ? ' (the last one you saved)' : ''}:</p>
        <Code>{lastSaved ? `node logo-lab/video.js --settings logo-lab/looks/${lastSaved} --out logo-lab/videos/${lastSaved.replace(/\.json$/, '')}.mp4` : 'node logo-lab/video.js --settings logo-lab/looks/NAME.json --out logo-lab/videos/NAME.mp4'}</Code>
      </section>
    </div>
  )
}

const Code = ({ children }: { children: string }) => (
  <code className="block overflow-x-auto rounded-(--control-radius) border border-border px-3 py-2 type-mono whitespace-pre text-foreground">{children}</code>
)

function Looks({ looks, prefix, open, remove }: { looks: Look[]; prefix: string; open: (s: Settings, name: string) => void; remove?: (i: number) => void }) {
  return (
    <ul className="grid grid-cols-2 gap-3">
      {looks.map((look, i) => {
        const s = clean(look.settings)
        return (
          <li key={`${look.file ?? look.name}-${i}`}>
            <Card size="sm" className="h-full">
              <CardContent>
                <div aria-hidden="true" className="[&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: toSVG(pose(s), still(), { id: `${prefix}${i}_` }) }} />
              </CardContent>
              <CardHeader>
                <CardTitle className="type-caption font-medium break-words">{look.name}</CardTitle>
                {look.file && <CardDescription className="type-caption break-all">{look.file}</CardDescription>}
              </CardHeader>
              <CardFooter className="mt-auto flex flex-wrap gap-2">
                <Button size="sm" variant="outline" aria-label={`Open ${look.name}`} onClick={() => open(s, look.name)}>Open</Button>
                {remove && <Button size="sm" variant="ghost" aria-label={`Delete ${look.name}`} onClick={() => remove(i)}>Delete</Button>}
              </CardFooter>
            </Card>
          </li>
        )
      })}
    </ul>
  )
}
