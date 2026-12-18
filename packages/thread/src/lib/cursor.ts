/** brgv's cursor, drawn over the system's within a scope (`ui/cursor.tsx`). Settled by Bhargav on 2026-12-13 over
 * four study rounds (`brand design/platform/projects/brgv-io/cursor-study`):
 *
 * - At rest, a small dot exactly under the hand. While it moves, a comet tail of echoes follows its path and closes
 *   up into it when it stops, so a still cursor is only the dot. Over something white, as an ink card or the white
 *   pill, a white dot turns black, and its tail with it, so it never goes missing on it (Bhargav, 2026-12-16).
 * - Over words, a blue I-beam as tall as the line under it, with a small cap at each end. Selected words are blue.
 * - Over something to press, a blue ring grows out of the dot and wraps it, a few px off its edge, like a focus ring;
 *   the dot hides. Pressing tightens the ring. The ring is a pill around everything, a circle around an icon, words
 *   and the wheel menu's entries too (Bhargav, 2026-12-16).
 * - Over a field, the system's own cursor comes back, so typing and placing the caret stay exact.
 *
 * Only with a mouse or a pen: a touch screen keeps no cursor, and nothing is drawn when the system's colours are
 * forced. Under reduced motion there is no tail and nothing springs: the cursor is simply where the hand is. The
 * point itself is never late; only the tail and the ring follow. */

export type Colour = 'white' | 'grey' | 'blue' | 'red' | 'green' | 'violet'

export interface CursorLook {
  /** The dot's width, in px. */
  dot?: number
  /** The dot's colour. */
  colour?: Colour
  /** What a white or grey dot does over something white: turns black there, keeps a thin black edge everywhere, as a
   * system cursor does, or nothing. */
  overWhite?: 'turns dark' | 'dark edge' | 'nothing'
  /** How many echoes are in the tail; 0 for none. */
  echoes?: number
  /** How the tail follows: along the dot's own path, like a comet, or each echo on a spring behind the one before. */
  trail?: 'comet' | 'springs'
  /** Echoes drawn as filled dots, or as outlines like the logo's. */
  drawn?: 'filled' | 'outlines'
  /** How far behind each echo is along the path, in ms. */
  length?: number
  /** How much smaller each echo is than the one before, as a share of the dot. */
  taper?: number
  /** How much fainter the last echo is than the first: 0 none, 1 down to nothing. */
  fade?: number
  /** The echoes' colour: the dot's, the quiet grey, blue, or the four letter colours in the name's order. */
  echoColour?: "the dot's" | 'grey' | 'blue' | 'letters'
  /** The I-beam's height: the line it is over, or always 20 px. */
  caret?: 'the line' | 'fixed'
  /** How wide the I-beam's caps are, in px. */
  caps?: number
  /** Selected words in the brand's blue, or as the system shows them. */
  selection?: 'blue' | 'system'
  /** The ring's colour: blue, the colour of focus, or white, the colour of a button's own hover. */
  ring?: 'blue' | 'white'
  /** How far off the edge of what it wraps the ring stands, in px. */
  gap?: number
  /** How wide the ring's line is, in px. */
  line?: number
  /** The ring's shape: a pill around everything but a card, which keeps its own corners; or with the corners of
   * whatever it wraps. */
  shape?: 'pill' | 'its own'
  /** How the ring arrives: growing out of the dot, fading in where it stands, or there at once. */
  arrives?: 'from the dot' | 'fading in' | 'at once'
  /** Whether the dot hides or stays when the ring wraps something. */
  dotOnRing?: 'hides' | 'stays'
  /** What pressing does to the ring. */
  press?: 'tightens' | 'fills' | 'nothing'
}

/** The settled look. `components.ts` starts its controls at these values; a test holds the two together. */
export const CURSOR = {
  dot: 8,
  colour: 'white',
  overWhite: 'turns dark',
  echoes: 8,
  trail: 'comet',
  drawn: 'filled',
  length: 11,
  taper: 0.12,
  fade: 0.8,
  echoColour: "the dot's",
  caret: 'the line',
  caps: 8,
  selection: 'blue',
  ring: 'blue',
  gap: 3,
  line: 1.5,
  shape: 'pill',
  arrives: 'from the dot',
  dotOnRing: 'hides',
  press: 'tightens',
} as const satisfies Required<CursorLook>

