'use client'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { Settings2 } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@brgv/thread/ui/button'
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from '@brgv/thread/ui/popover'
import { ScrollArea, ScrollBar } from '@brgv/thread/ui/scroll-area'
import { ToggleGroup, ToggleGroupItem } from '@brgv/thread/ui/toggle-group'

type Props = {
  /** What is looked at: drawn in the frame. */
  children: ReactNode
  /** The page's name, its heading. A page that names itself another way, as in `lead`, leaves it out. */
  name?: string
  /** What it is, in a line or two under the name. */
  says?: ReactNode
  /** What leads the column, above the name: a title row, the steps. On a small screen it stays pinned under the frame. */
  lead?: ReactNode
  /** What changes what the frame shows, given: the controls, beside the frame or under it. */
  controls?: ReactNode
  /** What belongs to the frame itself, such as playback: right under it, and kept in view with it on a large screen. */
  tools?: ReactNode
  /** What comes after, the full width of the page, such as the docs. */
  below?: ReactNode
  /** Which side the frame stands on, on a large screen, when it has controls beside it. */
  side?: 'left' | 'right'
  /** Classes for the page's width, to keep clear of what stands beside it. */
  className?: string
}

/** The page's width: a reading column on a small screen, and room for the frame to grow on a large one. */
const WIDTH = 'mx-auto w-full max-w-3xl px-4 sm:px-8 lg:max-w-[96rem]'

/** A page to look at one thing and change it: the thing drawn in a bordered frame, its name, its controls, and below
 * them anything else, such as its docs. It is every item's page in swatch, a world's page in the lab, and any page made
 * like one. It is the page's contents, not the page: put it in what scrolls, as tall as the screen.
 *
 * With controls, the frame stays in view while they are changed: pinned at the top on a small screen, with the
 * controls going under it, and on a large one standing at one side (`side`), as tall as the screen, with the name and the
 * controls in a column beside it. What belongs to the frame (`tools`) sits under it: in view with it on a large screen,
 * and scrolling with the controls on a small one, so the pinned frame stays small. What leads the column (`lead`) stays
 * pinned under the frame on a small screen. Without controls, the page is one column: the frame, then the name.
 *
 * The frame has settings of its own, behind a button in its top right corner (`FrameSettings`): it can be zoomed, to
 * look up close (`Zoom`), and slowed, to watch motion (`useSlow`). They change nothing but what the frame shows, and
 * live here only; nothing is saved. */
export function Workbench({ children, name, says, lead, controls, tools, below, side = "left", className }: Props) {
  const right = side === 'right'
  return (
    <div data-slot="workbench" data-side={controls ? side : undefined} className="flex flex-1 flex-col">
      {controls ? (
        <div className={cn(WIDTH, '[--frame:clamp(10rem,40svh,22rem)] lg:grid lg:items-start lg:gap-8', right ? 'lg:grid-cols-[minmax(20rem,24rem)_minmax(0,1fr)] 2xl:grid-cols-[28rem_minmax(0,1fr)]' : 'lg:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)] 2xl:grid-cols-[minmax(0,1fr)_28rem]', className)}>
          {/* On a small screen this column is no box of its own, so the frame stays pinned all down the page. */}
          <div className={cn('contents lg:sticky lg:top-0 lg:flex lg:h-svh lg:flex-col lg:gap-4 lg:py-8', right && 'lg:col-start-2 lg:row-start-1')}>
            <div data-pinned className="sticky top-0 z-20 bg-background pt-4 pb-3 sm:pt-8 lg:static lg:z-auto lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:p-0">
              <Frame className="h-(--frame) lg:h-auto lg:min-h-0 lg:flex-1">{children}</Frame>
            </div>
            {tools && <div className="pt-2 lg:pt-0">{tools}</div>}
          </div>
          <div className={cn('flex min-w-0 flex-col gap-8 pt-5 lg:pt-8', right && 'lg:col-start-1 lg:row-start-1')}>
            {/* Under the pinned frame, which is the frame's height and the room above and below it. */}
            {lead && <div data-lead className="sticky top-[calc(var(--frame)+1.75rem)] z-20 bg-background pb-3 sm:top-[calc(var(--frame)+2.75rem)] lg:static lg:z-auto lg:pb-0">{lead}</div>}
            {(name || says) && <header><Heading name={name} says={says} /></header>}
            {controls}
          </div>
        </div>
      ) : (
        <>
          <div className={cn(WIDTH, 'pt-4 sm:pt-8', className)}>
            <Frame className="h-[clamp(16rem,60svh,24rem)] sm:h-[clamp(20rem,60svh,28rem)] lg:h-[clamp(24rem,60svh,40rem)] 2xl:h-[clamp(28rem,65svh,60rem)]">{children}</Frame>
            {tools && <div className="pt-4">{tools}</div>}
          </div>
          {/* Text under the frame keeps a reading width, on the frame's left edge. */}
          {(name || says) && <header className={cn(WIDTH, 'pt-8 *:max-w-3xl', className)}><Heading name={name} says={says} /></header>}
        </>
      )}
      {below}
    </div>
  )
}

/** The page's name and what it is. */
function Heading({ name, says }: Pick<Props, 'name' | 'says'>) {
  return (
    <>
      {name && <h1 className="type-heading">{name}</h1>}
      {says && <p className="type-body wrap-anywhere text-muted-foreground">{says}</p>}
    </>
  )
}

