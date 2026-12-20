/* The element commands (W-036): an agent's way to build an element for the kit while Bhargav watches it in the World
   Lab. element register registers it on brgv.io's server with its name and one line, and writes its starter file.
   element push holds the file to TypeScript's check, with loom's and three.js's types, then sends its code and
   controls, and the element's page draws it again. element still has the
   server draw what was sent, and saves the picture, so the agent sees what it built. element show says where an
   element stands: in progress, made from the build Bhargav approved, or made with a newer build in progress
   (W-047). Approving is his, in the lab: no command here does it. The file is
   .brgv/elements/<id>.ts in the checkout, in the folder git ignores: the server keeps the latest sent, not git. */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Node, Project, SyntaxKind, ts } from 'ts-morph'
import { parseArgs } from '@brgv/api'
import * as elements from '@brgv/api/elements'
import { ELEMENTS, STILLS } from '../declaration.ts'
import { ROOT, fromTop, type Garden } from '../garden.ts'
import { call, serverOf } from '../server.ts'
import type { Answer } from './index.ts'
import { keep } from './world.ts'

const no = (...problems: string[]) => ({ ok: false as const, problems })

const elementFile = (garden: Garden, id: string) => join(garden.root, ELEMENTS, `${id}.ts`)
/** Where the element's page is in the control center. */
const pageOf = (id: string) => `#/world-lab/elements/${id}`

/** The file an element starts from: no controls, and nothing drawn. */
export const starter = ({ id, name, says }: { readonly id: string; readonly name: string; readonly says: string }) => `/* ${name}: ${says}
   An element in progress. \`pnpm brgv element push ${id}\` sends this file to brgv.io's server, and the element's page
   in the World Lab draws it again, with its controls. \`pnpm brgv element still ${id}\` then has the server draw it
   and saves the picture, with any errors and warnings: look at it after each push.

   The file is sent as one JavaScript module, so it may import types only. It is held to TypeScript's check before it
   is sent. Units are metres, z is up, and a tile is 1 by 1. The element stands on z = 0, centred on x and y.

   The file gives the shape, and each part's own colour. How it looks is its family's (W-039): the page and the still
   paint every mesh over, from its colour. What the mesh gives off (emissive) and how far it can be seen through are
   kept; its roughness, and any light here, do not show. */
import type { ColourOf, Drawn, Scene3D } from '@brgv/loom'

/** The element's controls, by the name each one's value comes under: a range
 * ({ title, says, value, min, max, step }) or a pick ({ title, says, options }, the first option the one it starts
 * at). A pick whose options are all colour roles of thread's, such as element-brown, is shown as colours. Give parts
 * the element palette's colours (thread's element-* roles, W-046), named by colour: element-olive, element-brown, ... */
export const controls = {
  // height: { title: 'Height', says: 'How high it is, in metres.', value: 0.2, min: 0.2, max: 2, step: 0.2 },
  // colour: { title: 'Colour', says: 'Its colour.', options: ['element-grey', 'element-brown'] },
}

/** Draws the element from the controls' values. \`scene.three\` is three.js; \`colourOf\` turns a colour role into a
 * CSS colour. It returns the object to show, and how to free what it made. */
export function draw(scene: Scene3D, values: Record<string, number | string>, colourOf: ColourOf): Drawn {
  const THREE = scene.three
  const object = new THREE.Group()
  // const geometry = new THREE.BoxGeometry(1, 1, Number(values.height))
  // const material = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(colourOf(String(values.colour))) })
  // const mesh = new THREE.Mesh(geometry, material)
  // mesh.position.z = Number(values.height) / 2
  // object.add(mesh)
  return {
    object,
    dispose() {
      object.removeFromParent()
      // geometry.dispose()
      // material.dispose()
    },
  }
}
`

/** Where loom is, from a checkout's top: the element's file takes its types from it. */
const LOOM = 'packages/loom/src/index.ts'
/** The most problems TypeScript's check answers with. */
const TYPE_PROBLEMS_MOST = 12

/** What TypeScript's check finds wrong in an element's file, a sentence each with its line: a three.js name that is
 * not there, an argument of the wrong kind, a value used as what it is not. The file is read with the settings every
 * package shares, and `@brgv/loom` is `loom`, which brings three.js's own types with it. Only the file's own problems
 * are answered. */