const COLOURS: Record<Colour | 'grey', string> = {
  white: 'var(--foreground)',
  grey: 'var(--muted-foreground)',
  blue: 'var(--blue)',
  red: 'var(--red)',
  green: 'var(--green)',
  violet: 'var(--violet)',
}
const LETTERS = ['var(--blue)', 'var(--red)', 'var(--green)', 'var(--violet)']
const BLUE = 'var(--selected)'
/** What a white or grey dot becomes over something white: the black that words on a bright surface take. */
const DARK = 'var(--on-bright)'
const LIGHT_DOTS: string[] = [COLOURS.white, COLOURS.grey]

/** What the ring wraps: anything a person presses. */
export const PRESSABLE =
  'button:not(:disabled), a[href], summary, label[for], [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="checkbox"], [role="radio"], [role="switch"], [data-cursor="ring"]'
/** Where the system's own cursor comes back. */
export const FIELD = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], [data-cursor="system"]'

// The I-beam's height when it is not the line's, and the most a frame is stepped by after a pause, in ms.
const FIXED = 20
const FRAME = 50
// The dot and its tail ease from white to black and back rather than flick.
const FADE = 'transition:background-color 120ms,border-color 120ms'

type Kind = 'dot' | 'text' | 'ring' | 'field' | 'out'
type Box = { x: number; y: number; w: number; h: number; r: number }

/** A colour as sRGB, 0 to 1 each, with its alpha. */
export type Rgba = readonly [r: number, g: number, b: number, a: number]

/** Whether a stack of surfaces, the topmost first, comes out light enough that a white dot would go missing on it:
 * each is laid over the ones beneath until one is solid, and below them all is the page's black. Light is past 0.3
 * relative luminance, where black stands out from it more than white does by a clear margin. */
export function light(stack: readonly Rgba[]) {
  let k = stack.findIndex(c => c[3] >= 0.99)
  if (k < 0) k = stack.length
  let [r, g, b] = k < stack.length ? stack[k] : [0, 0, 0]
  for (let i = k - 1; i >= 0; i--) {
    const [cr, cg, cb, a] = stack[i]
    r = cr * a + r * (1 - a)
    g = cg * a + g * (1 - a)
    b = cb * a + b * (1 - a)
  }
  const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b) > 0.3
}

/** Any colour CSS can write, as sRGB: drawn into one pixel and read back, so oklch and colour mixes read too. */
const known = new Map<string, Rgba>()
let pixel: CanvasRenderingContext2D | null | undefined
function rgba(css: string): Rgba {
  const seen = known.get(css)
  if (seen) return seen
  pixel ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
  let out: Rgba = [0, 0, 0, 0]
  if (pixel) {
    pixel.clearRect(0, 0, 1, 1)
    pixel.fillStyle = '#0000'
    pixel.fillStyle = css
    pixel.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = pixel.getImageData(0, 0, 1, 1).data
    out = [r / 255, g / 255, b / 255, a / 255]
  }
  if (known.size > 256) known.clear()
  known.set(css, out)
  return out
}

/** The surfaces under the point, the topmost first, down to the first solid one. Everything there counts, not only
 * what holds the element under the point: the white pill's fill lies beside its thumb, not around it. A picture, a
 * canvas or a gradient cannot be read this way, so the stack stops there, as if on the page's black. */
function surfacesAt(x: number, y: number) {
  const stack: Rgba[] = []
  for (const el of document.elementsFromPoint(x, y)) {
    if (el instanceof HTMLImageElement || el instanceof HTMLCanvasElement || el instanceof HTMLVideoElement) break
    const style = getComputedStyle(el)
    if (style.backgroundImage !== 'none') break
    const paint = el instanceof SVGGeometryElement ? style.fill : style.backgroundColor
    if (!paint || paint === 'none' || paint.startsWith('url(')) continue
    const c = rgba(paint)
    if (c[3] === 0) continue
    stack.push(c)
    if (c[3] >= 0.99) break
  }
  return stack
}

/** What the ring follows the corners of when it is a pill elsewhere: a card, tall enough that a pill would be a
 * circle cutting across it. */
export const CARD = '[data-slot="card"],[data-slot="metal-card"]'

/** The ring's corners, in px, for a ring `w` by `h`: a pill, half its height (a circle when it is square), or the
 * corners of what it wraps (`own`, already off its edge by the gap) but never rounder than a pill. A card keeps its
 * own corners whatever the shape. */
export function corner(w: number, h: number, own: number, shape: Required<CursorLook>['shape'], card = false) {
  const pill = Math.min(w, h) / 2
  return shape === 'pill' && !card ? pill : Math.min(own, pill)
}

/** A step toward a goal that takes the same time whatever the frame rate. */
const toward = (share: number, dt: number) => 1 - Math.pow(1 - share, dt / 16.7)

