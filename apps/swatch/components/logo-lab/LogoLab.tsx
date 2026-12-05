'use client'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { KeyboardEvent } from 'react'
import { Redo2, Undo2 } from 'lucide-react'
import { DEFAULTS, PRESETS as LOOK_OF, clean, effects, moving, pose, surprise as surpriseOf } from '@brgv/logo'
import type { Settings } from '@brgv/logo'
import { attach } from '@brgv/logo/attach'
import type { Attached } from '@brgv/logo/attach'
import type { Live } from '@brgv/logo/live'
import { GROUPS, KEEP_ON_PRESET, OFF, PRESETS } from '@brgv/logo/controls'
import type { Group } from '@brgv/logo/controls'
import { Button } from '@brgv/thread/ui/button'
import { Input } from '@brgv/thread/ui/input'
import { Label } from '@brgv/thread/ui/label'
import { Slider } from '@brgv/thread/ui/slider'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@brgv/thread/ui/tabs'
import { ScrollArea } from '@brgv/thread/ui/scroll-area'
import { Toggle } from '@brgv/thread/ui/toggle'
import { Page } from '@/components/Page'
import { FILL } from '@/lib/scroll'
import { GroupPanel } from './Panel'
import type { Actions } from './Panel'
import { SavePanel } from './Save'
import { store } from './store'

const ART = 'lab', SMALL = [480, 120, 32]
const TABS = [...GROUPS.map(g => [g.id, g.title] as const), ['save', 'Save'] as const]
type Status = ReturnType<Live['status']>

/** The playback state, read by the transport alone so the panel does not draw again every frame. */
function statusStore() {
  let v: Status = { playing: false, engaged: false, time: 0, total: 1, moving: false, allowed: true }
  const subs = new Set<() => void>()
  return {
    get: () => v,
    set(n: Status) {
      if (n.playing === v.playing && n.engaged === v.engaged && Math.abs(n.time - v.time) < .02 && n.total === v.total && n.moving === v.moving && n.allowed === v.allowed) return
      v = n; subs.forEach(f => f())
    },
    subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f) } },
  }
}
const describe = (s: Settings) => { const e = effects(s); return `Seed ${s.seed}: ${e.look.join(' and ')}. ${e.motion.join(', ').replace(/^./, c => c.toUpperCase())}.` }

/** The logo lab: the whole lab from brand design/logo-lab, on swatch with the design system's components. The live logo
 * is @brgv/logo's; the controls and their order are @brgv/logo/controls. */
