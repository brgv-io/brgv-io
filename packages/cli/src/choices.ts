/* Choices as data, and as the line Bhargav would write in thread's COMPONENTS. Pure: text in, text out. */
import { Node, Project, SyntaxKind, type CallExpression, type ObjectLiteralExpression, type PropertyAssignment, type ShorthandPropertyAssignment, type SourceFile } from 'ts-morph'
import { isRange, type Choice, type Choices } from './declaration.ts'

/** A string as `components.ts` writes one: in single quotes, or double when it holds an apostrophe. */
export function quote(text: string): string {
  const escaped = text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n')
  if (!text.includes("'")) return `'${escaped}'`
  if (!text.includes('"')) return `"${escaped}"`
  return `'${escaped.replace(/'/g, "\\'")}'`
}

/** The call that makes a choice with thread's helpers. */
export const callOf = (choice: Choice): string =>
  isRange(choice)
    ? `range(${quote(choice.title)}, ${quote(choice.says)}, ${choice.value}, ${choice.min}, ${choice.max}, ${choice.step})`
    : `pick(${[choice.title, choice.says, ...choice.options].map(quote).join(', ')})`

/** A choice as one comparable string: the same choice always gives the same one. */
export const canon = (choice: Choice | (Choice & { default?: string })): string =>
  JSON.stringify(
    isRange(choice)
      ? ['range', choice.title, choice.says, choice.value, choice.min, choice.max, choice.step]
      : ['pick', choice.title, choice.says, choice.options, 'default' in choice ? choice.default : choice.options[0]],
  )

/** Whether two sets of choices are the same, in the same order. */
export const sameChoices = (a: Readonly<Record<string, Choice>>, b: Readonly<Record<string, Choice>>) =>
  JSON.stringify(Object.entries(a).map(([key, c]) => [key, canon(c)])) === JSON.stringify(Object.entries(b).map(([key, c]) => [key, canon(c)]))

const parseSource = (source: string) => new Project({ useInMemoryFileSystem: true }).createSourceFile('components.ts', source)

/** The `COMPONENTS` object, under its `as const satisfies …`. */
function tableOf(file: SourceFile): ObjectLiteralExpression {
  let node: Node = file.getVariableDeclarationOrThrow('COMPONENTS').getInitializerOrThrow()
  while (Node.isSatisfiesExpression(node) || Node.isAsExpression(node) || Node.isParenthesizedExpression(node)) node = node.getExpression()
  if (!Node.isObjectLiteralExpression(node)) throw new Error('COMPONENTS is not an object written out in components.ts.')
  return node
}

const keyOf = (property: PropertyAssignment) => {
  const name = property.getNameNode()
  return Node.isStringLiteral(name) ? name.getLiteralText() : name.getText()
}

function entryOf(file: SourceFile, component: string): PropertyAssignment {
  const entry = tableOf(file).getProperties().find(p => Node.isPropertyAssignment(p) && keyOf(p) === component)
  if (!entry || !Node.isPropertyAssignment(entry)) throw new Error(`components.ts has no line for "${component}".`)
  return entry
}

/** The component's line in `COMPONENTS`, as written. */
export const entryText = (source: string, component: string) => entryOf(parseSource(source), component).getText()

/** A string or number written out, or nothing when it is worked out. */
function literalOf(node: Node): string | number | undefined {
  if (Node.isStringLiteral(node) || Node.isNoSubstitutionTemplateLiteral(node)) return node.getLiteralText()
  if (Node.isNumericLiteral(node)) return node.getLiteralValue()
  if (Node.isPrefixUnaryExpression(node) && node.getOperatorToken() === SyntaxKind.MinusToken) {
    const operand = node.getOperand()
    if (Node.isNumericLiteral(operand)) return -operand.getLiteralValue()
  }
  return undefined
}

/** The choice a `pick(…)` or `range(…)` call makes, when every argument is written out. */
function choiceOfCall(node: Node | undefined): Choice | undefined {
  if (!node || !Node.isCallExpression(node)) return undefined
  const values = node.getArguments().map(literalOf)
  if (values.some(v => v === undefined)) return undefined
  const [title, says, ...rest] = values
  if (typeof title !== 'string' || typeof says !== 'string') return undefined
  const callee = node.getExpression().getText()
  if (callee === 'pick' && rest.length >= 2 && rest.every(v => typeof v === 'string')) return { title, says, options: rest as string[] }
  if (callee === 'range' && rest.length === 4 && rest.every(v => typeof v === 'number')) {
    const [value, min, max, step] = rest as number[]
    return { title, says, value, min, max, step }
  }
  return undefined
}

