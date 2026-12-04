import type { ComponentProps } from 'react'
import { CircleAlertIcon, InfoIcon } from 'lucide-react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@brgv/thread/ui/alert'
import { Button } from '@brgv/thread/ui/button'
import { Row, Specimen } from './specimen.tsx'

export default function AlertDemo() {
  return (
    <Specimen className="max-w-md">
      <Row label="Default" className="flex-col items-stretch">
        <Alert>
          <InfoIcon />
          <AlertTitle>Changes saved</AlertTitle>
          <AlertDescription>The project now shows its new name everywhere it is listed.</AlertDescription>
        </Alert>
      </Row>
      <Row label="Destructive" className="flex-col items-stretch">
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>Changes not saved</AlertTitle>
          <AlertDescription>The connection dropped. Check it and try again.</AlertDescription>
        </Alert>
      </Row>
      <Row label="Title only" className="flex-col items-stretch">
        <Alert>
          <AlertTitle>Three items moved to the archive.</AlertTitle>
        </Alert>
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>Three items could not be moved.</AlertTitle>
        </Alert>
      </Row>
      <Row label="Without an icon" className="flex-col items-stretch">
        <Alert>
          <AlertTitle>A new version is ready</AlertTitle>
          <AlertDescription>Reload the page to use it.</AlertDescription>
        </Alert>
      </Row>
      <Row label="With an action" className="flex-col items-stretch">
        <Alert>
          <InfoIcon />
          <AlertTitle>Item archived</AlertTitle>
          <AlertDescription>It stays in the archive for thirty days.</AlertDescription>
          <AlertAction>
            <Button variant="outline" size="sm">
              Undo
            </Button>
          </AlertAction>
        </Alert>
      </Row>
    </Specimen>
  )
}

/** One Alert, its props set from the viewer's controls. */
export function Playground(props: Pick<ComponentProps<typeof Alert>, 'variant'>) {
  return (
    <Alert className="max-w-md" {...props}>
      <InfoIcon />
      <AlertTitle>Changes saved</AlertTitle>
      <AlertDescription>Your draft is safe.</AlertDescription>
    </Alert>
  )
}