export function LogoLab() {
  const [s, setS] = useState<Settings>(DEFAULTS)
  const S = useRef(s), svg = useRef<SVGSVGElement>(null), minis = useRef<(SVGSVGElement | null)[]>([]), player = useRef<Attached | null>(null)
  const status = useMemo(statusStore, []), st = useSyncExternalStore(status.subscribe, status.get, status.get)
  const [message, say] = useState(''), [tab, setTab] = useState('colour'), [sizes, setSizes] = useState(true), [seedText, setSeedText] = useState('1')
  const history = useRef({ undo: [] as string[], redo: [] as string[], committed: '', timer: 0 }), [hist, setHist] = useState({ undo: false, redo: false })
  const run = useCallback(<T,>(fn: (logo: Live) => T) => player.current?.run(fn), [])

  /* the look on the stage, and its history */
  const commit = useCallback(() => {
    const h = history.current; clearTimeout(h.timer); h.timer = 0
    const now = JSON.stringify(S.current)
    if (now !== h.committed) { h.undo.push(h.committed); if (h.undo.length > 100) h.undo.shift(); h.redo = []; h.committed = now }
    store.set('current', S.current); setHist({ undo: h.undo.length > 0, redo: false })
  }, [])
  const change = useCallback((patch: Partial<Settings>, ms = 0) => {
    const next = { ...S.current, ...structuredClone(patch), ...OFF }
    S.current = next; setS(next); run(L => L.set(next, ms))
    const h = history.current; clearTimeout(h.timer); h.timer = window.setTimeout(commit, 350); setHist(x => ({ ...x, undo: true }))
  }, [commit, run])
  const travel = useCallback((back: boolean) => {
    const h = history.current; if (h.timer) commit()
    const from = back ? h.undo : h.redo, to = back ? h.redo : h.undo; if (!from.length) return
    to.push(h.committed); h.committed = from.pop()!
    const next = { ...clean(JSON.parse(h.committed)), ...OFF }; S.current = next; setS(next); store.set('current', next)
    run(L => { L.set(next, 300); if (!moving(next)) L.stop() }); setHist({ undo: h.undo.length > 0, redo: h.redo.length > 0 })
  }, [commit, run])

  /* starting the stage */
  useEffect(() => {
    const saved = { ...clean(store.get('current')), ...OFF }, t = store.get('tab'), z = store.get('sizes')
    S.current = saved; setS(saved); history.current.committed = JSON.stringify(saved); setSeedText(String(saved.seed))
    if (typeof t === 'string' && TABS.some(([id]) => id === t)) setTab(t)
    if (z === false) setSizes(false)
    const a = attach(svg.current!, saved, {
      id: ART, motion: 'still',
      onDraw(viewBox, L) {
        status.set(L.status())
        const [, , w, h] = viewBox.split(' ').map(Number)
        for (const m of minis.current) if (m) { m.setAttribute('viewBox', viewBox); m.style.aspectRatio = `${w} / ${h}` }
      },
    })
    player.current = a
    if (!a.run(L => L.status().allowed)) say('Your system asks for less motion, so nothing moves until you press Play.')
    const flush = () => { if (history.current.timer) commit() }
    addEventListener('pagehide', flush)
    return () => { removeEventListener('pagehide', flush); a.destroy(); player.current = null }
  }, [commit, status])
  useEffect(() => { if (document.activeElement?.id !== 'seed') setSeedText(String(s.seed)) }, [s.seed])
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      const t = e.target as HTMLInputElement
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || /text|number/.test(t.type || '')) return
      e.preventDefault(); travel(!e.shiftKey)
    }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [travel])

  /* playback */
  const play = () => run(L => {
    if (L.play()) return say('')
    const c = L.settings, react = c.grab || c.echoReact !== 'none' || (c.mode !== 'white' && c.colourReact !== 'none')
    if (react) say(c.grab ? 'Motion is allowed. Press and hold the logo to move it.' : 'Motion is allowed. Move the pointer over the logo.')
    else { setTab('motion'); say('Pick an echo or colour motion first.') }
  })
  const motionPicked = () => run(L => {
    const c = S.current
    if (!moving(c)) return L.stop()
    if (c.echoMotion !== 'none' && c.echoMotion !== 'orbit' && !c.vanish && Math.max(...pose(c).counts) < 2) say('There is only one layer, so add echoes to see this move.')
    if (!L.status().allowed) return say('Your system asks for less motion. Press Play to see it.')
    L.stop(); L.play()
  })
  const settle = () => run(L => { L.stop(); if (moving(S.current) && !matchMedia('(prefers-reduced-motion: reduce)').matches) L.play() })

  /* what the panel asks for */
  const actions: Actions = {
    allowed: st.allowed,
    quick(patch) {
      const q = { ...patch }
      if (q.colourMotion !== 'none' && S.current.mode === 'white') q.mode = 'gradient'
      if (q.echoMotion && q.echoMotion !== 'none' && S.current.layers < 2) q.layers = 3
      change(q, 350); motionPicked()
    },
    wiggle() { if (!player.current?.wiggle()) say('Your system asks for less motion. Press Play first, then Wiggle it.') },
    reset(group: Group) {
      const p: Record<string, unknown> = {}
      for (const k of group.reset.keys) p[k] = structuredClone(DEFAULTS[k])
      change({ ...p, ...group.reset.also }, 400); if (group.id === 'motion') run(L => L.stop())
    },
    picked(key, value) {
      if (/Motion$/.test(key)) motionPicked()
      if (key === 'echoShow') say(value === 'held' ? 'Press and hold the logo to bring the echoes out.' : '')
      if ((key === 'echoReact' || key === 'colourReact') && value !== 'none') say(st.allowed ? 'Move the pointer over the logo to try it.' : 'Press Play to allow motion, then move the pointer over the logo.')
      if (key === 'grab' && value) say('Press and hold the logo, then move it about. The Wiggle it button does it for you.')
    },
  }
  const open = (next: Settings, name: string) => { change(next, 450); settle(); say(`Opened ${name}.`) }

  /* the top bar */
  const still = JSON.stringify(pose({ ...s, echoStyle: 'together' }))
  const presetOn = (id: keyof typeof LOOK_OF) => still === JSON.stringify(pose({ ...DEFAULTS, ...LOOK_OF[id], ...(id === 'white' ? { colors: s.colors } : {}) }))
  const preset = (id: keyof typeof LOOK_OF) => {
    const keep = Object.fromEntries(KEEP_ON_PRESET.map(k => [k, S.current[k]]))   // a starting point sets the picture, not the motion
    run(L => L.stop()); change({ ...DEFAULTS, ...keep, ...LOOK_OF[id], seed: S.current.seed }, 700)
  }
  const surprise = (seed: number) => {
    const look = surpriseOf(seed); run(L => L.stop()); change(look, 500); setSeedText(String(seed))
    if (st.allowed) { run(L => L.play()); say(describe(look)) } else say(`${describe(look)} Press Play to see it move.`)
  }
  const readSeed = () => { const v = Math.round(Number(seedText)); return seedText !== '' && Number.isFinite(v) ? Math.min(99999999, Math.max(0, v)) : S.current.seed }

  /* the stage's keys: the arrows act as the pointer, Escape lets go, Space plays */
  const stageKey = (e: KeyboardEvent) => {
    const d = ({ ArrowLeft: [-.06, 0], ArrowRight: [.06, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] } as Record<string, number[]>)[e.key]
    if (d) { e.preventDefault(); run(L => L.nudge(d[0], d[1])) }
    else if (e.key === 'Escape') { player.current?.letGo(); run(L => { L.point(null); if (L.settings.grab) L.sendHome() }) }
    else if (e.key === ' ') { e.preventDefault(); if (st.playing) run(L => L.pause()); else play() }
  }

  return (
    <Page className="lg:h-dvh lg:flex-none">
      <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
        <ScrollArea className={`min-w-0 flex-1 ${FILL}`}>
        <section aria-label="Logo" className="flex flex-1 flex-col gap-5 px-4 py-6 sm:px-8">
          <header className="flex flex-col gap-1">
            <h1 className="type-heading">Logo lab</h1>
            <p className="type-body text-muted-foreground">Make and move the brgv logo. Every look is drawn by the logo engine, @brgv/logo.</p>
          </header>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <div role="group" aria-label="Starting points" className="flex flex-wrap gap-2">
              {PRESETS.map(([id, name]) => <Toggle key={id} variant="outline" pressed={presetOn(id)} onPressedChange={() => preset(id)}>{name}</Toggle>)}
            </div>
            <div role="group" aria-label="Surprise" className="flex flex-wrap items-center gap-2">
              <Button onClick={() => surprise(1 + Math.floor(Math.random() * 999999))}>Surprise me</Button>
              <Label htmlFor="seed" className="type-caption font-medium">Seed</Label>
              <Input id="seed" type="number" min={0} max={99999999} step={1} value={seedText} className="w-28 type-mono"
                onChange={e => setSeedText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') surprise(readSeed()) }} />
              <Button variant="outline" onClick={() => surprise(readSeed())}>Use seed</Button>
              <Button variant="outline" onClick={() => { const d = new Date(); surprise(d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate()) }}>Today</Button>
            </div>
            <div role="group" aria-label="History" className="flex gap-2">
              <Button variant="outline" disabled={!hist.undo} onClick={() => travel(true)}><Undo2 data-icon="inline-start" />Undo</Button>
              <Button variant="outline" disabled={!hist.redo} onClick={() => travel(false)}><Redo2 data-icon="inline-start" />Redo</Button>
            </div>
          </div>

          <div tabIndex={0} role="group" aria-label="Logo preview. When a pointer reaction is on, the arrow keys act as the pointer and Escape lets go."
            className="relative aspect-[16/10] w-full rounded-(--control-radius) border border-transparent outline-none focus-visible:border-ring lg:aspect-auto lg:min-h-80 lg:flex-1"
            onKeyDown={stageKey} onFocus={e => { if (e.target === e.currentTarget && e.currentTarget.matches(':focus-visible')) run(L => L.nudge(0, 0)) }}
            onBlur={() => run(L => L.point(null))}>
            <svg ref={svg} xmlns="http://www.w3.org/2000/svg" role="img" aria-label="brgv logo" className="absolute top-4 left-4 h-[calc(100%-2rem)] w-[calc(100%-2rem)]" />
          </div>

          {sizes && (
            <div role="group" aria-label="The same look at small sizes" className="flex flex-wrap items-end gap-x-8 gap-y-4">
              {SMALL.map((w, i) => (
                <figure key={w} className="flex max-w-full flex-col gap-2">
                  <svg ref={el => { minis.current[i] = el }} aria-hidden="true" style={{ width: w }} className="h-auto max-w-full overflow-visible"><use href={`#${ART}-art`} /></svg>
                  <figcaption className="type-mono text-muted-foreground">{w} px</figcaption>
                </figure>
              ))}
            </div>
          )}

          <div role="group" aria-label="Playback" className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <Button className="w-20" onClick={() => (st.playing ? run(L => L.pause()) : play())}>{st.playing ? 'Pause' : 'Play'}</Button>
            <Button variant="outline" disabled={!st.engaged} onClick={() => run(L => L.stop())}>Back to still</Button>
            <Toggle variant="outline" pressed={sizes} onPressedChange={on => { setSizes(on); store.set('sizes', on); requestAnimationFrame(() => run(() => {})) }}>Small sizes</Toggle>
            <div className="flex min-w-60 flex-1 items-center gap-3">
              <Label htmlFor="moment" className="type-caption font-medium">Moment</Label>
              <Slider id="moment" aria-label="Moment" aria-valuetext={`${st.time.toFixed(1)} of ${st.total.toFixed(1)} seconds`} className="flex-1"
                min={0} max={st.total} step={st.total / 200} value={[st.time]} disabled={!st.moving} onValueChange={([t]) => run(L => L.seek(t))} />
              <output htmlFor="moment" className="type-mono whitespace-nowrap text-muted-foreground">{st.time.toFixed(1)} / {st.total.toFixed(1)} s</output>
            </div>
          </div>
          <p role="status" aria-live="polite" className="min-h-4 type-caption text-muted-foreground">{message}</p>
        </section>
        </ScrollArea>

        <ScrollArea className="border-t border-border lg:w-[460px] lg:shrink-0 lg:border-t-0 lg:border-l">
        <aside aria-label="Controls">
          <Tabs value={tab} onValueChange={t => { setTab(t); store.set('tab', t) }} className="gap-6 px-4 py-6 sm:px-6">
            <TabsList variant="line" className="w-full flex-wrap justify-start gap-x-1 gap-y-3 group-data-horizontal/tabs:h-auto lg:justify-between">
              {TABS.map(([id, title]) => <TabsTrigger key={id} value={id} className="flex-none px-1.5">{title}</TabsTrigger>)}
            </TabsList>
            {GROUPS.map(g => (
              <TabsContent key={g.id} value={g.id}>
                <GroupPanel group={g} s={s} change={change} actions={actions} />
              </TabsContent>
            ))}
            <TabsContent value="save">
              <SavePanel s={s} open={open} say={say} picture={bg => run(L => L.picture(bg)) ?? ''} />
            </TabsContent>
          </Tabs>
        </aside>
        </ScrollArea>
      </div>
    </Page>
  )
}
