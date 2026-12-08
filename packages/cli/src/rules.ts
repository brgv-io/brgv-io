/* D-048's two rules, held by code: every choice is a real prop of its component, and a demo uses every choice it is
   given and draws no row of pictures for a value a choice controls. Each answers in sentences; none is a problem. */
import { controlsFor, problems, z, type Docs, type Part, type Prop } from '@brgv/item'
import { Node, Project, SyntaxKind, ts, type BindingElement, type Expression, type JsxAttribute, type JsxOpeningElement, type JsxSelfClosingElement, type SourceFile } from 'ts-morph'
import { isRange, type Choice, type Choices } from './declaration.ts'

/** The control a choice makes, exactly as thread's `pick` and `range` make it. */
export const controlOf = (choice: Choice) =>
  isRange(choice)
    ? z.number().min(choice.min).max(choice.max).multipleOf(choice.step).meta({ title: choice.title, description: choice.says })
    : z.enum(choice.options as [string, ...string[]]).meta({ title: choice.title, description: choice.says })

const valueOf = (choice: Choice) => (isRange(choice) ? choice.value : choice.options[0])

/** Rule 1: each choice is a prop of one of the component's parts, and its values fit the prop. A range needs a number
 * prop; a pick on a prop with a list of values offers only those; a pick on a string or yes-and-no prop names its own
 * options, which the demo turns into the prop's values. */
export function propProblems(name: string, choices: Readonly<Record<string, Choice>>, docs: Docs | undefined): string[] {
  if (Object.keys(choices).length === 0) return []
  if (!docs) return [`${name} has no docs, so its choices cannot be held against its props: make them with pnpm --filter @brgv/thread docs.`]
  const found: string[] = []
  for (const [key, choice] of Object.entries(choices)) {
    const props = docs.parts.flatMap(part => part.props.filter(p => p.name === key).map(prop => ({ part, prop })))
    if (props.length === 0) {
      const all = [...new Set(docs.parts.flatMap(part => part.props.map(p => p.name)))].sort()
      found.push(`${name} has no prop "${key}": its props are ${all.join(', ')}.`)
      continue
    }
    const fits = props.map(({ part, prop }) => fitProblem(name, part, prop, choice))
    if (fits.every(Boolean)) found.push(fits[0]!)
  }
  return found
}

/** The kinds of value a prop's type is a union of, when it is a plain one: no functions, objects or lists. */
const membersOf = (type: string) => (/[(){}[\]<>]|=>/.test(type) ? [] : type.split('|').map(m => m.trim()))
const PLAIN = /^(string|number|boolean|true|false|null|undefined|"[^"]*")$/