/** The choices `components.ts` names once and shares, such as `orientation`, when written out. */
function sharedOf(file: SourceFile): Map<string, Choice> {
  const shared = new Map<string, Choice>()
  for (const declaration of file.getVariableDeclarations()) {
    const choice = choiceOfCall(declaration.getInitializer())
    if (choice) shared.set(declaration.getName(), choice)
  }
  return shared
}

/** The choices a spread such as `...echoes` brings, in order, when it spreads an object written out in the file. */
function spreadOf(file: SourceFile, name: string): Written[] | undefined {
  const object = file.getVariableDeclaration(name)?.getInitializer()
  if (!object || !Node.isObjectLiteralExpression(object)) return undefined
  const members: Written[] = []
  for (const p of object.getProperties()) {
    if (Node.isPropertyAssignment(p)) members.push([keyOf(p), p])
    else if (Node.isShorthandPropertyAssignment(p)) members.push([p.getName(), p])
    else return undefined
  }
  return members
}

/** A choice as the file has it: its key and the property that writes it. */
type Written = [key: string, property: PropertyAssignment | ShorthandPropertyAssignment]

/** What is written for each choice the line has now: a plain one by its key, a spread with the choices it brings. */
function writtenOf(file: SourceFile, choices: PropertyAssignment | undefined) {
  const plain = new Map<string, PropertyAssignment | ShorthandPropertyAssignment>()
  const spreads: { text: string; name: string; keys: string[] }[] = []
  const members = new Map<string, PropertyAssignment | ShorthandPropertyAssignment>()
  const object = choices?.getInitializer()
  if (object && Node.isObjectLiteralExpression(object)) {
    for (const p of object.getProperties()) {
      if (Node.isPropertyAssignment(p)) plain.set(keyOf(p), p)
      else if (Node.isShorthandPropertyAssignment(p)) plain.set(p.getName(), p)
      else if (Node.isSpreadAssignment(p)) {
        const name = p.getExpression().getText()
        const brought = spreadOf(file, name)
        if (!brought) continue
        spreads.push({ text: p.getText(), name, keys: brought.map(([key]) => key) })
        for (const [key, member] of brought) members.set(key, member)
      }
    }
  }
  return { plain, spreads, members }
}

/** The `pick(…)` or `range(…)` call a property makes its choice with, looking through a name to what it names. */
function callOfProperty(file: SourceFile, property: PropertyAssignment | ShorthandPropertyAssignment | undefined): CallExpression | undefined {
  let node: Node | undefined = Node.isPropertyAssignment(property) ? property.getInitializer() : property?.getNameNode()
  if (node && Node.isIdentifier(node)) node = file.getVariableDeclaration(node.getText())?.getInitializer()
  if (!node || !Node.isCallExpression(node)) return undefined
  const callee = node.getExpression().getText()
  return callee === 'pick' || callee === 'range' ? node : undefined
}

const RANGE = ['title', 'says', 'value', 'min', 'max', 'step'] as const

/** What argument i of a `pick(…)` or `range(…)` call is, as `item choices` names it. */
const roleOf = (callee: string, i: number) => (callee === 'range' || i < 2 ? RANGE[i] : `option ${i - 1}`)

/** A value as `components.ts` writes one. */
const literal = (value: string | number) => (typeof value === 'number' ? String(value) : quote(value))

/** "a, b and c". */
const listOf = (words: readonly string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`)

/** The sentence for a worked-out argument a written-out value has replaced. */
function lostSentence(key: string, callee: string, i: number, arg: Node, after: Choice): string {
  const role = roleOf(callee, i)
  const follows = Node.isTemplateExpression(arg) ? arg.getTemplateSpans().map(span => span.getExpression().getText()) : [arg.getText()]
  const was = Node.isTemplateExpression(arg) ? `worked out from ${listOf(follows)}` : arg.getText()
  const value = (after as Readonly<Record<string, unknown>>)[role]
  const is = typeof value === 'number' ? `the number ${value}` : typeof value === 'string' ? 'plain text' : 'gone'
  return `The ${key} choice's ${role} was ${was}; it is now ${is}, so a change to ${listOf(follows)} no longer reaches it.`
}

/** A changed choice, written from the call it had argument by argument: each value that stays keeps its text, worked
 * out or not, and only a value that changes is written out. Each worked-out argument it loses is said in a sentence. */