export function typeProblems(file: string, loom: string): string[] {
  const project = new Project({
    skipAddingFilesFromTsConfig: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      strict: true,
      noEmit: true,
      isolatedModules: true,
      skipLibCheck: true,
      allowImportingTsExtensions: true,
      verbatimModuleSyntax: true,
      types: [],
      lib: ['lib.es2022.d.ts', 'lib.dom.d.ts'],
      paths: { '@brgv/loom': [loom] },
    },
  })
  const found = project.addSourceFileAtPath(file).getPreEmitDiagnostics().filter(each => each.getCategory() === ts.DiagnosticCategory.Error)
  // A type's name says where on this Mac its file is: three.js's is said as three.js, any other by its file's name.
  const plain = (message: string) => message.replace(/typeof import\("[^"]*three\.webgpu"\)/g, 'three.js').replace(/import\("[^"]*\/([^/"]+)"\)/g, 'import("$1")')
  const problems = found.slice(0, TYPE_PROBLEMS_MOST).map(each => `Line ${each.getLineNumber() ?? '?'} does not pass TypeScript's check: ${plain(ts.flattenDiagnosticMessageText(each.compilerObject.messageText, ' '))}`)
  if (found.length > TYPE_PROBLEMS_MOST) problems.push(`And ${found.length - TYPE_PROBLEMS_MOST} more.`)
  return problems
}

/** The code and controls an element's file gives, as they are sent; or why the file cannot be sent. Its types are
 * taken out, it may import nothing else, and it is loaded here once, to read its controls and see that it has a
 * draw. */
export async function prepare(text: string, element: string): Promise<{ readonly ok: true; readonly code: string; readonly controls: elements.ElementControls } | { readonly ok: false; readonly problems: string[] }> {
  // TypeScript's own compiler takes the types out, one file at a time: an import of types goes, any other stays.
  const made = ts.transpileModule(text, { fileName: 'element.ts', reportDiagnostics: true, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, verbatimModuleSyntax: true, removeComments: false } })
  const wrong = made.diagnostics?.find(each => each.category === ts.DiagnosticCategory.Error)
  if (wrong) return no(`The file is not TypeScript that can be read: ${ts.flattenDiagnosticMessageText(wrong.messageText, ' ')}${wrong.file && wrong.start !== undefined ? ` (line ${wrong.file.getLineAndCharacterOfPosition(wrong.start).line + 1})` : ''}`)
  const code = made.outputText
  const source = new Project({ useInMemoryFileSystem: true, compilerOptions: { allowJs: true } }).createSourceFile('element.js', code)
  const imports = [
    ...source.getImportDeclarations().map(each => `import … from ${each.getModuleSpecifier().getText()}`),
    ...source.getExportDeclarations().filter(each => each.getModuleSpecifier()).map(each => `export … from ${each.getModuleSpecifier()!.getText()}`),
    ...source.getDescendantsOfKind(SyntaxKind.CallExpression).filter(each => each.getExpression().getKind() === SyntaxKind.ImportKeyword || (Node.isIdentifier(each.getExpression()) && each.getExpression().getText() === 'require')).map(each => each.getText().slice(0, 60)),
  ]
  if (imports.length) return no(...imports.map(each => `The file may import types only (import type … from …), since it is sent as one module: it has ${each}. Build with scene.three, and keep what it needs in the file.`))
  if (Buffer.byteLength(code) > elements.CODE_MOST) return no(`The file's code is ${Buffer.byteLength(code).toLocaleString('en')} bytes: an element's code is at most ${elements.CODE_MOST.toLocaleString('en')}.`)

  let loaded: { controls?: unknown; draw?: unknown }
  try {
    loaded = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
  } catch (error) {
    return no(`The file does not load: ${(error as Error).message.split('\n')[0]}`)
  }
  if (typeof loaded.draw !== 'function') return no('The file must export draw(scene, values, colourOf): a function that builds the element and returns { object, dispose }.')
  let controls: unknown
  try {
    controls = JSON.parse(JSON.stringify(loaded.controls ?? {}))
  } catch {
    return no('The controls the file exports must be plain data: each a range ({ title, says, value, min, max, step }) or a pick ({ title, says, options }).')
  }
  const held = parseArgs(elements.push, { element, code, controls })
  if (!held.ok) return no(...held.problems.map(each => each.replace(/^The argument "controls\.([^"]+)"/, 'The control "$1"').replace(/^The argument "controls"/, 'The controls the file exports')))
  return { ok: true, code: held.args.code, controls: held.args.controls }
}

