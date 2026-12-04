import type { ComponentProps } from 'react'
import { FileCodeIcon, TerminalIcon } from 'lucide-react'
import { useHighlightedCode } from '@brgv/thread/hooks/use-highlighted-code'
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockFooter,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from '@brgv/thread/ui/code-block'
import { Row, Specimen } from './specimen.tsx'

const BASKET = `type Fruit = {
  name: string
  ripe: boolean
}

function ripe(all: Fruit[]) {
  return all.filter(f => f.ripe)
}`
const CHANGE = `function ripe(all: Fruit[]) {
  return all.filter(f => f.ripe)
  return all.filter(isRipe)
}`
const FOLDER = `mkdir notes
cd notes
echo "First note" > today.txt`
const HELLO = 'echo "Hello"'
const ERROR = `TypeError: all.filter is not a function
    at ripe (basket.ts:7:14)`

type CodeProps = Omit<ComponentProps<typeof CodeBlockContent>, 'children'> & {
  code: string
  language: string
  marks?: Record<number, ComponentProps<typeof CodeBlockLine>['variant']>
}

/** The code, line by line, coloured once its language has loaded. `marks` gives lines a look, by their place from 0. */
function Code({ code, language, marks = {}, ...props }: CodeProps) {
  const lines = useHighlightedCode(code, language)
  return (
    <CodeBlockContent {...props}>
      {lines.map((line, i) => (
        <CodeBlockLine key={i} variant={marks[i]}>
          {line}
        </CodeBlockLine>
      ))}
    </CodeBlockContent>
  )
}

function Head({ code, name, shell }: { code: string; name: string; shell?: boolean }) {
  return (
    <CodeBlockHeader>
      <CodeBlockTitle>
        {shell ? <TerminalIcon /> : <FileCodeIcon />}
        {name}
      </CodeBlockTitle>
      <CodeBlockActions>
        <CodeBlockCopyButton value={code} />
      </CodeBlockActions>
    </CodeBlockHeader>
  )
}

export default function CodeBlockDemo() {
  return (
    <Specimen>
      <Row label="With a header, title and copy button">
        <CodeBlock>
          <Head code={BASKET} name="basket.ts" />
          <Code code={BASKET} language="ts" />
        </CodeBlock>
      </Row>
      <Row label="Line numbers, three lines highlighted">
        <CodeBlock>
          <Code code={BASKET} language="ts" lineNumbers marks={{ 5: 'highlighted', 6: 'highlighted', 7: 'highlighted' }} />
        </CodeBlock>
      </Row>
      <Row label="A line removed and a line added, numbered from 6">
        <CodeBlock>
          <Code code={CHANGE} language="ts" lineNumbers startLine={6} marks={{ 1: 'removed', 2: 'added' }} />
        </CodeBlock>
      </Row>
      <Row label="Small">
        <CodeBlock size="sm">
          <Head code={FOLDER} name="Terminal" shell />
          <Code code={FOLDER} language="bash" />
        </CodeBlock>
      </Row>
      <Row label="With a footer">
        <CodeBlock>
          <Code code={FOLDER} language="bash" />
          <CodeBlockFooter>Finished in 0.4 s</CodeBlockFooter>
        </CodeBlock>
      </Row>
      <Row label="Destructive, its lines wrapped">
        <CodeBlock variant="destructive">
          <CodeBlockHeader>
            <CodeBlockTitle>Error</CodeBlockTitle>
          </CodeBlockHeader>
          <CodeBlockContent wrap>{ERROR}</CodeBlockContent>
        </CodeBlock>
      </Row>
      <Row label="One line, its copy button shown on hover or touch">
        <CodeBlock>
          <CodeBlockActions>
            <CodeBlockCopyButton value={HELLO} />
          </CodeBlockActions>
          <Code code={HELLO} language="bash" />
        </CodeBlock>
      </Row>
    </Specimen>
  )
}
