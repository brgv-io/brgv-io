'use client'
/* The live logo as a React component. It draws the look at rest on the server and in the first frame, then plays it.
   New settings go to the same live logo, blended over `blend` ms as the logo lab blends them, never by starting over. */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, RefObject } from 'react';
import { clean } from './engine.ts';
import { LOOKS } from './kit.ts';
import { live } from './live.ts';
import { attach, inert } from './attach.ts';
import type { Settings } from './engine.ts';
import type { Attached, AttachOptions } from './attach.ts';

export interface LogoProps extends Omit<AttachOptions, 'id'> {
  /** One of the kit's looks. */
  look?: keyof typeof LOOKS;
  /** Settings laid over the look. */
  settings?: Partial<Settings>;
  /** What a screen reader says. */
  label?: string;
  className?: string;
  style?: CSSProperties;
  /** Filled with the logo's controls, such as wiggle(). */
  controls?: RefObject<Pick<Attached, 'wiggle'> | null>;
  /** When the settings change, how many ms to blend from the old look to the new one; 0 changes at once. */
  blend?: number;
}

export function Logo({ look = 'brgv-interactive', settings, label = 'brgv', className, style, controls, motion, still, speed, blend = 0 }: LogoProps) {
  const ref = useRef<SVGSVGElement>(null), id = 'logo' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const key = JSON.stringify(settings ?? {});
  const s = useMemo(() => clean({ ...(LOOKS[look].settings as object), ...settings }), [look, key]);
  const size = useMemo(() => live(s, { motion: 'still' }).size, [s]);
  // The first drawing only: after that the live logo owns what is inside the <svg>, so React never redraws it.
  const [first] = useState(() => live(s, { motion: 'still' }).draw(id));
  const player = useRef<Attached | null>(null), now = useRef({ s, json: JSON.stringify(s) });

  useEffect(() => {
    const a = attach(ref.current!, now.current.s, { id, motion, still, speed });
    player.current = a; if (controls) controls.current = a;
    return () => { a.destroy(); player.current = null; if (controls) controls.current = null; };
  }, [id, motion, still, speed, controls]);

  useEffect(() => {
    const json = JSON.stringify(s);
    if (json === now.current.json) return;
    now.current = { s, json };
    // As if the look had just arrived: its motion starts again from the beginning, unless the system asks for less.
    player.current?.run(L => { L.set(s, blend); L.stop(); if (motion !== 'still' && L.status().allowed) L.play(); });
  }, [s, blend, motion]);

  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" role="img" aria-label={label} viewBox={first.viewBox}
      width={size.w.toFixed(1)} height={size.h.toFixed(1)} className={className} style={style}
      dangerouslySetInnerHTML={{ __html: inert(first.svg) }} />
  );
}
