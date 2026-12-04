import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Node, Project, SyntaxKind, TypeFormatFlags, ts } from 'ts-morph'
import { NOTES } from '../src/notes.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const OUT = new URL('../src/docs.json', import.meta.url)

const TOKENS = new Set([...readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8').matchAll(/(--[a-z0-9-]+):/g)].map(m => m[1]))
const COLOUR_UTILITIES = /^(?:bg|text|border(?:-[trblxy])?|ring|ring-offset|outline|fill|stroke|from|via|to|divide|shadow|accent|caret|decoration|placeholder)-(.+)$/
const RADIUS_UTILITY = /^rounded(?:-[trblse]{1,2})?-(sm|md|lg|xl|2xl|3xl|4xl)$/

/** The docs of every component in `src/ui`, by item id, read from its code and its demo, and the props of thread's
 * own that have no line in `notes.ts`. */
export function makeDocs() {
  const project = new Project({ tsConfigFilePath: `${root}tsconfig.json`, skipAddingFilesFromTsConfig: true })
  const files = readdirSync(`${root}src/ui`).filter(f => f.endsWith('.tsx')).map(f => f.replace(/\.tsx$/, '')).sort()
  for (const file of files) project.addSourceFileAtPath(`${root}src/ui/${file}.tsx`)
  for (const file of files) project.addSourceFileAtPathIfExists(`${root}src/demos/${file}.tsx`)
  project.resolveSourceFileDependencies()
  const missing = []
  const docs = Object.fromEntries(files.map(file => {
    const doc = docsOf(project, file)
    for (const part of doc.parts) {
      part.props = part.props.map(({ own, ...prop }) => {
        const says = NOTES[file]?.[`${part.name}.${prop.name}`] ?? NOTES[file]?.[prop.name] ?? NOTES['*'][prop.name] ?? prop.says
        if (own && !says) missing.push(`${file}: ${part.name}.${prop.name}`)
        return omitEmpty({ ...prop, says })
      })
    }
    return [`component/${file}`, doc]
  }))
  return { docs, missing }
}

function docsOf(project, file) {
  const source = project.getSourceFileOrThrow(`${root}src/ui/${file}.tsx`)
  const exported = [...source.getExportedDeclarations().keys()]
  const parts = exported
    .filter(name => /^[A-Z]/.test(name))
    .map(name => [name, source.getFunction(name) ?? source.getVariableDeclaration(name)?.getInitializerIfKind(SyntaxKind.ArrowFunction)])
    .filter(([, fn]) => fn)
    .map(([name, fn]) => partOf(source, name, fn))
  const demo = project.getSourceFile(`${root}src/demos/${file}.tsx`)
  return omitEmpty({
    import: `import { ${exported.join(', ')} } from "@brgv/thread/ui/${file}"`,
    playground: demo && playgroundOf(demo),
    parts,
    examples: demo ? examplesOf(demo) : [],
    tokens: tokensOf(source.getFullText()),
    source: `packages/thread/src/ui/${file}.tsx`,
  })
}

/** The demo's `Playground`: the part it hands its props to, the props it takes, and the code it returns. */
function playgroundOf(demo) {
  const fn = demo.getFunction('Playground')
  if (!fn?.isExported()) return undefined
  const element = rootElementOf(fn)
  const returned = fn.getFirstDescendantByKind(SyntaxKind.ReturnStatement)?.getExpression()
  const jsx = returned && Node.isParenthesizedExpression(returned) ? returned.getExpression() : returned
  return {
    part: element.getTagNameNode().getText(),
    props: fn.getParameters()[0].getType().getProperties().map(p => p.getName()),
    code: dedent(` `.repeat(jsx.getStartLinePos() === jsx.getStart() ? 0 : jsx.getStart() - jsx.getStartLinePos()) + jsx.getText()),
  }
}

function partOf(source, name, fn) {
  const param = fn.getParameters()[0]
  const root = rootElementOf(fn)
  const attributes = root ? root.getAttributes().filter(Node.isJsxAttribute) : []
  const slot = attributes.find(a => a.getNameNode().getText() === 'data-slot')?.getInitializer()
  return omitEmpty({
    name,
    renders: root && rendersOf(source, fn, root.getTagNameNode().getText()),
    passes: param && passesOf(source, param),
    slot: slot && Node.isStringLiteral(slot) ? slot.getLiteralText() : undefined,
    attributes: [...new Set(attributes.map(a => a.getNameNode().getText()).filter(n => n.startsWith('data-') && n !== 'data-slot'))],
    props: param ? propsOf(param, textWithImports(source)) : [],
  })
}

/** The element the part hands its props to, or else the first one it returns. */
function rootElementOf(fn) {
  const elements = fn.getDescendants().filter(n => Node.isJsxOpeningElement(n) || Node.isJsxSelfClosingElement(n))
  return elements.find(e => e.getAttributes().some(a => Node.isJsxSpreadAttribute(a) && a.getExpression().getText() === 'props')) ?? elements[0]
}

function rendersOf(source, fn, tag) {
  if (/^[a-z]/.test(tag)) return `<${tag}>`
  const [head, ...rest] = tag.split('.')
  const local = fn.getDescendantsOfKind(SyntaxKind.VariableDeclaration).find(d => d.getName() === head)
  if (local) {
    const strings = local.getDescendantsOfKind(SyntaxKind.StringLiteral)
    return strings.length ? `<${strings.at(-1).getLiteralText()}>` : undefined
  }
  const imported = importOf(source, head)
  if (!imported) return tag
  const name = [imported.name, ...rest].join('.')
  return imported.module.startsWith('@brgv/thread') ? name : `${name} (${imported.module})`
}

/** The component's code followed by the code of the thread components it imports, which a borrowed prop's values come from. */
function textWithImports(source) {
  const imported = source.getImportDeclarations().map(d => d.getModuleSpecifierSourceFile()).filter(f => f && f.getFilePath().startsWith(`${root}src/`))
  return [source, ...imported].map(f => f.getFullText()).join('\n')
}

function importOf(source, alias) {
  for (const declaration of source.getImportDeclarations()) {
    for (const named of declaration.getNamedImports()) {
      if ((named.getAliasNode()?.getText() ?? named.getName()) === alias) return { name: named.getName(), module: declaration.getModuleSpecifierValue() }
    }
  }
}

function passesOf(source, param) {
  const text = param.getTypeNode()?.getText() ?? ''
  const element = text.match(/ComponentProps<"(\w+)">/)
  if (element) return `<${element[1]}>`
  const typeOf = text.match(/ComponentProps<typeof ([\w.]+)>/)
  if (!typeOf) return undefined
  const [head, ...rest] = typeOf[1].split('.')
  const imported = importOf(source, head)
  if (!imported) return typeOf[1]
  const name = [imported.name, ...rest].join('.')
  return imported.module.startsWith('@brgv/thread') ? name : `${name} (${imported.module})`
}

const FLAGS = TypeFormatFlags.NoTruncation | TypeFormatFlags.UseAliasDefinedOutsideCurrentScope | TypeFormatFlags.WriteArrowStyleSignature

/** The part's own props, its variants and its primitive's props; the plain HTML props it passes on are left out. */
function propsOf(param, text) {
  const defaults = new Map()
  const binding = param.getNameNode()
  if (Node.isObjectBindingPattern(binding)) {
    for (const element of binding.getElements()) {
      const init = element.getInitializer()
      if (init) defaults.set(element.getName(), init.getText().replace(/^"(.*)"$/, '$1'))
    }
  }
  const checker = param.getProject().getTypeChecker()
  return param.getType().getProperties()
    .filter(symbol => {
      const file = symbol.getDeclarations()[0]?.getSourceFile().getFilePath() ?? ''
      return !file.includes('/@types/react/') && !file.includes('/typescript/lib/')
    })
    .map(symbol => {
      const type = checker.getTypeOfSymbolAtLocation(symbol, param)
      const values = literalsOf(type, text)
      const says = ts.displayPartsToString(symbol.compilerSymbol.getDocumentationComment(checker.compilerObject)).trim().replace(/\s*\n\s*/g, ' ')
      const file = symbol.getDeclarations()[0]?.getSourceFile().getFilePath() ?? ''
      return omitEmpty({
        own: !file || file.startsWith(`${root}src/`) || file.includes('class-variance-authority') || undefined,
        name: symbol.getName(),
        type: values ? values.map(v => JSON.stringify(v)).join(' | ') : typeTextOf(type, param),
        values,
        default: defaults.get(symbol.getName()),
        required: !symbol.isOptional(),
        says: says || undefined,
      })
    })
    .sort((a, b) => Number(b.required) - Number(a.required) || a.name.localeCompare(b.name))
}

/** A list of string values, in the order the component's code writes them. */
function literalsOf(type, text) {
  const members = (type.isUnion() ? type.getUnionTypes() : [type]).filter(t => !t.isUndefined() && !t.isNull())
  if (members.length < 2 || !members.every(t => t.isStringLiteral())) return undefined
  const at = value => {
    const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const key = text.search(new RegExp(`(?:^|[\\s{,])"?${escaped}"?:\\s`, 'm'))
    const quoted = text.indexOf(`"${value}"`)
    return key >= 0 ? key : quoted >= 0 ? quoted : Infinity
  }
  return members.map(t => t.getLiteralValue()).map((v, i) => [v, at(v), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([v]) => v)
}

function typeTextOf(type, node) {
  const text = type.getText(node, FLAGS)
  return text.replace(/ \| undefined$/, '').replace(/^\((.*)\)$/, '$1').replace(/^undefined \| /, '').replace(/\bfalse \| true\b/, 'boolean').replace(/import\("[^"]+"\)\./g, '')
}

/** Each labelled row of the demo, with the code of what it shows and the demo's own helpers it uses. */
function examplesOf(demo) {
  const rows = demo.getDescendantsOfKind(SyntaxKind.JsxElement).filter(e => e.getOpeningElement().getTagNameNode().getText() === 'Row')
  return rows.map(row => {
    const label = row.getOpeningElement().getAttribute('label')?.getInitializer()
    const children = demo.getFullText().slice(row.getOpeningElement().getEnd(), row.getClosingElement().getStart())
    const code = dedent(children.replace(/^\s*\n/, '').trimEnd())
    return { label: labelOf(label), code: [...helpersOf(demo, code), code].join('\n\n') }
  })
}

function labelOf(initializer) {
  if (!initializer) return 'Example'
  if (Node.isStringLiteral(initializer)) return initializer.getLiteralText()
  const inner = initializer.getExpression?.()
  if (inner && (Node.isStringLiteral(inner) || Node.isNoSubstitutionTemplateLiteral(inner))) return inner.getLiteralText()
  return (inner ?? initializer).getText().replace(/^`|`$/g, '').replace(/\$\{(\w+)\}/g, '{$1}')
}

/** The demo's top-level functions and constants that the code uses, in the order they are written. */
function helpersOf(demo, code) {
  const declarations = demo.getStatements().filter(s => (Node.isFunctionDeclaration(s) && !s.isDefaultExport()) || Node.isVariableStatement(s))
  const nameOf = s => (Node.isFunctionDeclaration(s) ? [s.getName()] : s.getDeclarations().map(d => d.getName()))
  const used = new Set()
  const visit = text => {
    for (const statement of declarations) {
      if (used.has(statement)) continue
      if (nameOf(statement).some(name => new RegExp(`\\b${name}\\b`).test(text))) {
        used.add(statement)
        visit(statement.getText())
      }
    }
  }
  visit(code)
  return declarations.filter(s => used.has(s)).map(s => s.getText())
}

function dedent(text) {
  const lines = text.split('\n')
  const indents = lines.filter(l => l.trim()).map(l => l.match(/^ */)[0].length)
  const cut = indents.length ? Math.min(...indents) : 0
  return lines.map(l => l.slice(cut)).join('\n').trim()
}

/** The design tokens a component's code reads: CSS variables, and the colour, corner and font utilities made from them. */
function tokensOf(text) {
  const found = new Set()
  for (const [, name] of text.matchAll(/(--[a-z][a-z0-9-]*)/g)) if (TOKENS.has(name)) found.add(name)
  for (const raw of text.split(/[\s"'`]+/)) {
    const utility = raw.split(':').pop().replace(/^!|!$/g, '').replace(/\/\d+$/, '')
    const colour = utility.match(COLOUR_UTILITIES)?.[1]
    if (colour && TOKENS.has(`--${colour}`)) found.add(`--${colour}`)
    const radius = utility.match(RADIUS_UTILITY)?.[1]
    if (radius) found.add(`--radius-${radius}`)
    const font = utility.match(/^font-(\w+)$/)?.[1]
    if (font && TOKENS.has(`--font-${font}`)) found.add(`--font-${font}`)
  }
  return [...found].sort()
}

function omitEmpty(object) {
  const kept = ['props', 'attributes', 'parts', 'examples', 'tokens']
  return Object.fromEntries(Object.entries(object).filter(([key, v]) => v !== undefined && (kept.includes(key) || !(Array.isArray(v) && v.length === 0))))
}

export const json = docs => `${JSON.stringify(docs, null, 2)}\n`

if (import.meta.url === `file://${process.argv[1]}`) {
  const { docs, missing } = makeDocs()
  writeFileSync(OUT, json(docs))
  if (missing.length) console.warn(`Props with no line in src/notes.ts:\n${missing.join('\n')}`)
}
