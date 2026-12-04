'use client'
/* The live logo as a React component. It draws the look at rest on the server and in the first frame, then plays it. */
import { useEffect, useId, useMemo, useRef } from 'react';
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
}

export function Logo({ look = 'brgv-interactive', settings, label = 'brgv', className, style, controls, motion, still, speed }: LogoProps) {
  const ref = useRef<SVGSVGElement>(null), id = 'logo' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const key = JSON.stringify(settings ?? {});
  const s = useMemo(() => clean({ ...(LOOKS[look].settings as object), ...settings }), [look, key]);
  const first = useMemo(() => { const L = live(s, { motion: 'still' }); return { ...L.size, ...L.draw(id) }; }, [s, id]);

  useEffect(() => {
    const a = attach(ref.current!, s, { id, motion, still, speed });
    if (controls) controls.current = a;
    return () => { a.destroy(); if (controls) controls.current = null; };
  }, [s, id, motion, still, speed, controls]);

  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" role="img" aria-label={label} viewBox={first.viewBox}
      width={first.w.toFixed(1)} height={first.h.toFixed(1)} className={className} style={style}
      dangerouslySetInnerHTML={{ __html: inert(first.svg) }} />
  );
}
