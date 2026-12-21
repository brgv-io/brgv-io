/* An answer as a person reads it: short sentences and plain tables. With --json the command prints the answer itself. */
import type { Docs } from '@brgv/item'
import { FUNCTIONS, type Needs } from './declaration.ts'
import type { Check } from './commands/check.ts'
import type { Listed, ListedSection, Shown } from './read.ts'

type Answer = { readonly ok: boolean; readonly problems?: readonly string[] } & Readonly<Record<string, unknown>>

/** Rows as columns, each as wide as its widest cell. */
export function table(rows: readonly (readonly string[])[], indent = '  '): string {
  const widths = rows[0].map((_, i) => Math.max(...rows.map(row => (row[i] ?? '').length)))
  return rows.map(row => indent + row.map((cell, i) => (i === row.length - 1 ? cell : cell.padEnd(widths[i]))).join('  ')).join('\n')
}

export const needsText = (needs: Needs) =>
  [`${needs.memoryMb >= 1024 ? `${needs.memoryMb / 1024} GB` : `${needs.memoryMb} MB`}`, needs.diskMb ? `${needs.diskMb} MB of disk` : 'no disk', `about ${needs.seconds} s`, needs.checkout ? "the task's checkout" : 'no checkout'].join(' · ')

export const choiceText = (choice: Shown) =>
  'value' in choice
    ? `range "${choice.title}": ${choice.value}, from ${choice.min} to ${choice.max} in steps of ${choice.step}`
    : `pick "${choice.title}": ${choice.options.join(', ')} (${'default' in choice ? `the default is "${choice.default}"` : 'the first is the default'})`

/** What the design rules read, and every brgv-allow mark with its count. */
function designText(c: Check): string[] {
  if (c.files === undefined) return []
  const read = c.lines === 'all' ? 'every line' : `the lines changed since ${c.compared?.main ?? 'main'}${c.compared ? ` (${c.compared.base.slice(0, 7)})` : ''}`
  const marks = c.allowed?.marks ?? []
  return [
    `    Read ${read} of ${c.files} ${c.files === 1 ? 'file' : 'files'}.`,
    `    brgv-allow: ${marks.length} ${marks.length === 1 ? 'mark' : 'marks'}${marks.length ? ':' : '.'}`,
    ...marks.map(m => `      ${m.file}:${m.line} passes ${m.passes.join(', ') || 'nothing'}${m.new ? ', new' : ''}: ${m.reason || '(no reason)'}`),
  ]
}

/** What the world checks found: each shipped version, the element versions that can be pruned, and each still drawn
 * again. */
function worldText(c: Check): string[] {
  return [
    ...(c.shipped ? [`    Shipped: ${c.shipped.join(', ') || 'none yet'}.`] : []),
    ...(c.prunable ?? []).map(p => `    ! ${p}`),
    ...(c.drawn?.length === 0 ? ['    Nothing is shipped, so nothing was drawn.'] : []),
    ...(c.drawn ?? []).map(d => `    ${d.world} v${d.version}: ${d.alike ? 'the same picture' : 'not the same picture'}, ${d.pixels.toLocaleString('en')} ${d.pixels === 1 ? 'pixel differs' : 'pixels differ'}${d.pixels ? `, by up to ${d.most}/255` : ''}; drawn on ${d.backend}.`),
  ]
}

/** What the renderer measured, in words. */
const numbersText = (numbers: { triangles: number; buildMs: number; frameMs: number }) =>
  `${numbers.triangles.toLocaleString('en')} triangles, built in ${numbers.buildMs} ms, ${numbers.frameMs} ms a frame.`

