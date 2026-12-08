'use client'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { EXPRESSIONS, GESTURES, express, type Expression } from '@brgv/voice'
import type { VoiceData } from '@brgv/voice/package'
import { speak } from '@brgv/voice/speak'
import { NAME, checkVoice } from '@brgv/voice/voices'
import { Button } from '@brgv/thread/ui/button'
import { Input } from '@brgv/thread/ui/input'
import { Label } from '@brgv/thread/ui/label'
import { useFrame } from '@/lib/frame'

/** The picture's own units, and the pitches it runs between, Hz: the same for every voice, so a deep one sits low. */
const W = 1000, H = 300, LOW = 50, HIGH = 1400
const RULES = [100, 200, 400, 800]
/** A syllable's ending in three parts, each from and to a share of its time, and how much of the stroke is left in it. */
const TAIL = [[0, 0.2, 0.55], [0.2, 0.5, 0.3], [0.5, 1, 0.12]] as const
/** Where the word that a voice was kept waits, across the reloads its file changing causes, and for how long, ms. */
const KEPT = 'swatch.voice.kept', FRESH = 15000
/** How long it is quiet between one sound and the next, while the frame loops, ms. */
const BETWEEN = 700
const y = (hz: number) => H - (Math.log2(Math.min(HIGH, Math.max(LOW, hz)) / LOW) / Math.log2(HIGH / LOW)) * H

function download(name: string, text: string) {
  const u = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = Object.assign(document.createElement('a'), { href: u, download: name })
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000)
}

/** One voice making an expression: the sound drawn as it will be, each note a stroke from its first pitch to its last,
 * as thick as it is loud, breath as a dotted one, and how it ends after it: a thin stroke that fades, as long as the
 * sound takes to die away. Each expression's button plays it, as the controls have the voice now. While the frame
 * loops it plays it again and again, each time as the controls have the voice by then, so a voice can be changed
 * while it is heard, until Stop; the frame's seed moves it a little in pitch and pace. Keep writes the voice as the
 * controls have it into the package's voices, under the name given: its own name replaces it, a new name adds one. */
