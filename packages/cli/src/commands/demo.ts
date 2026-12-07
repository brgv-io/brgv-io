/* demo write: replaces one component's demo, and only that file, then remakes docs.json from the code. */
import { existsSync, lstatSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { Node, Project, SyntaxKind, ts } from 'ts-morph'
import { fromTop, loadComponents, loadFresh, type Garden } from '../garden.ts'

export async function demoWrite({ component, content }: { package: 'thread'; component: string; content: string }, garden: Garden) {
  const table = await loadComponents(garden.components)
  const entry = Object.hasOwn(table, component) ? table[component] : undefined
  if (!entry) return { ok: false, problems: [`thread has no component "${component}": brgv item list thread lists them, as component/<name>.`] }
  const file = join(garden.demos, `${component}.tsx`)
  const at = fromTop(garden, file)
  const wrongPlace = placeProblems(garden, file, at)
  if (wrongPlace.length) return { ok: false, problems: wrongPlace }
  const old = readFileSync(file, 'utf8')
  const refused = contentProblems(garden, file, content, old).map(p => `${entry.name}'s demo ${p}`)
  if (refused.length) return { ok: false, problems: refused }
  const changed = old !== content
  if (changed) replace(file, content)
  // Remade even when the demo is the same, so a repeat after a crash between the two finishes the work.
  const docs = (await remakeDocs(garden)) ? 'remade' : 'unchanged'
  return { ok: true, changed, file: at, docs }
}

/** The demo is a file that is already there, itself, in thread's demos: no new file, no link that leads elsewhere. */
function placeProblems(garden: Garden, file: string, at: string): string[] {
  if (!existsSync(file)) return [`There is no demo at ${at}. A new demo means a new component, which is Bhargav's to make.`]
  const stat = lstatSync(file)
  if (stat.isSymbolicLink() || !stat.isFile()) return [`${at} is not a plain file, so it is not written.`]
  const demos = join(realpathSync(garden.root), 'packages', 'thread', 'src', 'demos')
  if (realpathSync(garden.demos) !== demos || realpathSync(file) !== join(demos, basename(file))) return [`${at} leads outside thread's demos, so it is not written.`]
  return []
}

/** What the new text may not do, as the ends of sentences that start with the demo's name. */
export function contentProblems(garden: Garden, file: string, content: string, old: string): string[] {
  const project = new Project({ useInMemoryFileSystem: true, compilerOptions: { jsx: ts.JsxEmit.Preserve } })
  const source = project.createSourceFile(basename(file), content)
  const broken = project.getProgram().compilerObject.getSyntacticDiagnostics(source.compilerNode)
  if (broken.length) {
    return broken.map(d => `does not parse: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')} (line ${source.getLineAndColumnAtPos(d.start ?? 0).line}).`)
  }
  const found: string[] = []
  if (!source.getDefaultExportSymbol()) found.push('needs a default export: the demo itself.')
  const before = project.createSourceFile(`old-${basename(file)}`, old)
  if (before.getExportedDeclarations().has('Playground') && !source.getExportedDeclarations().has('Playground')) {
    found.push('must keep exporting Playground: demos/index.ts loads it.')
  }
  const thread = JSON.parse(readFileSync(join(garden.thread, 'package.json'), 'utf8'))
  const allowed = new Set(Object.keys({ ...thread.dependencies, ...thread.peerDependencies }))
  const src = realpathSync(garden.src)
  const specifiers = [
    ...source.getImportDeclarations().map(d => ({ node: d as Node, spec: d.getModuleSpecifierValue() })),
    ...source.getExportDeclarations().flatMap(d => (d.getModuleSpecifierValue() ? [{ node: d as Node, spec: d.getModuleSpecifierValue()! }] : [])),
  ]
  for (const { node, spec } of specifiers) {
    const line = node.getStartLineNumber()
    if (spec.startsWith('.')) {
      const target = resolve(realpathSync(dirname(file)), spec)
      if (!target.startsWith(src + sep)) found.push(`imports ${spec} (line ${line}), which is outside thread's src.`)
    } else if (spec.startsWith('node:') || builtinModules.includes(spec.split('/')[0])) found.push(`imports ${spec} (line ${line}): a demo may not reach Node.`)
    else {
      const name = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]
      if (name !== '@brgv/thread' && !allowed.has(name)) found.push(`imports ${spec} (line ${line}), which thread does not depend on.`)
    }
  }
  for (const call of source.getDescendantsOfKind(SyntaxKind.CallExpression)) {
    const callee = call.getExpression()
    if (callee.getKind() === SyntaxKind.ImportKeyword) found.push(`loads a module while it runs (import(), line ${call.getStartLineNumber()}): import it at the top instead.`)
    else if (Node.isIdentifier(callee) && callee.getText() === 'require') found.push(`calls require (line ${call.getStartLineNumber()}): import at the top instead.`)
  }
  return found
}

/** Replaces a file in one step: it is the old text or the new, never half of one. */
export function replace(file: string, text: string) {
  const temp = join(dirname(file), `.${basename(file)}.brgv-${process.pid}`)
  writeFileSync(temp, text, { flag: 'wx' })
  try {
    renameSync(temp, file)
  } finally {
    rmSync(temp, { force: true })
  }
}

type DocsScript = { makeDocs: () => { docs: unknown }; json: (docs: unknown) => string }

/** What thread's docs script makes from the code now. */
export async function docsMade(garden: Garden): Promise<string> {
  const { makeDocs, json } = await loadFresh<DocsScript>(join(garden.thread, 'scripts', 'docs.mjs'))
  return json(makeDocs().docs)
}

/** Writes docs.json again when the code makes something else. Whether it did. */
export async function remakeDocs(garden: Garden): Promise<boolean> {
  const made = await docsMade(garden)
  if (readFileSync(garden.docs, 'utf8') === made) return false
  replace(garden.docs, made)
  return true
}
