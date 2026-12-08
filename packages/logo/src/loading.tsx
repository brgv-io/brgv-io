'use client'
/* The loading screen: a bare terminal, where brgv is typed a letter at a time in the main look (the gradient outline),
   and the cursor then blinks after it for as long as the wait lasts. The typing is CSS, so it plays from the first
   paint, before any script has run; React only lays it out. */
import { useId, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Settings } from './engine.ts';
import { LOOKS } from './kit.ts';
import { BLINK_MS, KEYS, TYPED_MS, typing } from './typing.ts';

export interface LoadingProps {
  /** What a screen reader says, and the terminal's title bar shows. */
  label?: string;
  /** The terminal's title. */
  title?: string;
  /** Start with the word already typed and only the cursor blinking, for a wait the visitor has seen typed before. */
  typed?: boolean;
  /** The look the word is typed in; the main look, the gradient outline, unless given. */
  look?: keyof typeof LOOKS;
  /** Settings laid over the look. */
  settings?: Partial<Settings>;
  className?: string;
  style?: CSSProperties;
}

const CSS = `
.brgv-loading{display:grid;place-items:center;width:100%;height:100%;min-height:inherit;padding:16px;box-sizing:border-box;background:var(--background,#000)}
.brgv-loading-term{width:min(520px,100%);border:1px solid var(--border,#ffffff26);border-radius:var(--radius,10px);background:var(--background,#000);overflow:hidden}
.brgv-loading-bar{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;padding:8px 12px;border-bottom:1px solid var(--border,#ffffff26);font:var(--type-mono,400 12px/16px monospace);color:var(--muted-foreground,#c4c4c4)}
.brgv-loading-dots{display:flex;gap:6px}
.brgv-loading-dots i{width:8px;height:8px;border-radius:50%;border:1px solid currentColor;opacity:.5}
.brgv-loading-state{justify-self:end}
.brgv-loading-body{padding:28px 24px 24px}
.brgv-loading svg{display:block;width:100%;height:auto;overflow:visible}
.brgv-loading [data-l]{opacity:0;animation:brgv-loading-on 1ms forwards}
.brgv-loading [data-c]{opacity:0;animation-name:brgv-loading-on}
.brgv-loading [data-c="4"]{animation-fill-mode:forwards;animation-duration:1ms}
.brgv-loading [data-c] rect{animation:brgv-loading-blink ${BLINK_MS}ms step-end infinite}
.brgv-loading [data-c="1"] rect,.brgv-loading [data-c="2"] rect,.brgv-loading [data-c="3"] rect{animation:none}
.brgv-loading[data-typed] [data-l]{animation:none;opacity:1}
.brgv-loading[data-typed] [data-c]{animation:none}
.brgv-loading[data-typed] [data-c="4"]{opacity:1}
@media (prefers-reduced-motion:reduce){
.brgv-loading [data-l]{animation:none;opacity:1}
.brgv-loading [data-c]{animation:none}
.brgv-loading [data-c="4"]{opacity:1}
.brgv-loading [data-c] rect{animation:none}
}
@keyframes brgv-loading-on{from,to{opacity:1}}
@keyframes brgv-loading-blink{0%{opacity:1}50%{opacity:0}100%{opacity:0}}
.brgv-intro{position:fixed;inset:0;z-index:50;background:var(--background,#000);animation:brgv-intro-out var(--time-arrive,420ms) var(--ease-out,ease-out) calc(var(--typed) + var(--time-draw,560ms)) forwards}
@keyframes brgv-intro-out{99%{opacity:0}to{opacity:0;visibility:hidden;display:none}}
@media (prefers-reduced-motion:reduce){.brgv-intro{display:none}}
`;

/** When each cursor shows: before b until b is typed, after each letter until the next, and after v from then on. */
const SHOWS = [[0, KEYS[0]], [KEYS[0], KEYS[1]], [KEYS[1], KEYS[2]], [KEYS[2], KEYS[3]], [KEYS[3], 0]];

export function Loading({ label = 'Loading', title = '~/brgv', typed = false, look = 'brgv-main', settings, className, style }: LoadingProps) {
  const id = 'type' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const key = JSON.stringify(settings ?? {});
  const t = useMemo(() => typing({ ...(LOOKS[look].settings as object), ...settings }, id), [look, key, id]);
  const [, vy, , vh] = t.viewBox.split(' ').map(Number);
  return (
    <div role="status" aria-label={label} data-typed={typed || undefined} className={'brgv-loading' + (className ? ' ' + className : '')} style={style}>
      <style>{CSS}</style>
      <div className="brgv-loading-term">
        <div className="brgv-loading-bar" aria-hidden="true">
          <span className="brgv-loading-dots"><i /><i /><i /></span>
          <span>{title}</span>
          <span className="brgv-loading-state">{label.toLowerCase()}</span>
        </div>
        <div className="brgv-loading-body">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox={t.viewBox} aria-hidden="true">
            <path d={t.prompt} fill="none" stroke="var(--muted-foreground, #c4c4c4)" strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" />
            <defs>
              <g id={`${id}word`} dangerouslySetInnerHTML={{ __html: t.word }} />
              {t.columns.map((c, k) => (
                <clipPath key={k} id={`${id}col${k}`}><rect x={c.x} y={vy} width={c.w} height={vh} /></clipPath>
              ))}
            </defs>
            {t.columns.map((_, k) => (
              <use key={k} href={`#${id}word`} data-l={k} clipPath={`url(#${id}col${k})`} style={{ animationDelay: `${KEYS[k]}ms` }} />
            ))}
            {t.cursors.map((c, k) => {
              const [from, to] = SHOWS[k];
              return (
                <g key={k} data-c={k} style={{ animationDelay: `${from}ms`, ...(k < 4 && { animationDuration: `${to - from}ms` }) }}>
                  <rect x={c.x} y={c.y} width={c.w} height={c.h} fill={t.cursorFill} style={k === 4 && !typed ? { animationDelay: `${from}ms` } : undefined} />
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}

export interface IntroProps {
  /** What a screen reader says, and the terminal's title bar shows. */
  label?: string;
}

/** The loader over the whole window as a page opens, the same in every app: brgv is typed at a terminal, the cursor
 * blinks once, then it fades and the page is there. It waits for the typing (TYPED_MS) and a draw, then fades over an
 * arrive, by thread's motion tokens where the app loads them, so a change to the typing moves the fade with it. It is all CSS, so it plays from the first paint and needs no script to go away; once its fade has
 * ended it is also taken off the page, so its cursor stops blinking under the page. Reduced motion skips it. */
export function Intro({ label = 'Opening' }: IntroProps) {
  const [gone, setGone] = useState(false);
  if (gone) return null;
  return (
    <div className="brgv-intro" aria-hidden="true" style={{ '--typed': `${TYPED_MS}ms` } as CSSProperties} onAnimationEnd={e => e.target === e.currentTarget && setGone(true)}>
      <Loading label={label} />
    </div>
  );
}