export function VoiceView({ data }: { data: unknown }) {
  const { name, voice, expression } = data as VoiceData
  const id = useId()
  const [made, setMade] = useState<Expression>(expression)
  useEffect(() => setMade(expression), [expression])
  const { loop, seed } = useFrame()
  const said = useMemo(() => express(made, voice, seed), [made, voice, seed])
  // The picture runs to where the last sound has died away, a little past the end of the last note.
  const total = Math.max(1, said.total + (said.syllables.at(-1)?.tail ?? 0))
  const x = (ms: number) => (ms / total) * W

  // Playing: the sound, and where in it it is, ms, while it lasts.
  const audio = useRef<AudioContext | null>(null)
  const [at, setAt] = useState<number | null>(null)
  const tick = useRef(0)
  useEffect(() => () => { cancelAnimationFrame(tick.current); void audio.current?.close() }, [])
  const [speaking, setSpeaking] = useState(false)
  // What a round is played from: the sound, the voice and the loop as they are when it begins, not when it was pressed.
  const live = useRef({ said, voice, loop })
  useEffect(() => { live.current = { said, voice, loop } })
  const stop = () => {
    cancelAnimationFrame(tick.current)
    void audio.current?.close()
    audio.current = null
    setAt(null)
    setSpeaking(false)
  }
  const play = (e: Expression) => {
    setMade(e)
    live.current = { ...live.current, said: express(e, live.current.voice, seed) }
    const ctx = (audio.current ??= new AudioContext())
    void ctx.resume()
    cancelAnimationFrame(tick.current)
    setSpeaking(true)
    const round = () => {
      const { said, voice } = live.current
      if (!said.total) return stop()
      const from = ctx.currentTime + 0.03
      speak(ctx, said, voice, from)
      const step = () => {
        const t = (ctx.currentTime - from) * 1000
        const over = t > said.total + 150
        if (over && !live.current.loop) return stop()
        if (t > said.total + BETWEEN) return round()
        setAt(over ? null : Math.max(0, t))
        tick.current = requestAnimationFrame(step)
      }
      tick.current = requestAnimationFrame(step)
    }
    round()
  }

  // Keeping: under a name, in the package's file where swatch can write it, else as a file to download.
  const [as, setAs] = useState(name)
  const [note, setNote] = useState('')
  useEffect(() => {
    try {
      const kept = JSON.parse(sessionStorage.getItem(KEPT) ?? 'null') as { name: string; note: string; at: number } | null
      if (!kept || Date.now() - kept.at > FRESH) return sessionStorage.removeItem(KEPT)
      if (kept.name === name) setNote(kept.note)
      else window.location.replace(`/voice/${kept.name}`)
    } catch {}
  }, [name])
  const [keeping, setKeeping] = useState(false)
  const keep = async () => {
    if (keeping) return
    if (!NAME.test(as)) return setNote('A name is lower case letters, digits and dashes, beginning with a letter.')
    setKeeping(true)
    const body = { name: as, voice: checkVoice(voice) }
    let r: Response | null = null, j: { name?: string; replaced?: boolean; error?: string } | null = null
    try { r = await fetch('/api/voices', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); j = await r.json() } catch {}
    if (r?.ok && j?.name) {
      // The file changing reloads the page in development, so the word that it was kept waits for the page after.
      const kept = j.replaced ? `Kept: ${j.name} now sounds like this, wherever it is used.` : `Kept as a new voice, ${j.name}. This is its page.`
      setNote(kept)
      try { sessionStorage.setItem(KEPT, JSON.stringify({ name: j.name, note: kept, at: Date.now() })) } catch {}
      if (j.name !== name) window.location.assign(`/voice/${j.name}`)
    }
    else { download(`${as}.voice.json`, JSON.stringify(body, null, 2) + '\n'); setNote(`${r?.status === 404 ? 'Voices are kept only where swatch runs beside its packages. ' : j?.error ? `${j.error} ` : ''}Downloaded ${as}.voice.json instead.`) }
    setKeeping(false)
  }

  return (
    <div className="grid h-full grid-rows-[minmax(0,1fr)_auto] gap-4 bg-background p-4 text-foreground sm:p-8">
      <div className="grid min-h-0 grid-rows-[minmax(0,1fr)_auto] gap-3">
        <svg role="img" aria-label={`${made} as ${name} makes it: ${said.syllables.length} notes over ${(said.total / 1000).toFixed(1)} seconds`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full overflow-visible">
          <g stroke="currentColor" strokeOpacity={0.16} strokeWidth={1} strokeDasharray="2 6" vectorEffect="non-scaling-stroke">
            {RULES.map(hz => <line key={hz} x1={0} x2={W} y1={y(hz)} y2={y(hz)} vectorEffect="non-scaling-stroke" />)}
          </g>
          <g stroke="currentColor" strokeLinecap="round" fill="none">
            {said.syllables.map((s, i) => {
              const breath = s.onset === 'hiss' ? s.lead : 0
              return (
                <g key={i} strokeOpacity={at !== null && at >= s.at && at < s.at + s.ms ? 1 : 0.6}>
                  {breath > 0 && <line x1={x(s.at)} x2={x(s.at + breath)} y1={y(s.from)} y2={y(s.from)} strokeWidth={2} strokeDasharray="1 5" vectorEffect="non-scaling-stroke" />}
                  {breath < s.ms && <line x1={x(s.at + breath)} x2={x(s.at + s.ms)} y1={y(s.from)} y2={y(s.to)} strokeWidth={2 + 6 * s.gain} vectorEffect="non-scaling-stroke" />}
                  {breath < s.ms && s.tail > 0 && TAIL.map(([from, to, strength]) => {
                    const after = (part: number) => s.to * 2 ** (((s.to > s.from * 1.03 ? 0.3 : -1) * Math.min(1, s.tail / 220) * part) / 12)
                    return <line key={from} x1={x(s.at + s.ms + s.tail * from)} x2={x(s.at + s.ms + s.tail * to)} y1={y(after(from))} y2={y(after(to))} strokeWidth={(2 + 6 * s.gain) * strength} strokeOpacity={strength} strokeLinecap="butt" vectorEffect="non-scaling-stroke" />
                  })}
                </g>
              )
            })}
          </g>
          {at !== null && <line x1={x(at)} x2={x(at)} y1={0} y2={H} className="stroke-primary" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />}
        </svg>
        <div className="flex items-baseline justify-between gap-4">
          <p className="type-caption text-muted-foreground"><span className={at !== null ? 'text-foreground' : undefined}>{made[0].toUpperCase() + made.slice(1)}</span>: {GESTURES[made].says}</p>
          <p className="shrink-0 type-mono text-muted-foreground">{said.syllables.length} notes · {(said.total / 1000).toFixed(1)} s · {RULES[0]}–{RULES.at(-1)} Hz ruled</p>
        </div>
      </div>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex flex-wrap items-end gap-2">
          {EXPRESSIONS.map(e => <Button key={e} size="sm" variant={e === made ? 'default' : 'secondary'} aria-pressed={e === made} onClick={() => play(e)}>{e[0].toUpperCase() + e.slice(1)}</Button>)}
          {speaking && <Button size="sm" variant="outline" onClick={stop}>Stop</Button>}
        </div>
        <div className="flex items-end gap-2">
          <div className="flex w-40 flex-col gap-1">
            <Label htmlFor={`${id}-name`} className="type-caption font-medium">Keep as</Label>
            <Input id={`${id}-name`} value={as} maxLength={31} spellCheck={false} onChange={e => setAs(e.target.value.toLowerCase())} onKeyDown={e => { if (e.key === 'Enter') keep() }} />
          </div>
          <Button variant="outline" disabled={keeping} onClick={keep}>Keep voice</Button>
        </div>
        <p aria-live="polite" className="min-h-4 type-caption text-muted-foreground lg:col-span-2">{note}</p>
      </div>
    </div>
  )
}