function div(parent: HTMLElement, style: string) {
  const d = document.createElement('div')
  d.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;will-change:transform;' + style
  parent.append(d)
  return d
}
const place = (el: HTMLElement, x: number, y: number) => (el.style.transform = `translate(${x}px,${y}px)`)

/** The height of the line of words exactly under the point, or 0 if the point is not on words. */
function wordsAt(scope: HTMLElement, x: number, y: number) {
  const at = document as Document & { caretPositionFromPoint?(x: number, y: number): { offsetNode: Node; offset: number } | null }
  let node: Node | undefined
  let offset = 0
  if (at.caretPositionFromPoint) {
    const p = at.caretPositionFromPoint(x, y)
    node = p?.offsetNode
    offset = p?.offset ?? 0
  } else if (document.caretRangeFromPoint) {
    const r = document.caretRangeFromPoint(x, y)
    node = r?.startContainer
    offset = r?.startOffset ?? 0
  }
  if (!node || node.nodeType !== Node.TEXT_NODE || !scope.contains(node)) return 0
  const text = node as Text
  if (!text.data.trim()) return 0
  const range = document.createRange()
  // The letters either side of the caret position: the point is on words if it is on one of them.
  for (const start of [offset - 1, offset]) {
    if (start < 0 || start >= text.length) continue
    range.setStart(text, start)
    range.setEnd(text, start + 1)
    for (const r of range.getClientRects()) if (x >= r.left - 2 && x <= r.right + 2 && y >= r.top && y <= r.bottom) return r.height
  }
  return 0
}

/** Draws brgv's cursor while a mouse or pen is over `scope`, and hides the system's there. Returns a way to change
 * its look and a way to stop it. */
