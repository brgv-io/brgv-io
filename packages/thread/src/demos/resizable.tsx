import type { ReactNode } from 'react'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@brgv/thread/ui/resizable'
import { Row, Specimen } from './specimen.tsx'

/** The frame a group fills: the group takes all of its parent's width and height. */
function Box({ className, children }: { className: string; children: ReactNode }) {
  return <div className={`${className} overflow-hidden rounded-lg border`}>{children}</div>
}

function Pane({ children }: { children: string }) {
  return <div className="flex h-full items-center justify-center p-3 text-sm text-muted-foreground">{children}</div>
}

export default function ResizableDemo({ orientation }: { orientation: 'horizontal' | 'vertical' }) {
  const across = orientation === 'vertical' ? 'horizontal' : 'vertical'
  return (
    <Specimen className="max-w-md">
      <Row label="Plain handle" className="flex-col items-stretch">
        <Box className="h-40">
          <ResizablePanelGroup orientation={orientation}>
            <ResizablePanel defaultSize="35%" minSize="20%">
              <Pane>One</Pane>
            </ResizablePanel>
            <ResizableHandle aria-label="Resize, plain handle" />
            <ResizablePanel defaultSize="65%" minSize="20%">
              <Pane>Two</Pane>
            </ResizablePanel>
          </ResizablePanelGroup>
        </Box>
      </Row>
      <Row label="Handle with a grip" className="flex-col items-stretch">
        <Box className="h-40">
          <ResizablePanelGroup orientation={orientation}>
            <ResizablePanel defaultSize="35%" minSize="20%">
              <Pane>One</Pane>
            </ResizablePanel>
            <ResizableHandle withHandle aria-label="Resize, handle with a grip" />
            <ResizablePanel defaultSize="65%" minSize="20%">
              <Pane>Two</Pane>
            </ResizablePanel>
          </ResizablePanelGroup>
        </Box>
      </Row>
      <Row label="Nested, three panels" className="flex-col items-stretch">
        <Box className="h-64">
          <ResizablePanelGroup orientation={orientation}>
            <ResizablePanel defaultSize="40%" minSize="20%">
              <Pane>One</Pane>
            </ResizablePanel>
            <ResizableHandle withHandle aria-label="Resize, panel one" />
            <ResizablePanel defaultSize="60%" minSize="30%">
              <ResizablePanelGroup orientation={across}>
                <ResizablePanel defaultSize="50%" minSize="20%">
                  <Pane>Two</Pane>
                </ResizablePanel>
                <ResizableHandle withHandle aria-label="Resize, panels two and three" />
                <ResizablePanel defaultSize="50%" minSize="20%">
                  <Pane>Three</Pane>
                </ResizablePanel>
              </ResizablePanelGroup>
            </ResizablePanel>
          </ResizablePanelGroup>
        </Box>
      </Row>
      <Row label="Disabled handle" className="flex-col items-stretch">
        <Box className="h-40">
          <ResizablePanelGroup orientation={orientation}>
            <ResizablePanel defaultSize="50%">
              <Pane>Fixed</Pane>
            </ResizablePanel>
            <ResizableHandle withHandle disabled aria-label="Resize, disabled" />
            <ResizablePanel defaultSize="50%">
              <Pane>Fixed</Pane>
            </ResizablePanel>
          </ResizablePanelGroup>
        </Box>
      </Row>
    </Specimen>
  )
}
