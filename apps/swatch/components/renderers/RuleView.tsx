'use client'
import { Suspense } from 'react'
import type { Measure, Rule } from '@brgv/cards'
import type { DesignRule } from '@brgv/thread'
import { RULE_DEMOS } from '@brgv/thread/demos'
import { ScrollArea } from '@brgv/thread/ui/scroll-area'
import { FILL } from '@/lib/scroll'

/** A measure as it is read: "0.036°/m per m", "20°", "1 × width". */
const said = ({ value, unit }: Measure) => (unit.startsWith('°') ? `${value}${unit}` : `${value} ${unit}`)

/** A rule from any package. Every rule has a name and what it says; a package gives whichever of the rest it has: a
 * world rule its numbers and the rules it uses, a design rule its why, exceptions, tokens, guarding test and demo. */
type AnyRule = Pick<Rule, 'name' | 'says'> & Partial<Omit<Rule, 'name' | 'says'>> & Partial<Omit<DesignRule, 'name' | 'says'>> & { demo?: string }

/** A rule in words: its name, its numbers, what it says, and the rules it uses; for a design rule, also why, where it
 * does not apply, what guards it, and its demo. */
export function RuleView({ data }: { data: unknown }) {
  const rule = data as AnyRule
  const values = Object.entries(rule.values ?? {})
  const Demo = rule.demo && Object.hasOwn(RULE_DEMOS, rule.demo) ? RULE_DEMOS[rule.demo as keyof typeof RULE_DEMOS] : undefined
  return (
    // A rule with a demo is long and reads from the top; a rule in words alone sits in the middle of its room.
    <ScrollArea className={`h-full ${FILL}`}>
      <div className={`flex flex-1 flex-col gap-6 p-4 lg:p-12 ${Demo ? 'justify-start' : 'justify-center'}`}>
        {rule.group && <p className="type-label text-muted-foreground">{rule.group}</p>}
        <h2 className="type-title">{rule.name}</h2>
        {values.length > 0 && (
          <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-2" aria-label="Values">
            {values.map(([key, measure]) => (
              <div key={key} className="contents">
                <dt className="type-mono text-foreground" data-value={key}>{said(measure)}</dt>
                <dd className="type-body text-muted-foreground">{measure.of ?? key}</dd>
              </div>
            ))}
          </dl>
        )}
        {rule.uses && <p className="type-body text-muted-foreground">Uses {rule.uses.join(', ')}.</p>}
        <p className="max-w-prose type-body">{rule.says}</p>
        {rule.why && <p className="max-w-prose type-body text-muted-foreground" data-rule="why">{rule.why}</p>}
        {rule.exceptions && rule.exceptions.length > 0 && (
          <section aria-label="Where it does not apply" className="flex max-w-prose flex-col gap-2">
            <p className="type-label text-muted-foreground">Where it does not apply</p>
            <ul className="flex list-disc flex-col gap-1 pl-5 type-body">
              {rule.exceptions.map(exception => (
                <li key={exception}>{exception}</li>
              ))}
            </ul>
          </section>
        )}
        {(rule.tokens?.length || rule.guard) && (
          <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-2" aria-label="Kept by">
            {rule.tokens && rule.tokens.length > 0 && (
              <div className="contents">
                <dt className="type-body text-muted-foreground">Tokens</dt>
                <dd className="type-mono">{rule.tokens.join('  ')}</dd>
              </div>
            )}
            {rule.guard && (
              <div className="contents">
                <dt className="type-body text-muted-foreground">Guarded by</dt>
                <dd className="type-mono" data-rule="guard">{rule.guard}</dd>
              </div>
            )}
          </dl>
        )}
        {Demo && (
          <div data-demo={rule.demo} className="border-t pt-10">
            <Suspense>
              <Demo />
            </Suspense>
          </div>
        )}
      </div>
    </ScrollArea>
  )
}