function changedCall(key: string, call: CallExpression | undefined, before: Choice | undefined, after: Choice): { text: string; warnings: string[] } {
  if (!call || !before) return { text: callOf(after), warnings: [] }
  const callee = call.getExpression().getText()
  const args = call.getArguments()
  const fits = !args.some(arg => Node.isSpreadElement(arg)) && (callee === 'range' ? args.length === 6 && isRange(before) : args.length >= 4 && !isRange(before))
  const kept = new Set<number>()
  let text = callOf(after)
  if (fits && isRange(after) === isRange(before)) {
    const was = before as unknown as Readonly<Record<string, string | number>>
    const is = after as unknown as Readonly<Record<string, string | number>>
    const roles = isRange(after) ? RANGE : RANGE.slice(0, 2)
    const parts = roles.map((role, i) => (was[role] === is[role] ? (kept.add(i), args[i].getText()) : literal(is[role])))
    if (!isRange(after) && !isRange(before)) {
      const options = before.options
      for (const option of after.options) {
        const j = options.findIndex((o, k) => o === option && !kept.has(k + 2))
        if (j >= 0) kept.add(j + 2)
        parts.push(j >= 0 ? args[j + 2].getText() : quote(option))
      }
    }
    text = `${callee}(${parts.join(', ')})`
  }
  const warnings = args.flatMap((arg, i) => (kept.has(i) || literalOf(arg) !== undefined ? [] : [lostSentence(key, callee, i, arg, after)]))
  return { text, warnings }
}

export interface Rewritten {
  /** The whole file with the new line. */
  readonly source: string
  /** The new line. */
  readonly entry: string
  /** A sentence for each thing the line no longer follows: a worked-out value a written-out one replaces, or a spread
   * whose choices it writes out. Empty when it follows all it did. */
  readonly warnings: readonly string[]
}

/** `components.ts` with the component's choices replaced by `wanted`; `now` is what they are. Only the component's line
 * changes. A choice that stays as it is keeps its text; one equal to a shared choice is written by its name; one that
 * changes keeps the text of each argument whose value stays, and the rest are written with `pick` and `range`. One or
 * two choices fit on the line; more go in a block, one a line. */
export function writeChoices(source: string, component: string, wanted: Choices, now: Readonly<Record<string, Choice>>): Rewritten {
  const file = parseSource(source)
  const entry = entryOf(file, component)
  const object = entry.getInitializerIfKindOrThrow(SyntaxKind.ObjectLiteralExpression)
  const properties = object.getProperties()
  const choices = properties.find((p): p is PropertyAssignment => Node.isPropertyAssignment(p) && keyOf(p) === 'choices')
  const others = properties.filter(p => p !== choices).map(p => p.getText())
  const written = writtenOf(file, choices)
  const shared = sharedOf(file)
  const same = (key: string) => now[key] !== undefined && canon(now[key]) === canon(wanted[key])
  const keys = Object.keys(wanted)
  const elements: string[] = []
  const warnings: string[] = []
  const spreadsKept = new Set<string>()
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]
    const spread = written.spreads.find(s => s.keys.every((k, j) => keys[i + j] === k && same(k)))
    if (spread && spread.keys[0] === key) {
      elements.push(spread.text)
      spreadsKept.add(spread.name)
      i += spread.keys.length - 1
      continue
    }
    const property = written.plain.get(key) ?? written.members.get(key)
    if (same(key) && property) {
      elements.push(property.getText())
      continue
    }
    const sharedAs = shared.has(key) && canon(shared.get(key)!) === canon(wanted[key]) ? key : [...shared].find(([, c]) => canon(c) === canon(wanted[key]))?.[0]
    if (sharedAs) {
      elements.push(sharedAs === key ? key : `${key}: ${sharedAs}`)
      continue
    }
    const changed = changedCall(key, callOfProperty(file, property), now[key], wanted[key])
    elements.push(`${key}: ${changed.text}`)
    warnings.push(...changed.warnings)
  }
  for (const spread of written.spreads) {
    const out = spread.keys.filter(key => key in wanted)
    if (!spreadsKept.has(spread.name) && out.length)
      warnings.push(`${component}'s choices no longer take ...${spread.name}: ${listOf(out)} ${out.length === 1 ? 'is' : 'are'} written out on its line, so a change to ${spread.name} no longer reaches them.`)
  }
  const name = entry.getNameNode().getText()
  const indent = source.slice(source.lastIndexOf('\n', entry.getStart()) + 1, entry.getStart())
  let line: string
  if (keys.length <= 2) {
    const parts = [...others, ...(elements.length ? [`choices: { ${elements.join(', ')} }`] : [])]
    line = `${name}: { ${parts.join(', ')} }`
  } else {
    const inner = `${indent}  `
    const lines = [...others.map(o => `${inner}${o},`), `${inner}choices: {`, ...elements.map(e => `${inner}  ${e},`), `${inner}},`]
    line = `${name}: {\n${lines.join('\n')}\n${indent}}`
  }
  return { source: source.slice(0, entry.getStart()) + line + source.slice(entry.getEnd()), entry: line, warnings }
}
