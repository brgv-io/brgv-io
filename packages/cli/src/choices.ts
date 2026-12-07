/* Choices as data, and as the line Bhargav would write in thread's COMPONENTS. Pure: text in, text out. */
import { Node, Project, SyntaxKind, type ObjectLiteralExpression, type PropertyAssignment, type SourceFile } from 'ts-morph'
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

/** The keys a spread such as `...echoes` brings, in order, when it spreads an object written out in the file. */
function spreadKeys(file: SourceFile, name: string): string[] | undefined {
  const object = file.getVariableDeclaration(name)?.getInitializer()
  if (!object || !Node.isObjectLiteralExpression(object)) return undefined
  const keys: string[] = []
  for (const p of object.getProperties()) {
    if (Node.isPropertyAssignment(p)) keys.push(keyOf(p))
    else if (Node.isShorthandPropertyAssignment(p)) keys.push(p.getName())
    else return undefined
  }
  return keys
}

/** What is written for each choice the line has now: a plain one by its key, a spread with the keys it brings. */
function writtenOf(file: SourceFile, choices: PropertyAssignment | undefined) {
  const plain = new Map<string, string>()
  const spreads: { text: string; keys: string[] }[] = []
  const object = choices?.getInitializer()
  if (object && Node.isObjectLiteralExpression(object)) {
    for (const p of object.getProperties()) {
      if (Node.isPropertyAssignment(p)) plain.set(keyOf(p), p.getText())
      else if (Node.isShorthandPropertyAssignment(p)) plain.set(p.getName(), p.getText())
      else if (Node.isSpreadAssignment(p)) {
        const keys = spreadKeys(file, p.getExpression().getText())
        if (keys) spreads.push({ text: p.getText(), keys })
      }
    }
  }
  return { plain, spreads }
}

export interface Written {
  /** The whole file with the new line. */
  readonly source: string
  /** The new line. */
  readonly entry: string
}

/** `components.ts` with the component's choices replaced by `wanted`; `now` is what they are. Only the component's line
 * changes. A choice that stays as it is keeps its text; one equal to a shared choice is written by its name; the rest
 * are written with `pick` and `range`. One or two choices fit on the line; more go in a block, one a line. */
export function writeChoices(source: string, component: string, wanted: Choices, now: Readonly<Record<string, Choice>>): Written {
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
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]
    const spread = written.spreads.find(s => s.keys.every((k, j) => keys[i + j] === k && same(k)))
    if (spread && spread.keys[0] === key) {
      elements.push(spread.text)
      i += spread.keys.length - 1
      continue
    }
    const kept = same(key) && written.plain.get(key)
    if (kept) {
      elements.push(kept)
      continue
    }
    const sharedAs = shared.has(key) && canon(shared.get(key)!) === canon(wanted[key]) ? key : [...shared].find(([, c]) => canon(c) === canon(wanted[key]))?.[0]
    elements.push(sharedAs === key ? key : sharedAs ? `${key}: ${sharedAs}` : `${key}: ${callOf(wanted[key])}`)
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
  return { source: source.slice(0, entry.getStart()) + line + source.slice(entry.getEnd()), entry: line }
}