export function startCursor(scope: HTMLElement, first: CursorLook = {}) {
  let look: Required<CursorLook> = { ...CURSOR, ...first }
  const fine = matchMedia('(any-pointer: fine)')
  const forced = matchMedia('(forced-colors: active)')
  const still = matchMedia('(prefers-reduced-motion: reduce)')

  let layer: HTMLElement | undefined
  let dot: HTMLElement, ring: HTMLElement, caret: HTMLElement
  let tail: { el: HTMLElement; x: number; y: number }[] = []
  const path: { t: number; x: number; y: number }[] = []

  let x = 0
  let y = 0
  let kind: Kind = 'out'
  let target: HTMLElement | undefined
  // Whether what is under the point is white, so a white dot turns black there.
  let white = false
  let lineHeight = FIXED
  let pressed = 0
  let caretShown = 0
  let ringShown = 0
  let tailShown = 0
  let wrapped: HTMLElement | undefined
  const box: Box = { x: 0, y: 0, w: 0, h: 0, r: 0 }
  let raf = 0
  let last = 0

  function build() {
    layer = document.createElement('div')
    layer.setAttribute('aria-hidden', 'true')
    layer.dataset.slot = 'cursor-layer'
    layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;overflow:hidden'
    document.body.append(layer)
    ring = div(layer, 'border-style:solid;box-sizing:border-box;opacity:0')
    caret = div(layer, `width:2px;border-radius:1px;background:${BLUE};opacity:0`)
    // `div` pins each part to the top, so the bottom cap lets go of it there; with a height set, top would win.
    for (const end of ['top:0', 'top:auto;bottom:0']) div(caret, `${end};height:1.5px;border-radius:1px;background:${BLUE};will-change:auto`)
    tail = []
    dot = div(layer, `border-radius:50%;${FADE}`)
  }

  /** The tail, one element per echo, remade when their number changes. */
  function echoes() {
    if (!layer) return
    while (tail.length > look.echoes) tail.pop()!.el.remove()
    while (tail.length < look.echoes) tail.push({ el: div(layer, `border-radius:50%;box-sizing:border-box;opacity:0;${FADE}`), x, y })
    // The tail stays under the dot.
    layer.append(dot)
  }

  function sort(at: Element | null) {
    if (!at || !scope.contains(at)) return void ((kind = 'out'), (target = undefined))
    // A Cursor inside this one (an app's page around a cursor's own sheet) draws its part, and this one leaves it.
    if (at.closest(`[data-slot="cursor"]`) !== scope) return void ((kind = 'out'), (target = undefined))
    const field = at.closest(FIELD)
    if (field && scope.contains(field)) return void ((kind = 'field'), (target = undefined))
    const press = at.closest<HTMLElement>(PRESSABLE)
    if (press && scope.contains(press)) return void ((kind = 'ring'), (target = press))
    const height = wordsAt(scope, x, y)
    target = undefined
    if (height) {
      kind = 'text'
      lineHeight = height
    } else kind = 'dot'
    if (kind === 'dot' && look.overWhite === 'turns dark') white = light(surfacesAt(x, y))
  }

  // Whether the cursor is over the scope; `sort` changes it, which a reader of `kind` may not see.
  const drawn = () => kind !== 'out'

  function show(on: boolean) {
    if (on) scope.setAttribute('data-cursor-on', '')
    else scope.removeAttribute('data-cursor-on')
    if (layer) layer.style.display = on ? '' : 'none'
  }

  function moved(e: PointerEvent) {
    if (e.pointerType === 'touch' || !fine.matches || forced.matches) return show(false)
    if (!layer) {
      build()
      echoes()
    }
    const fresh = kind === 'out'
    x = e.clientX
    y = e.clientY
    sort(e.target as Element)
    if (fresh) settle()
    show(drawn())
    wake()
  }
  /** Everything at the point at once, as when the cursor first comes in. */
  function settle() {
    path.length = 0
    for (const echo of tail) Object.assign(echo, { x, y })
    Object.assign(box, { x, y, w: 0, h: 0, r: 0 })
  }
  function left() {
    kind = 'out'
    show(false)
  }
  function down(e: PointerEvent) {
    if (e.pointerType === 'touch') return
    moved(e)
    if (kind === 'ring') pressed = 1
  }
  // What is under a still cursor changes as the page scrolls under it.
  function scrolled() {
    if (kind === 'out') return
    sort(document.elementFromPoint(x, y))
    show(drawn())
    wake()
  }

  function frame(t: number) {
    const dt = Math.min(FRAME, last ? t - last : 16.7)
    last = t
    raf = 0
    if (!layer || kind === 'out') return void (last = 0)
    const calm = still.matches
    const ease = (share: number) => (calm ? 1 : toward(share, dt))
    pressed = Math.max(0, pressed - dt / 260)
    const squeeze = pressed > 0 ? Math.sin(pressed * Math.PI) : 0

    // The dot, exactly under the hand.
    const size = look.dot
    // A white or grey dot turns black over white, and its tail with it.
    const turned = look.overWhite === 'turns dark' && white
    const ink = (c: string) => (turned && LIGHT_DOTS.includes(c) ? DARK : c)
    const colour = ink(COLOURS[look.colour])
    const edge = look.overWhite === 'dark edge' && LIGHT_DOTS.includes(COLOURS[look.colour])
    const dotOn = kind === 'dot' || (kind === 'ring' && look.dotOnRing === 'stays')
    Object.assign(dot.style, {
      width: `${size}px`,
      height: `${size}px`,
      background: colour,
      boxShadow: edge ? `0 0 0 1px color-mix(in srgb, ${DARK} 70%, transparent)` : 'none',
      opacity: dotOn ? '1' : '0',
    })
    place(dot, x - size / 2, y - size / 2)

    // The tail: echoes of the dot behind it on its path, closed up into it when it stops.
    const now = performance.now()
    path.unshift({ t: now, x, y })
    while (path.length > 2 && now - path[path.length - 2].t > look.length * (look.echoes + 2)) path.pop()
    tailShown += ((dotOn && !calm ? 1 : 0) - tailShown) * toward(0.25, dt)
    tail.forEach((echo, i) => {
      if (look.trail === 'comet') {
        const want = now - (i + 1) * look.length
        let k = path.findIndex(p => p.t <= want)
        if (k < 0) k = path.length - 1
        const older = path[k]
        const newer = path[k - 1]
        if (newer && newer.t > older.t) {
          const f = (want - older.t) / (newer.t - older.t)
          echo.x = older.x + (newer.x - older.x) * f
          echo.y = older.y + (newer.y - older.y) * f
        } else Object.assign(echo, { x: older.x, y: older.y })
      } else {
        const ahead = i ? tail[i - 1] : { x, y }
        const k = ease(Math.max(0.06, 0.42 / Math.max(0.3, look.length / 18) - i * 0.035))
        echo.x += (ahead.x - echo.x) * k
        echo.y += (ahead.y - echo.y) * k
      }
      const width = Math.max(1.5, size * (1 - look.taper * (i + 1)))
      const tint = look.echoColour === 'letters' ? LETTERS[i % 4] : look.echoColour === "the dot's" ? colour : ink(COLOURS[look.echoColour])
      // An echo shows only once it has left the dot: echoes mark motion, never rest.
      const away = Math.min(1, Math.hypot(echo.x - x, echo.y - y) / (size * 0.75))
      const opacity = tailShown * away * Math.max(0.05, 1 - (look.fade * (i + 1)) / (look.echoes + 1))
      const outline = look.drawn === 'outlines'
      Object.assign(echo.el.style, {
        width: `${width}px`,
        height: `${width}px`,
        background: outline ? 'none' : tint,
        border: outline ? `${Math.max(0.75, 1.25 - i * 0.06)}px solid ${tint}` : '0',
        opacity: String(opacity),
      })
      place(echo.el, echo.x - width / 2, echo.y - width / 2)
    })

    // The I-beam, on the point, as tall as the line.
    caretShown += ((kind === 'text' ? 1 : 0) - caretShown) * ease(0.45)
    const tall = look.caret === 'the line' ? lineHeight : FIXED
    Object.assign(caret.style, { height: `${tall}px`, opacity: String(caretShown) })
    for (const cap of caret.children as HTMLCollectionOf<HTMLElement>) Object.assign(cap.style, { width: `${look.caps}px`, left: `${1 - look.caps / 2}px` })
    place(caret, x - 1, y - tall / 2)

    // The ring, wrapping what will be pressed.
    let goal: Box
    if (kind === 'ring' && target) {
      const r = target.getBoundingClientRect()
      const scale = target.offsetWidth ? r.width / target.offsetWidth : 1
      const gap = look.gap - (look.press === 'tightens' ? squeeze * 2 : 0)
      const w = r.width + gap * 2
      const h = r.height + gap * 2
      const card = target.matches(CARD)
      const own = look.shape === 'pill' && !card ? 0 : (parseFloat(getComputedStyle(target).borderTopLeftRadius) || 4) * scale + gap
      goal = { x: r.left - gap, y: r.top - gap, w, h, r: corner(w, h, own, look.shape, card) }
      if (wrapped !== target) {
        wrapped = target
        if (look.arrives !== 'from the dot') {
          Object.assign(box, goal)
          if (look.arrives === 'at once') ringShown = 1
          else ringShown = 0
        }
      }
    } else {
      wrapped = undefined
      goal = { x: x - size / 2, y: y - size / 2, w: size, h: size, r: size / 2 }
    }
    const grows = look.arrives === 'from the dot'
    if (kind === 'ring' || grows) {
      const k = grows ? ease(0.28) : 1
      for (const key of ['x', 'y', 'w', 'h', 'r'] as const) box[key] += (goal[key] - box[key]) * k
    }
    ringShown += ((kind === 'ring' ? 1 : 0) - ringShown) * (look.arrives === 'at once' || calm ? 1 : ease(grows ? 0.3 : 0.25))
    const ringColour = look.ring === 'blue' ? BLUE : COLOURS.white
    Object.assign(ring.style, {
      width: `${box.w}px`,
      height: `${box.h}px`,
      borderRadius: `${box.r}px`,
      borderWidth: `${look.line}px`,
      borderColor: ringColour,
      background: look.press === 'fills' && squeeze ? `color-mix(in srgb, ${ringColour} ${Math.round(squeeze * 18)}%, transparent)` : 'none',
      opacity: String(ringShown),
    })
    place(ring, box.x, box.y)

    wake()
  }
  function wake() {
    if (!raf && kind !== 'out') raf = requestAnimationFrame(frame)
  }

  const listen = { passive: true } as const
  scope.addEventListener('pointerover', moved, listen)
  scope.addEventListener('pointermove', moved, listen)
  scope.addEventListener('pointerdown', down, listen)
  scope.addEventListener('pointerleave', left, listen)
  addEventListener('scroll', scrolled, { passive: true, capture: true })
  if (look.selection === 'blue') scope.setAttribute('data-cursor-selection', 'blue')

  return {
    /** Changes its look; what is left out keeps its value. */
    set(next: CursorLook) {
      look = { ...look, ...next }
      echoes()
      if (look.selection === 'blue') scope.setAttribute('data-cursor-selection', 'blue')
      else scope.removeAttribute('data-cursor-selection')
      wake()
    },
    /** Takes it away and gives the scope back the system's cursor. */
    stop() {
      cancelAnimationFrame(raf)
      scope.removeEventListener('pointerover', moved)
      scope.removeEventListener('pointermove', moved)
      scope.removeEventListener('pointerdown', down)
      scope.removeEventListener('pointerleave', left)
      removeEventListener('scroll', scrolled, { capture: true })
      scope.removeAttribute('data-cursor-on')
      scope.removeAttribute('data-cursor-selection')
      layer?.remove()
      layer = undefined
    },
  }
}