function fitProblem(name: string, part: Part, prop: Prop, choice: Choice): string | undefined {
  const at = `${part.name === name ? name : `${name}'s ${part.name}`}'s ${prop.name}`
  const members = membersOf(prop.type)
  const plain = members.length > 0 && members.every(m => PLAIN.test(m))
  if (isRange(choice)) return plain && members.includes('number') ? undefined : `${at} is ${prop.type}, not a number, so it cannot be a range.`
  if (prop.values) {
    const off = choice.options.filter(option => !prop.values!.includes(option))
    return off.length ? `${at} takes ${prop.values.map(v => `"${v}"`).join(', ')}; ${off.map(v => `"${v}"`).join(' and ')} ${off.length > 1 ? 'are' : 'is'} not one of them.` : undefined
  }
  return plain && members.some(m => m === 'string' || m === 'boolean') ? undefined : `${at} is ${prop.type}, so it cannot be a pick.`
}

/** The item contract's own rules, on the item the choices would make: a title, a says of one or two sentences, a
 * default that fits. */
export function contractProblems(name: string, choices: Readonly<Record<string, Choice>>): string[] {
  const entries = Object.entries(choices)
  const data = Object.fromEntries(entries.map(([key, choice]) => [key, valueOf(choice)]))
  const controls = controlsFor(data, Object.fromEntries(entries.map(([key, choice]) => [key, controlOf(choice)])))
  const item = { id: 'choices', name, kind: 'component' as const, says: name, data, controls }
  return problems({ name, says: name, icon: 'box', levels: [], sections: { component: { says: 'The component.' } }, items: [item] }).map(p => p.replace(/^Item "choices": /, `${name}: `))
}

export const choiceProblems = (name: string, choices: Choices, docs: Docs | undefined) => [...propProblems(name, choices, docs), ...contractProblems(name, choices)]

/** One demo, with what rule 2 holds it against. */
export interface DemoCase {
  /** The component's name, as sentences say it. */
  readonly name: string
  /** Where the demo is, as sentences say it. */
  readonly file: string
  readonly code: string
  readonly choices: Readonly<Record<string, Choice>>
  readonly parts: readonly Part[]
}

/** A component with choices has no Playground: its choices are its live controls, so a Playground would set the same
 * props a second way. Bhargav's call, after D-048. */
export function playgroundProblems(demo: Pick<DemoCase, 'name' | 'file' | 'code' | 'choices'>): string[] {
  if (Object.keys(demo.choices).length === 0) return []
  const file = new Project({ useInMemoryFileSystem: true, compilerOptions: { jsx: ts.JsxEmit.Preserve } }).createSourceFile('demo.tsx', demo.code)
  const [playground] = file.getExportedDeclarations().get('Playground') ?? []
  if (!playground) return []
  return [`${demo.name}: its demo exports a Playground (${demo.file}:${playground.getStartLineNumber()}), but ${demo.name} has choices. Its choices are its live controls, so a Playground repeats them: leave it out of the demo, and brgv demo write takes it out of PLAYGROUNDS.`]
}

type Element = JsxOpeningElement | JsxSelfClosingElement

/** Rule 2. (a) The demo's default export takes every choice, by name or in a `...rest` it passes on, and uses it.
 * (b) Wherever the demo gives a choice to one of the component's parts, every element of that part sets the prop from
 * the choice: not by hand to a value the control can show, not from a list it maps over, not from a helper fed such a
 * value. Values the control cannot reach (such as `null`) may be set by hand. The demo's other exports, such as its
 * Playground, are not the demo and are left alone. It catches the usual ways of drawing pictures, not every way. */
export function demoProblems(demo: DemoCase): string[] {
  const keys = Object.keys(demo.choices)
  if (keys.length === 0) return []
  const project = new Project({ useInMemoryFileSystem: true, compilerOptions: { jsx: ts.JsxEmit.Preserve } })
  const file = project.createSourceFile('demo.tsx', demo.code)
  const checker = project.getTypeChecker()
  const say = (text: string) => `${demo.name}: ${text}`
  const where = (node: Node) => `${demo.file}:${node.getStartLineNumber()}`

  const main = defaultExport(file)
  if (!main) return [say('its demo has no default export.')]
  const param = main.getParameters()[0]
  if (!param) return [say(`its demo takes no props, so its choices (${keys.join(', ')}) change nothing.`)]

  // What stands for each choice in the demo: the name it is taken under, or the rest it sits in.
  const direct = new Map<string, BindingElement>()
  let rest: Node | undefined
  const pattern = param.getNameNode()
  if (Node.isObjectBindingPattern(pattern)) {
    for (const element of pattern.getElements()) {
      if (element.getDotDotDotToken()) rest = element
      else direct.set(element.getPropertyNameNode()?.getText() ?? element.getName(), element)
    }
  } else rest = param
  const found: string[] = []
  const sourceOf = new Map<string, Node>()
  for (const key of keys) {
    const node = direct.get(key) ?? rest
    if (!node) found.push(say(`its demo does not take ${key}, so the ${key} control changes nothing.`))
    else sourceOf.set(key, node)
  }
  // A name in the props' own type is not a use.
  const unused = (node: Node) => {
    const name = Node.isBindingElement(node) ? node.getNameNode() : node.getFirstDescendantByKind(SyntaxKind.Identifier)
    return !name || !Node.isIdentifier(name) || name.findReferencesAsNodes().filter(n => n !== name && !n.getAncestors().includes(param)).length === 0
  }
  for (const [key, element] of direct) if (keys.includes(key) && unused(element)) found.push(say(`its demo takes ${key} but never uses it, so the ${key} control changes nothing.`))
  const inRest = keys.filter(key => !direct.has(key))
  if (rest && inRest.length && Node.isBindingElement(rest) && unused(rest)) found.push(say(`its demo takes ${inRest.join(', ')} in ...${rest.getName()} but never passes them on.`))

  /** The declaration a name refers to, in this file. */
  const nodeOfDeclaration = (id: Node): Node | undefined => {
    const parent = id.getParent()
    const symbol = parent && Node.isShorthandPropertyAssignment(parent) && parent.getNameNode() === id ? checker.compilerObject.getShorthandAssignmentValueSymbol(parent.compilerNode) : id.getSymbol()?.compilerSymbol
    const declaration = symbol?.declarations?.[0]
    if (!declaration || declaration.getSourceFile().fileName !== file.compilerNode.fileName) return undefined
    return file.getDescendants().find(n => n.compilerNode === declaration)
  }

  /** Whether an expression is worked out from a choice, through the local names it uses. */
  const derives = (expression: Node, key: string, seen = new Set<Node>()): boolean => {
    const source = sourceOf.get(key)
    if (!source) return false
    for (const id of [expression, ...expression.getDescendants()].filter(Node.isIdentifier)) {
      const declaration = nodeOfDeclaration(id)
      if (!declaration || seen.has(declaration)) continue
      seen.add(declaration)
      if (declaration === source) return true
      const local = Node.isVariableDeclaration(declaration) ? declaration : Node.isBindingElement(declaration) && !helperOf(declaration) ? declaration.getFirstAncestorByKind(SyntaxKind.VariableDeclaration) : undefined
      const init = local?.getInitializer()
      if (init && derives(init, key, seen)) return true
    }
    return false
  }

  /** The local component a destructured prop belongs to, such as Progress's `Bar`, unless it is the demo itself. */
  const helperOf = (element: BindingElement): string | undefined => {
    const fn = element.getParent()?.getParent()?.getParent()
    if (!fn || fn === main) return undefined
    const name = Node.isFunctionDeclaration(fn) ? fn.getName() : Node.isArrowFunction(fn) || Node.isFunctionExpression(fn) ? fn.getParentIfKind(SyntaxKind.VariableDeclaration)?.getName() : undefined
    return name && /^[A-Z]/.test(name) ? name : undefined
  }

  const elements = file.getDescendants().filter((n): n is Element => Node.isJsxOpeningElement(n) || Node.isJsxSelfClosingElement(n))
  const tagOf = (element: Element) => element.getTagNameNode().getText()
  const attributeOf = (element: Element, name: string) => element.getAttributes().find((a): a is JsxAttribute => Node.isJsxAttribute(a) && a.getNameNode().getText() === name)
  const valueNode = (attribute: JsxAttribute): Node | undefined => {
    const init = attribute.getInitializer()
    if (!init) return undefined
    return Node.isJsxExpression(init) ? init.getExpression() : init
  }

  /** Whether a value reaches the prop from the choice, following a helper's prop out to where the helper is used. */
  const reaches = (value: Node | undefined, key: string, seen = new Set<Node>()): boolean => {
    if (!value || seen.has(value)) return false
    seen.add(value)
    if (derives(value, key)) return true
    const helper = helperProp(value)
    return !!helper && elements.filter(e => tagOf(e) === helper.name).some(e => reaches(valueOrUndefined(e, helper.prop), key, seen))
  }
  const valueOrUndefined = (element: Element, prop: string) => {
    const attribute = attributeOf(element, prop)
    return attribute && valueNode(attribute)
  }
  /** When a value is a helper's own prop, which helper and which prop. */
  const helperProp = (value: Node) => {
    if (!Node.isIdentifier(value)) return undefined
    const declaration = nodeOfDeclaration(value)
    if (!declaration || !Node.isBindingElement(declaration)) return undefined
    const name = helperOf(declaration)
    return name ? { name, prop: declaration.getPropertyNameNode()?.getText() ?? declaration.getName() } : undefined
  }

  /** Whether the control can show this value written by hand: the same value would be a picture of it. */
  const reachable = (value: Node, choice: Choice, prop: Prop | undefined): boolean | undefined => {
    const node = Node.isParenthesizedExpression(value) ? value.getExpression() : value
    if (Node.isNullLiteral(node) || (Node.isIdentifier(node) && node.getText() === 'undefined')) return false
    if (Node.isStringLiteral(node) || Node.isNoSubstitutionTemplateLiteral(node)) return !isRange(choice) && choice.options.includes(node.getLiteralText())
    if (Node.isNumericLiteral(node)) return isRange(choice) && node.getLiteralValue() >= choice.min && node.getLiteralValue() <= choice.max
    if (Node.isTrueLiteral(node) || Node.isFalseLiteral(node)) return !isRange(choice) && prop?.type === 'boolean'
    return undefined
  }

  // Only the demo and its own helpers; its other exports, such as Playground, are not the demo.
  const inDemo = (element: Element) => !element.getAncestors().some(a => a !== main && (Node.isFunctionDeclaration(a) || Node.isVariableStatement(a)) && a.isExported?.())
  const demoElements = elements.filter(inDemo)

  /** Judges one value set on a part, or given to a helper on its way to the part (`via`), by hand or from elsewhere. */
  const judge = (value: Node | undefined, key: string, part: string, at: Node, via = '', seen = new Set<Node>()): string[] => {
    const choice = demo.choices[key]
    const prop = demo.parts.find(p => p.name === part)?.props.find(p => p.name === key)
    const on = `${key} on ${part}${via}`
    if (!value) return isRange(choice) || prop?.type !== 'boolean' ? [] : [say(`its demo sets ${on} by hand (${where(at)}), a value the ${key} control already shows.`)]
    const byHand = reachable(value, choice, prop)
    if (byHand === true) return [say(`its demo sets ${on} to ${value.getText()} by hand (${where(at)}), a value the ${key} control already shows.`)]
    if (byHand === false) return []
    if (derives(value, key)) return []
    const helper = helperProp(value)
    if (helper && !seen.has(value)) {
      seen.add(value)
      const uses = demoElements.filter(e => tagOf(e) === helper.name)
      return uses.flatMap(use => judge(valueOrUndefined(use, helper.prop), key, part, use, `${via} through ${helper.name}`, seen))
    }
    return [say(`its demo sets ${on} from ${value.getText()} (${where(at)}), not from the ${key} choice, so it can draw pictures of values the ${key} control already shows.`)]
  }
  // The part named as the component (Toggle's Toggle, Scroll area's ScrollArea) always follows its choices.
  const mainPart = demo.parts.find(part => part.name.toLowerCase() === demo.name.replace(/\s+/g, '').toLowerCase())?.name

  for (const key of keys) {
    if (!sourceOf.has(key)) continue
    const parts = demo.parts.filter(part => part.props.some(p => p.name === key)).map(part => part.name)
    for (const part of parts) {
      const ofPart = demoElements.filter(e => tagOf(e) === part)
      const given = ofPart.some(e => {
        const attribute = attributeOf(e, key)
        if (attribute) return reaches(valueNode(attribute), key)
        return e.getAttributes().some(a => Node.isJsxSpreadAttribute(a) && derives(a.getExpression(), key))
      })
      if (!given && part !== mainPart) continue
      for (const element of ofPart) {
        const attribute = attributeOf(element, key)
        if (attribute) found.push(...judge(valueNode(attribute), key, part, element))
        else if (!element.getAttributes().some(a => Node.isJsxSpreadAttribute(a))) found.push(say(`its demo draws a ${part} without ${key} (${where(element)}), so that one does not follow the ${key} control.`))
      }
    }
  }
  return [...new Set(found)]
}

/** The function a file exports as its default. */
function defaultExport(file: SourceFile) {
  for (const declaration of file.getDefaultExportSymbol()?.getDeclarations() ?? []) {
    if (Node.isFunctionDeclaration(declaration) || Node.isArrowFunction(declaration) || Node.isFunctionExpression(declaration)) return declaration
    if (Node.isExportAssignment(declaration)) {
      const expression: Expression = declaration.getExpression()
      if (Node.isArrowFunction(expression) || Node.isFunctionExpression(expression)) return expression
      if (Node.isIdentifier(expression)) {
        const target = file.getFunction(expression.getText()) ?? file.getVariableDeclaration(expression.getText())?.getInitializer()
        if (target && (Node.isFunctionDeclaration(target) || Node.isArrowFunction(target) || Node.isFunctionExpression(target))) return target
      }
    }
  }
  return undefined
}
