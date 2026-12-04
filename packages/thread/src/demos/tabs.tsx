import type { ComponentProps } from 'react'
import { CodeIcon, EyeIcon, SettingsIcon } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@brgv/thread/ui/tabs'
import type { ChoicesOf } from '../components.ts'
import { Row, Specimen } from './specimen.tsx'

const VIEWS = [
  { value: 'preview', name: 'Preview', icon: EyeIcon, says: 'The preview: what people see.' },
  { value: 'code', name: 'Code', icon: CodeIcon, says: 'The code: what makes it.' },
  { value: 'settings', name: 'Settings', icon: SettingsIcon, says: 'The settings: what can be changed.' },
]

function Views({ orientation, variant, icons, disabled }: ChoicesOf<'tabs'> & { variant?: 'default' | 'line'; icons?: boolean; disabled?: string }) {
  return (
    <Tabs defaultValue="preview" orientation={orientation} className="w-full">
      <TabsList variant={variant}>
        {VIEWS.map(view => (
          <TabsTrigger key={view.value} value={view.value} disabled={view.value === disabled}>
            {icons && <view.icon data-icon="inline-start" />}
            {view.name}
          </TabsTrigger>
        ))}
      </TabsList>
      {VIEWS.map(view => (
        <TabsContent key={view.value} value={view.value} className="text-muted-foreground">
          {view.says}
        </TabsContent>
      ))}
    </Tabs>
  )
}

export default function TabsDemo({ orientation }: ChoicesOf<'tabs'>) {
  return (
    <Specimen className="max-w-md">
      <Row label="Default">
        <Views orientation={orientation} />
      </Row>
      <Row label="Line">
        <Views orientation={orientation} variant="line" />
      </Row>
      <Row label="With icons">
        <Views orientation={orientation} icons />
      </Row>
      <Row label="One tab disabled">
        <Views orientation={orientation} disabled="settings" />
      </Row>
    </Specimen>
  )
}

/** One TabsList, its props set from the viewer's controls. */
export function Playground(props: Pick<ComponentProps<typeof TabsList>, 'variant'>) {
  return (
    <Tabs defaultValue="preview">
      <TabsList {...props}>
        <TabsTrigger value="preview">Preview</TabsTrigger>
        <TabsTrigger value="code">Code</TabsTrigger>
      </TabsList>
    </Tabs>
  )
}