/** The frame: what is looked at, in a bordered box, with the frame's own settings in its top right corner. */
function Frame({ className, children }: { className: string; children: ReactNode }) {
  const [zoom, setZoom] = useState(1)
  const [slow, setSlow] = useState(1)
  const frame = useRef<HTMLElement>(null)
  useSlow(frame, slow)
  return (
    <section ref={frame} aria-label="Preview" style={{ '--slow': slow } as CSSProperties} className={cn('relative grid grid-rows-[minmax(0,1fr)] overflow-clip rounded-xl border', className)}>
      <Zoom zoom={zoom}>{children}</Zoom>
      <FrameSettings changed={[slow !== 1 && `${SPEEDS.find(o => o.value === slow)?.name} speed`, zoom !== 1 && `${zoom}× zoom`].filter(Boolean).join(' · ') || undefined}>
        <FrameSetting name="Speed" value={slow} onChange={setSlow} options={SPEEDS} />
        <FrameSetting name="Zoom" value={zoom} onChange={setZoom} options={ZOOMS} />
      </FrameSettings>
    </section>
  )
}

type Option = { value: number; name: string; says: string }

// How much the frame can be zoomed.
const ZOOMS: Option[] = [1, 2, 4, 8].map(z => ({ value: z, name: `${z}×`, says: `${z * 100}%` }))

// How much the frame's motion can be slowed: how many times slower it plays.
const SPEEDS: Option[] = [
  { value: 1, name: '1×', says: 'Full speed' },
  { value: 4, name: '¼×', says: 'A quarter of the speed' },
  { value: 10, name: '⅒×', says: 'A tenth of the speed' },
]

/** The frame's own settings, behind a button in its top right corner that opens them over the page. The button says
 * which settings are not at full speed and 1×, so a slowed or zoomed frame is never mistaken for the item itself. */
function FrameSettings({ children, changed }: { children: ReactNode; changed?: string }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size={changed ? 'default' : 'icon'} aria-label={changed ? `Frame settings: ${changed}` : 'Frame settings'}
          className="absolute top-3 right-3 z-10 bg-background/80 backdrop-blur-sm [&_svg:not([class*=size-])]:size-5">
          <Settings2 aria-hidden="true" />
          {changed && <span className="type-mono">{changed}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto gap-4 p-4">
        <PopoverHeader>
          <PopoverTitle className="type-caption font-medium">Frame</PopoverTitle>
          <PopoverDescription className="type-caption">Changes only what the frame shows, not the item.</PopoverDescription>
        </PopoverHeader>
        <div className="grid grid-cols-[auto_auto] items-center gap-x-4 gap-y-3">{children}</div>
      </PopoverContent>
    </Popover>
  )
}

/** One of the frame's own settings, its name beside its options. */
function FrameSetting({ name, value, onChange, options }: { name: string; value: number; onChange: (value: number) => void; options: Option[] }) {
  return (
    <div className="contents">
      <span aria-hidden="true" className="type-caption text-muted-foreground">{name}</span>
      <ToggleGroup type="single" variant="outline" aria-label={name} value={String(value)} onValueChange={next => next && onChange(Number(next))}>
        {options.map(option => (
          <ToggleGroupItem key={option.value} value={String(option.value)} aria-label={option.says} className="type-mono">
            {option.name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}

/** Plays everything in `frame` `slow` times slower, and nothing outside it. The design system's own motion reads the
 * frame's `--slow` as it starts (`slowAt` in thread's `lib/echo.ts`), echoes stepped by hand included; every other
 * animation and transition in the frame is slowed here, each frame, as it appears. What opens over the page instead
 * of in the frame, such as a menu, plays at full speed. */
function useSlow(frame: RefObject<HTMLElement | null>, slow: number) {
  useEffect(() => {
    const box = frame.current
    if (!box) return
    const rate = 1 / slow
    let tick = 0
    const pace = () => {
      for (const animation of box.getAnimations({ subtree: true })) if (animation.playbackRate !== rate) animation.playbackRate = rate
      // Back at full speed, once is enough.
      if (slow !== 1) tick = requestAnimationFrame(pace)
    }
    pace()
    return () => cancelAnimationFrame(tick)
  }, [frame, slow])
}

/** The frame's contents as a magnifier: laid out at the frame's size, as at 1×, and drawn `zoom` times larger, to be
 * scrolled around. Changing the zoom keeps the middle of the view where it is. A canvas is drawn larger as a picture,
 * so it blurs. */
function Zoom({ zoom, children }: { zoom: number; children: ReactNode }) {
  const pan = useRef<HTMLDivElement>(null)
  const was = useRef(zoom)
  useLayoutEffect(() => {
    const box = pan.current
    if (!box || was.current === zoom) return
    const by = zoom / was.current
    was.current = zoom
    box.scrollLeft = (box.scrollLeft + box.clientWidth / 2) * by - box.clientWidth / 2
    box.scrollTop = (box.scrollTop + box.clientHeight / 2) * by - box.clientHeight / 2
  }, [zoom])
  return (
    <ScrollArea viewport={{ ref: pan, 'data-zoom': zoom, className: zoom > 1 ? 'overscroll-contain' : 'overflow-hidden!' }}
      className="size-full [&>[data-slot=scroll-area-viewport]>div]:block! [&>[data-slot=scroll-area-viewport]>div]:size-full">
      <div style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}>
        <div className="origin-top-left" style={{ width: `${100 / zoom}%`, height: `${100 / zoom}%`, transform: zoom > 1 ? `scale(${zoom})` : undefined }}>
          {children}
        </div>
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  )
}

