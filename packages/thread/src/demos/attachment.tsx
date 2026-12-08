import type { ComponentProps } from 'react'
import { FileTextIcon, FileWarningIcon, XIcon } from 'lucide-react'
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from '@brgv/thread/ui/attachment'
import { Spinner } from '@brgv/thread/ui/spinner'
import { ICONS } from '@brgv/logo/files'
import { Row, Specimen } from './specimen.tsx'

const SIZES = ['default', 'sm', 'xs'] as const
const STATES = [
  { state: 'idle', name: 'plan.pdf', note: 'Ready to upload' },
  { state: 'uploading', name: 'photos.zip', note: 'Uploading · 64%' },
  { state: 'processing', name: 'minutes.pdf', note: 'Reading the file' },
  { state: 'error', name: 'budget.csv', note: 'Upload failed' },
  { state: 'done', name: 'notes.pdf', note: 'PDF · 240 KB' },
] as const

type FileProps = ComponentProps<typeof Attachment> & { name: string; note?: string; picture?: boolean; opens?: 'link' | 'button' }

/** A file: its picture or icon, name, note and a remove button. `opens` makes the whole of it a link or a button. */
function FileCard({ name, note, picture, opens, ...props }: FileProps) {
  return (
    <Attachment {...props}>
      <AttachmentMedia variant={picture ? 'image' : 'icon'}>
        {picture && <img src={ICONS['icon-small.svg'].url} alt="" />}
        {!picture && (props.state === 'uploading' ? <Spinner /> : props.state === 'error' ? <FileWarningIcon /> : <FileTextIcon />)}
      </AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle>{name}</AttachmentTitle>
        {note && <AttachmentDescription>{note}</AttachmentDescription>}
      </AttachmentContent>
      <AttachmentActions>
        <AttachmentAction aria-label={`Remove ${name}`}>
          <XIcon />
        </AttachmentAction>
      </AttachmentActions>
      {opens === 'button' && <AttachmentTrigger aria-label={`Preview ${name}`} />}
      {opens === 'link' && (
        <AttachmentTrigger asChild>
          <a href="#attachment" aria-label={`Open ${name}`} />
        </AttachmentTrigger>
      )}
    </Attachment>
  )
}

export default function AttachmentDemo() {
  return (
    <Specimen className="max-w-md">
      <Row label="Sizes: default, sm, xs" className="flex-col items-start">
        {SIZES.map(size => (
          <FileCard key={size} size={size} name={`${size}.pdf`} note="PDF · 240 KB" />
        ))}
      </Row>
      <Row label="Vertical, with an icon and with a picture" className="items-start">
        <FileCard orientation="vertical" name="letter.pdf" note="PDF · 240 KB" />
        <FileCard orientation="vertical" picture name="icon.svg" note="SVG · 2 KB" />
      </Row>
      <Row label="States: idle, uploading, processing, error, done" className="flex-col items-stretch">
        {STATES.map(file => (
          <FileCard key={file.state} {...file} className="w-full" />
        ))}
      </Row>
      <Row label="With a picture, in each size" className="flex-col items-start">
        {SIZES.map(size => (
          <FileCard key={size} size={size} picture name={`icon-${size}.svg`} note="SVG · 2 KB" />
        ))}
      </Row>
      <Row label="Title only">
        <Attachment>
          <AttachmentContent>
            <AttachmentTitle>summary.txt</AttachmentTitle>
          </AttachmentContent>
        </Attachment>
      </Row>
      <Row label="The whole of it as a link, and as a button" className="flex-col items-start">
        <FileCard opens="link" picture name="linked.svg" note="Opens as a link" />
        <FileCard opens="button" name="pressed.pdf" note="Opens as a button" />
      </Row>
      <Row label="A group, scrolling sideways">
        <AttachmentGroup className="w-full">
          {STATES.map((file, i) => (
            <FileCard key={file.name} orientation="vertical" picture={i % 2 === 1} name={file.name} note="240 KB" />
          ))}
        </AttachmentGroup>
      </Row>
    </Specimen>
  )
}
