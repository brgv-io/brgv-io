import type { ReactNode } from 'react'
import { FolderIcon, Trash2Icon } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@brgv/thread/ui/alert-dialog'
import { Button } from '@brgv/thread/ui/button'
import { Row, Specimen } from './specimen.tsx'

type AskProps = {
  opener: string
  title: string
  says: string
  action?: string
  size?: 'default' | 'sm'
  destructive?: boolean
  icon?: ReactNode
}

function Ask({ opener, title, says, action = 'Continue', size, destructive, icon }: AskProps) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline">{opener}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent size={size}>
        <AlertDialogHeader>
          {icon && <AlertDialogMedia>{icon}</AlertDialogMedia>}
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{says}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant={destructive ? 'destructive' : 'default'}>{action}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export default function AlertDialogDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="Confirm">
        <Ask opener="Discard changes" title="Discard your changes?" says="Everything changed since the last save will be lost." />
      </Row>
      <Row label="Destructive">
        <Ask
          opener="Delete project"
          title="Delete this project?"
          says="The project and its files are removed for good. This cannot be undone."
          action="Delete"
          destructive
        />
      </Row>
      <Row label="Small">
        <Ask opener="Allow access" title="Allow access to the camera?" says="It is used only to scan codes." action="Allow" size="sm" />
      </Row>
      <Row label="With an icon">
        <Ask
          opener="Move folder"
          title="Move this folder?"
          says="Links to the files inside it will keep working."
          action="Move"
          icon={<FolderIcon />}
        />
      </Row>
      <Row label="Small, with an icon">
        <Ask
          opener="Empty bin"
          title="Empty the bin?"
          says="The 12 items in it are removed for good."
          action="Empty"
          size="sm"
          destructive
          icon={<Trash2Icon />}
        />
      </Row>
    </Specimen>
  )
}