export function textOf(answer: Answer, name?: string): string {
  if (!answer.ok && !answer.checks) return (answer.problems ?? []).map(p => `✗ ${p}`).join('\n')
  // Each command's answer has its own fields; the command's name says which.
  const a = answer as unknown as Readonly<Record<string, never>>
  switch (name) {
    case 'help':
      return a.help
    case 'capabilities':
      return [
        `brgv ${a.version}: ${FUNCTIONS.length} functions, no events yet. With --json, the declaration as the gate loads it.`,
        '',
        table([['function', 'safe to repeat', 'level', 'needs'], ...FUNCTIONS.map(f => [f.command.join(' '), f.safeToRepeat ? 'yes' : 'no', f.level, needsText(f.needs)])]),
      ].join('\n')
    case 'item_list': {
      const items = a.items as readonly Listed[]
      const sections = a.sections as readonly ListedSection[]
      return [
        `${a.package}: ${a.says}`,
        `${items.length} items in ${sections.length} ${sections.length === 1 ? 'section' : 'sections'}:`,
        ...sections.flatMap(s => [`  ${s.kind} (${s.count}): ${s.says}`, ...s.groups.map(g => `    ${g.name} (${g.count}): ${g.says}`)]),
        '',
        table([['id', 'name', 'group', 'choices'], ...items.map(i => [i.id, i.name, i.group ?? '', i.choices.join(', ') || '–'])]),
      ].join('\n')
    }
    case 'item_show': {
      const choices = Object.entries(a.choices as Record<string, Shown>)
      const docs = a.docs as Docs | undefined
      const demo = a.demo as { file: string; code: string } | undefined
      return [
        `${a.name} (${a.kind}${a.group ? `, ${a.group}` : ''})`,
        a.says,
        '',
        choices.length ? ['Choices:', table(choices.map(([key, c]) => [key, choiceText(c), c.says]))].join('\n') : 'Choices: none.',
        ...(docs
          ? [
              '',
              'Parts and their props:',
              ...docs.parts.map(part =>
                [`  ${part.name}${part.renders ? `, draws ${part.renders}` : ''}`, ...(part.props.length ? [table(part.props.map(p => [p.name, p.type, p.default ? `default ${/^[\w-]+$/.test(p.default) && !/^\d/.test(p.default) ? `"${p.default}"` : p.default}` : '', p.says ?? '']), '    ')] : [])].join('\n'),
              ),
            ]
          : []),
        ...(demo ? ['', `Demo: ${demo.file}, ${demo.code.split('\n').length} lines. With --json, its code.`] : []),
      ].join('\n')
    }
    case 'item_choices':
      return [
        a.changed ? `Wrote the choices in ${a.file}:` : `${a.file} already has these choices; nothing changed:`,
        `  ${String(a.wrote).replace(/\n/g, '\n  ')}`,
        ...((a.warnings as readonly string[] | undefined) ?? []).flatMap(w => ['', `! ${w}`]),
        '',
        a.next,
      ].join('\n')
    case 'demo_write':
      return `${a.changed ? `Wrote ${a.file}` : `${a.file} is already this`}${a.playground === 'removed' ? `; took its Playground out of PLAYGROUNDS in ${a.index}` : ''}; docs.json ${a.docs === 'remade' ? 'remade' : 'unchanged'}.`
    case 'world_create': {
      const world = a.world as { id: string; brief: { name: string } }
      return [
        `The world ${world.brief.name} (${world.id}) is on brgv.io's server, as given.`,
        `Its page in the control center: ${a.page}. Next: brgv world plan register ${world.id} < plan.json puts its plan there, for Bhargav's yes.`,
      ].join('\n')
    }
    case 'world_open': {
      const from = a.from as { id: string; name: string; savedBy: string } | null
      const round = from ? `round "${from.name}" (${from.id}), saved by ${from.savedBy}` : 'an empty record: it has no round yet'
      return [
        a.changed ? `Opened ${a.world} from ${round}, in ${a.file}.` : `${a.file} is already the draft of ${a.world} from ${round}; nothing changed.`,
        `It uses ${(a.uses as readonly string[]).join(', ') || 'no element yet'}.`,
        `Change it with brgv world set ${a.world} <path> <value>, and see it with brgv world still ${a.world}.`,
      ].join('\n')
    }
    case 'world_set':
      return a.changed
        ? `${a.path}: ${'was' in answer ? JSON.stringify(a.was) : 'nothing'} → ${JSON.stringify(a.now)}, in ${a.file}. The record passes the check.`
        : `${a.path} is already ${JSON.stringify(a.now)}; nothing changed.`
    case 'world_still': {
      const view = a.view as { kind: 'top' } | { kind: 'element'; at: number; stage: string }
      return [`Drew ${a.world} ${view.kind === 'top' ? 'from the top' : `at place ${view.at}, at its ${view.stage} stage`}: ${a.file}`, `  ${numbersText(a.numbers)}`].join('\n')
    }
    case 'world_round_save': {
      if (!a.saved) return `Nothing in the draft of ${a.world} changed since its round${a.from ? ` (${a.from})` : ''}; nothing was saved.`
      const round = a.round as { id: string; name: string; savedBy: string; from: string | null }
      return [
        `Saved the round "${round.name}" of ${a.world} (${round.id}), as ${round.savedBy}, from ${round.from ? `round ${round.from}` : 'no round'}.`,
        ...(a.still ? [`Its still: ${a.still}`, `  ${numbersText(a.numbers)}`] : []),
        ...((a.warnings as readonly string[] | undefined) ?? []).map(w => `! ${w}`),
      ].join('\n')
    }
    case 'world_ship': {
      if (a.shipping === 'shipped') return `${a.world} v${a.version} is shipped${a.pullRequest ? `, with ${a.pullRequest}` : ''}${a.changed ? ": brgv.io's server now says so." : '; nothing changed.'}`
      if (!a.changed) return `${a.world} v${a.version} is shipping already, in ${a.pullRequest}; nothing changed. Bhargav merges it; then run this again to mark it shipped.`
      if (!a.files) return `${a.world} v${a.version} is shipping, in ${a.pullRequest}: brgv.io's server now says so. Bhargav merges it; then run this again to mark it shipped.`
      return [
        `Opened the pull request that ships ${a.world} v${a.version}: ${a.pullRequest}`,
        `  On ${a.branch}, from main (${String(a.base).slice(0, 7)}): ${(a.files as readonly string[]).join(' and ')}, and nothing else.`,
        `  It uses ${(a.uses as readonly string[]).join(', ')}. brgv check world passes with it.`,
        `brgv.io's server says it is shipping. Bhargav merges it; then run brgv world ship ${a.world} ${a.version} again to mark it shipped.`,
      ].join('\n')
    }
    case 'element_register': {
      const element = a.element as { id: string; name: string; says: string }
      return [
        `Registered ${element.name} (${element.id}) on brgv.io's server, in progress: "${element.says}"`,
        a.changed ? `Wrote its starter file, ${a.file}.` : `${a.file} is there already, and was left as it is.`,
        `Its page in the control center: ${a.page}. Change the file, then brgv element push ${element.id} sends it, and the page draws it.`,
      ].join('\n')
    }
    case 'element_push': {
      const element = a.element as { id: string; name: string; build: number }
      const controls = a.controls as readonly string[]
      return [
        `Sent ${a.file} for ${element.name}: ${Number(a.bytes).toLocaleString('en')} bytes of code, ${controls.length ? `with the controls ${controls.join(', ')}` : 'with no controls'}. It is at build ${element.build}.`,
        `Its page in the control center draws it again: ${a.page}. To see it yourself: brgv element still ${element.id}.`,
      ].join('\n')
    }
    case 'element_still': {
      const element = a.element as { id: string; name: string; build: number }
      const values = Object.entries(a.values as Record<string, number | string>)
      const look = a.look as { family: string; values: Record<string, number> }
      const set = Object.entries(look.values).map(([name, value]) => `${name} ${value}`)
      const said = a.said as readonly string[]
      return [
        `Drew ${element.name} (${element.id})${a.saved ? `, as its saved version ${a.saved}` : ''}, build ${element.build}${values.length ? `, at ${values.map(([name, value]) => `${name} ${value}`).join(', ')}` : ''}: ${a.file}`,
        `  In the family ${look.family}${set.length ? `, at ${set.join(', ')}` : ''}.`,
        `  ${numbersText(a.numbers)}`,
        ...(said.length ? ['  Said while it drew:', ...said.map(line => `    ${line}`)] : ['  No errors or warnings while it drew.']),
      ].join('\n')
    }
    case 'element_show': {
      const element = a.element as { id: string; name: string; says: string; build: number }
      const made = a.made as { build: number; approvedBy: string; approvedAt: string } | null
      const controls = a.controls as readonly string[]
      return [
        `${element.name} (${element.id}): "${element.says}"`,
        `  Latest build: ${element.build}${element.build ? `, ${controls.length ? `with the controls ${controls.join(', ')}` : 'with no controls'}` : ', no code sent yet'}.`,
        made
          ? `  Made: build ${made.build}, approved by ${made.approvedBy} at ${made.approvedAt}.${made.build === element.build ? '' : ` Build ${element.build} is newer, and in progress until he approves it.`}`
          : "  Not made yet: it is in progress until Bhargav approves a build of it, on its page.",
        `Its page in the control center: ${a.page}.`,
      ].join('\n')
    }
    case 'world_plan_register':
    case 'world_plan_show': {
      const plan = a.plan as { number: number; floor: { x: number; y: number }; elements: readonly { id: string; name: string }[]; places: readonly unknown[]; registeredBy: string; approvedAt: string | null } | null
      if (!plan) return `No plan is registered for ${a.world} yet: brgv world plan register ${a.world} < plan.json registers one.`
      const build = a.toBuild as readonly string[]
      const first = name === 'world_plan_show' ? `Plan ${plan.number} of ${a.world}, registered by ${plan.registeredBy}:` : a.changed ? `Registered plan ${plan.number} of ${a.world} on brgv.io's server:` : `This is already plan ${plan.number} of ${a.world}, the world's latest; nothing was registered:`
      return [
        `${first} a floor of ${plan.floor.x} × ${plan.floor.y} tiles, ${plan.elements.length} ${plan.elements.length === 1 ? 'element' : 'elements'} standing ${plan.places.length} ${plan.places.length === 1 ? 'time' : 'times'}.`,
        ...((a.made as readonly { id: string; from: string }[]).length ? [`  Made: ${(a.made as readonly { id: string; from: string }[]).map(each => `${each.id} (${each.from})`).join(', ')}.`] : []),
        build.length ? `  To build: ${build.join(', ')}. The plan draws each as a plain block of its size.` : '  Every element it names is made.',
        plan.approvedAt ? `  Bhargav approved it at ${plan.approvedAt}.` : "  It waits for Bhargav's yes, which he gives on the world's page.",
        `Its page in the control center: ${a.page}.`,
      ].join('\n')
    }
    case 'check': {
      const checks = a.checks as readonly Check[]
      const failed = checks.filter(c => !c.ok).length
      return [
        ...checks.flatMap(c => [`${c.ok ? '✓' : '✗'} ${c.name.padEnd(10)} ${c.says}${c.ran ? ` (${c.ran})` : ''}`, ...(c.problems ?? []).map(p => `    ${p}`), ...designText(c), ...worldText(c)]),
        '',
        failed ? `${a.package} fails ${failed} of ${checks.length} checks.` : `${a.package} passes.`,
      ].join('\n')
    }
  }
  return JSON.stringify(answer, null, 2)
}
