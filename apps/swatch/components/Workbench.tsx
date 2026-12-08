'use client'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { Settings2 } from 'lucide-react'
import { Button } from '@brgv/thread/ui/button'
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from '@brgv/thread/ui/popover'
import { ScrollArea, ScrollBar } from '@brgv/thread/ui/scroll-area'
import { ToggleGroup, ToggleGroupItem } from '@brgv/thread/ui/toggle-group'
import { Page } from '@/components/Page'
import { COLUMN, SIDE, TEXT } from '@/lib/column'

type Props = {
  /** What is looked at: drawn in the frame. */
  children: ReactNode
  /** The page's name, its heading. */
  name: string
  /** What it is, in a line or two under the name. */
  says?: ReactNode
  /** What changes what the frame shows, given: the controls, beside the frame or under it. */
  controls?: ReactNode
  /** What belongs to the frame itself, such as playback: right under it, and kept in view with it on a large screen. */
  tools?: ReactNode
  /** What comes after, the full width of the page, such as the docs. */
  below?: ReactNode
}

/** A page to look at one thing and change it: the thing drawn in a bordered frame, its name, its controls, and below
 * them anything else, such as its docs. It is every item's page in swatch, and any page made like one.
 *
 * With controls, the frame stays in view while they are changed: pinned at the top on a small screen, with the
 * controls going under it, and on a large one standing at the left, as tall as the screen, with the name and the
 * controls in a column beside it. What belongs to the frame (`tools`) sits under it: in view with it on a large screen,
 * and scrolling with the controls on a small one, so the pinned frame stays small. Without controls, the page is one column: the frame, then the name. The page keeps clear of
 * the navigation's bar (`--bar`).
 *
 * The frame has settings of its own, behind a button in its top right corner (`FrameSettings`): it can be zoomed, to
 * look up close (`Zoom`), and slowed, to watch motion (`useSlow`). They change nothing but what the frame shows, and
 * live here only; nothing is saved. */
export function Workbench({ children, name, says, controls, tools, below }: Props) {
  const [zoom, setZoom] = useState(1)
  const [slow, setSlow] = useState(1)
  const frame = useRef<HTMLElement>(null)
  useSlow(frame, slow)

  const inside = (
    <>
      <Zoom zoom={zoom}>{children}</Zoom>
      <FrameSettings changed={[slow !== 1 && `${SPEEDS.find(o => o.value === slow)?.name} speed`, zoom !== 1 && `${zoom}× zoom`].filter(Boolean).join(' · ') || undefined}>
        <FrameSetting name="Speed" value={slow} onChange={setSlow} options={SPEEDS} />
        <FrameSetting name="Zoom" value={zoom} onChange={setZoom} options={ZOOMS} />
      </FrameSettings>
    </>
  )
  const frameProps = { ref: frame, 'aria-label': 'Preview', style: { '--slow': slow } as CSSProperties }
  const heading = (
    <>
      <h1 className="type-heading">{name}</h1>
      {says && <p className="type-body wrap-anywhere text-muted-foreground">{says}</p>}
    </>
  )

  return (
    <Page>
      <div className="flex flex-1 flex-col">
        {controls ? (
          <div className={`${SIDE} lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)] lg:items-start lg:gap-8 2xl:grid-cols-[minmax(0,1fr)_28rem]`}>
            {/* On a small screen this column is no box of its own, so the frame stays pinned all down the page. */}
            <div className="contents lg:sticky lg:top-0 lg:flex lg:h-svh lg:flex-col lg:gap-4 lg:py-8">
              <div data-pinned className="sticky top-0 z-20 bg-background pt-4 pb-3 sm:pt-8 lg:static lg:z-auto lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:p-0">
                <section {...frameProps} className="relative grid h-[clamp(10rem,40svh,22rem)] grid-rows-[minmax(0,1fr)] overflow-clip rounded-xl border lg:h-auto lg:min-h-0 lg:flex-1">
                  {inside}
                </section>
              </div>
              {tools && <div className="pt-2 lg:pt-0">{tools}</div>}
            </div>
            <div className="flex min-w-0 flex-col gap-8 pt-5 lg:pt-8">
              <header>{heading}</header>
              {controls}
            </div>
          </div>
        ) : (
          <>
            <div className={`${COLUMN} pt-4 sm:pt-8`}>
              <section {...frameProps} className="relative grid h-[clamp(16rem,60svh,24rem)] grid-rows-[minmax(0,1fr)] overflow-clip rounded-xl border sm:h-[clamp(20rem,60svh,28rem)] lg:h-[clamp(24rem,60svh,40rem)] 2xl:h-[clamp(28rem,65svh,60rem)]">
                {inside}
              </section>
              {tools && <div className="pt-4">{tools}</div>}
            </div>
            <header className={`${COLUMN} ${TEXT} pt-8`}>{heading}</header>
          </>
        )}
        {below}
      </div>
    </Page>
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

