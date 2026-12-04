import { ArrowRightIcon } from 'lucide-react'
import { Button } from '@brgv/thread/ui/button'
import { DirectionProvider, useDirection } from '@brgv/thread/ui/direction'
import { Input } from '@brgv/thread/ui/input'
import { Slider } from '@brgv/thread/ui/slider'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@brgv/thread/ui/tabs'
import { Row, Specimen } from './specimen.tsx'

const VIEWS = ['Day', 'Week', 'Month']

/** Says the direction the provider hands down, as any component inside it can read it. */
function Reads() {
  const dir = useDirection()
  return <p className="text-sm">This sheet reads {dir === 'rtl' ? 'right to left' : 'left to right'}: every row starts on that side.</p>
}

export default function DirectionDemo({ dir }: { dir: 'ltr' | 'rtl' }) {
  return (
    <DirectionProvider dir={dir}>
      <Specimen className="max-w-sm">
        {/* The provider tells the components; the attribute tells the browser. */}
        <div dir={dir} className="contents">
          <Row label="Words">
            <Reads />
          </Row>
          <Row label="Tabs">
            <Tabs defaultValue="Day" className="w-full">
              <TabsList>
                {VIEWS.map(view => (
                  <TabsTrigger key={view} value={view}>
                    {view}
                  </TabsTrigger>
                ))}
              </TabsList>
              {VIEWS.map(view => (
                <TabsContent key={view} value={view} className="text-muted-foreground">
                  The {view.toLowerCase()} view.
                </TabsContent>
              ))}
            </Tabs>
          </Row>
          <Row label="Slider">
            <Slider aria-label="Volume" defaultValue={[30]} />
          </Row>
          <Row label="Button with a trailing arrow">
            <Button variant="outline">
              Continue
              <ArrowRightIcon data-icon="inline-end" className="rtl:rotate-180" />
            </Button>
          </Row>
          <Row label="Input">
            <Input aria-label="Search" placeholder="Search" />
          </Row>
        </div>
      </Specimen>
    </DirectionProvider>
  )
}
