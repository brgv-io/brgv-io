// A copy of the checkout's thread, for the tests that write: the command runs on it through BRGV_ROOT and the real
// thread is never touched. Its node_modules is the real one, linked, so it resolves, builds docs and typechecks as
// thread does. The copy is a git repository whose main holds it as copied, so check's design rules find the lines a
// test changes, and it has the workspace's top package.json and pnpm-workspace.yaml, so check finds every role.
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { writeChoices } from '../src/choices.ts'
import { choicesNow } from '../src/commands/choices.ts'
import { COMPONENTS } from '../../thread/src/components.ts'

export const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const MAIN = fileURLToPath(new URL('../src/main.ts', import.meta.url))

/** Runs git in a copy, as no one in particular, with no hooks or signing. */
export function git(root, ...args) {
  const run = spawnSync('git', ['-C', root, '-c', 'user.name=brgv test', '-c', 'user.email=test@brgv.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { encoding: 'utf8' })
  if (run.status !== 0) throw new Error(`git ${args.join(' ')}: ${run.stderr}`)
  return run.stdout
}

export function copyOfThread() {
  const root = mkdtempSync(join(tmpdir(), 'brgv-'))
  for (const file of ['tsconfig.base.json', 'package.json', 'pnpm-workspace.yaml']) cpSync(join(ROOT, file), join(root, file))
  mkdirSync(join(root, 'apps', 'swatch'), { recursive: true })
  cpSync(join(ROOT, 'apps', 'swatch', 'package.json'), join(root, 'apps', 'swatch', 'package.json'))
  const thread = join(ROOT, 'packages', 'thread')
  cpSync(thread, join(root, 'packages', 'thread'), { recursive: true, filter: from => !from.startsWith(join(thread, 'node_modules')) })
  symlinkSync(join(thread, 'node_modules'), join(root, 'packages', 'thread', 'node_modules'))
  writeFileSync(join(root, '.gitignore'), 'node_modules\n')
  git(root, 'init', '-q', '-b', 'main')
  git(root, 'add', '-A')
  git(root, 'commit', '-q', '-m', 'The copy')
  return { root, thread: join(root, 'packages', 'thread'), remove: () => rmSync(root, { recursive: true, force: true }) }
}

/** Runs the command on a checkout, with its stdin, and reads its answer. */
export function brgv(root, args, input) {
  const run = spawnSync(process.execPath, [MAIN, ...args], { env: { ...process.env, BRGV_ROOT: root }, input: input ?? '', encoding: 'utf8', timeout: 5 * 60_000 })
  let answer
  try {
    answer = JSON.parse(run.stdout)
  } catch {
    answer = run.stdout
  }
  return { code: run.status, answer, stderr: run.stderr }
}

/** Toggle's demo before the command first ran on it: rows of pictures, one per variant, and no props. */
export const TOGGLE_BEFORE = [
  "import type { ComponentProps } from 'react'",
  "import { BoldIcon, BookmarkIcon } from 'lucide-react'",
  "import { Toggle } from '@brgv/thread/ui/toggle'",
  "import { Row, Specimen } from './specimen.tsx'",
  '',
  "const VARIANTS = ['default', 'outline'] as const",
  '',
  'export default function ToggleDemo() {',
  '  return (',
  '    <Specimen>',
  '      {VARIANTS.map(variant => (',
  '        <Row key={variant} label={`${variant}: off, on`}>',
  '          <Toggle variant={variant} size="icon" aria-label="Bold, off">',
  '            <BoldIcon />',
  '          </Toggle>',
  '          <Toggle variant={variant} size="icon" defaultPressed aria-label="Bold, on">',
  '            <BoldIcon />',
  '          </Toggle>',
  '          <Toggle variant={variant}>',
  '            <BookmarkIcon data-icon="inline-start" />',
  '            Save',
  '          </Toggle>',
  '          <Toggle variant={variant} defaultPressed>',
  '            <BookmarkIcon data-icon="inline-start" />',
  '            Saved',
  '          </Toggle>',
  '        </Row>',
  '      ))}',
  '      <Row label="Disabled">',
  '        <Toggle variant="outline" disabled>',
  '          Off',
  '        </Toggle>',
  '        <Toggle variant="outline" defaultPressed disabled>',
  '          On',
  '        </Toggle>',
  '      </Row>',
  '    </Specimen>',
  '  )',
  '}',
  '',
  "/** One Toggle, its props set from the viewer's controls. */",
  "export function Playground(props: Pick<ComponentProps<typeof Toggle>, 'variant' | 'size'>) {",
  '  return (',
  '    <Toggle aria-label="Bold" {...props}>',
  '      <BoldIcon />',
  '    </Toggle>',
  '  )',
  '}',
].join('\n') + '\n'

/** Puts Toggle in a copy back as it was before the command first ran on it, with no choices, its old demo and its
 * Playground in PLAYGROUNDS, so the tests that write start where that run started, whatever Toggle is now. */
export function toggleAsBefore(copy) {
  const components = join(copy.thread, 'src', 'components.ts')
  writeFileSync(components, writeChoices(readFileSync(components, 'utf8'), 'toggle', {}, choicesNow(COMPONENTS.toggle)).source)
  writeFileSync(join(copy.thread, 'src', 'demos', 'toggle.tsx'), TOGGLE_BEFORE)
  const index = join(copy.thread, 'src', 'demos', 'index.ts')
  const button = "  button: playground(() => import('./button.tsx')),\n"
  const text = readFileSync(index, 'utf8')
  if (!text.includes(button)) throw new Error("demos/index.ts has no line for Button's Playground to put Toggle's after.")
  if (!text.includes("  toggle: playground(")) writeFileSync(index, text.replace(button, `${button}  toggle: playground(() => import('./toggle.tsx')),\n`))
}