export async function register({ name, says }: { name: string; says: string }, garden: Garden): Promise<Answer> {
  const reached = serverOf()
  if (!reached.ok) return reached
  const called = await call(reached.server, elements.register, { name, says })
  if (!called.answered) return no(...called.problems)
  if (!called.answer.ok) return called.answer
  const { element } = called.answer
  const file = elementFile(garden, element.id)
  const wrote = !existsSync(file)
  if (wrote) keep(garden, file, starter(element))
  return { ok: true, changed: wrote, element, file: fromTop(garden, file), page: pageOf(element.id) }
}

export async function push({ element }: { element: string }, garden: Garden): Promise<Answer> {
  const reached = serverOf()
  if (!reached.ok) return reached
  const file = elementFile(garden, element)
  if (!existsSync(file)) return no(`There is no ${fromTop(garden, file)} here: brgv element register "<name>" "<one line>" writes it, and registering an element again with the same name and line is safe.`)
  const made = await prepare(readFileSync(file, 'utf8'), element)
  if (!made.ok) return made
  // The types are the checkout's own loom's; a checkout without one, as a test's, is read with this command's.
  const wrong = typeProblems(file, join(existsSync(join(garden.root, LOOM)) ? garden.root : ROOT, LOOM))
  if (wrong.length) return no(...wrong, `Nothing was sent. Where TypeScript is wrong about three.js, say so on the line above with // @ts-expect-error and why.`)
  const called = await call(reached.server, elements.push, { element, code: made.code, controls: made.controls })
  if (!called.answered) return no(...called.problems)
  if (!called.answer.ok) return called.answer
  return { ok: true, element: called.answer.element, file: fromTop(garden, file), controls: Object.keys(made.controls), bytes: Buffer.byteLength(made.code), page: pageOf(element) }
}

export async function still({ element, values, look, saved }: { element: string; values?: elements.ElementValues; look?: elements.ElementLook; saved?: string }, garden: Garden): Promise<Answer> {
  const reached = serverOf()
  if (!reached.ok) return reached
  const called = await call(reached.server, elements.still, { element, ...(saved ? { saved } : {}), ...(values ? { values } : {}), ...(look ? { look } : {}) }, { seconds: 120 })
  if (!called.answered) return no(...called.problems)
  if (!called.answer.ok) return called.answer
  const { picture, numbers, said } = called.answer
  // Under the element, its build and the picture's own bytes, so each picture keeps its file.
  const bytes = Buffer.from(picture.data, 'base64')
  const file = join(garden.root, STILLS, `element-${element}-build-${called.answer.element.build}-${createHash('sha256').update(bytes).digest('hex').slice(0, 12)}.${picture.type === 'image/png' ? 'png' : 'jpg'}`)
  if (!existsSync(file)) keep(garden, file, bytes)
  return { ok: true, element: called.answer.element, values: called.answer.values, look: called.answer.look, ...(saved ? { saved } : {}), file: fromTop(garden, file), numbers, said }
}

/** Where an element stands (W-047): not made yet; made, at its latest build; or made, with a newer build sent since. */
export const standingOf = (build: number, made: elements.ElementMade | undefined) => (!made ? 'in progress' : made.build === build ? 'made' : 'made, newer build in progress')

export async function show({ element }: { element: string }): Promise<Answer> {
  const reached = serverOf()
  if (!reached.ok) return reached
  const shown = await call(reached.server, elements.show, { element })
  if (!shown.answered) return no(...shown.problems)
  if (!shown.answer.ok) return shown.answer
  const listed = await call(reached.server, elements.made, {})
  if (!listed.answered) return no(...listed.problems)
  if (!listed.answer.ok) return listed.answer
  const made = listed.answer.made.find(each => each.id === element)
  const { element: latest, controls } = shown.answer
  return {
    ok: true,
    element: latest,
    controls: Object.keys(controls),
    made: made ? { build: made.build, approvedBy: made.approvedBy, approvedAt: made.approvedAt } : null,
    state: standingOf(latest.build, made),
    page: pageOf(element),
  }
}
