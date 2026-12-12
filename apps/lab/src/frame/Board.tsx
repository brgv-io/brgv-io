/* The Brief's board, in the frame: the world's name, its description, and its reference pictures, which are added and
   taken out only here: "+ Add pictures", a picture dropped anywhere on the board, and × on each. */
import { useRef, useState, type DragEvent } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentMedia, AttachmentTitle, AttachmentTrigger } from '@brgv/thread/ui/attachment'
import { Input } from '@brgv/thread/ui/input'
import { ScrollArea } from '@brgv/thread/ui/scroll-area'
import { Spinner } from '@brgv/thread/ui/spinner'
import { ACCEPT, filesOf, usePicture } from '../pictures.ts'

/** One reference picture, with × to take it out. */
function Reference({ name, onRemove }: { name: string; onRemove: () => void }) {
  const url = usePicture(name)
  return (
    <Attachment orientation="vertical" state={url === undefined ? 'processing' : url === null ? 'error' : 'done'} className="w-full">
      <AttachmentMedia variant="image">
        {url ? <img src={url} alt="A reference picture" /> : url === undefined ? <Spinner /> : null}
      </AttachmentMedia>
      {url === null && (
        <AttachmentContent>
          <AttachmentTitle>Can't show it now</AttachmentTitle>
        </AttachmentContent>
      )}
      <AttachmentActions>
        <AttachmentAction variant="secondary" aria-label="Take this picture out of the Brief" onClick={onRemove}>
          <X />
        </AttachmentAction>
      </AttachmentActions>
    </Attachment>
  )
}

export interface BoardProps {
  readonly name: string
  readonly description: string
  readonly references: readonly string[]
  /** How many pictures are on their way up. */
  readonly adding: number
  readonly onAdd: (files: File[]) => void
  readonly onRemove: (name: string) => void
}

export function Board({ name, description, references, adding, onAdd, onRemove }: BoardProps) {
  const chooser = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const dropped = (event: DragEvent) => {
    event.preventDefault()
    setOver(false)
    onAdd(filesOf(event.dataTransfer.files))
  }
  return (
    <ScrollArea
      className="size-full bg-background data-[over=true]:bg-muted"
      data-over={over}
      onDragOver={event => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={dropped}
    >
      <div className="flex flex-col gap-6 p-6 pt-16 sm:p-10 sm:pt-16">
        <header className="flex max-w-3xl flex-col gap-2">
          <h2 className="type-title wrap-anywhere">{name || 'Unnamed world'}</h2>
          {description ? <p className="type-body whitespace-pre-line wrap-anywhere text-muted-foreground">{description}</p> : <p className="type-body text-muted-foreground">No description yet.</p>}
        </header>
        <section aria-label="References" className="flex flex-col gap-3">
          <h3 className="type-label text-muted-foreground uppercase">References</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
            {references.map(each => <Reference key={each} name={each} onRemove={() => onRemove(each)} />)}
            {Array.from({ length: adding }, (_, i) => (
              <Attachment key={`adding-${i}`} orientation="vertical" state="uploading" className="w-full">
                <AttachmentMedia><Spinner /></AttachmentMedia>
                <AttachmentContent><AttachmentTitle>Adding…</AttachmentTitle></AttachmentContent>
              </Attachment>
            ))}
            <Attachment orientation="vertical" state="idle" className="w-full">
              <AttachmentMedia><ImagePlus /></AttachmentMedia>
              <AttachmentContent>
                <AttachmentTitle>Add pictures</AttachmentTitle>
              </AttachmentContent>
              <AttachmentTrigger aria-label="Add pictures" onClick={() => chooser.current?.click()} />
            </Attachment>
          </div>
          <p className="type-caption text-muted-foreground">Drop pictures anywhere here to add them. PNG, JPEG or WebP.</p>
          <Input
            ref={chooser}
            type="file"
            accept={ACCEPT}
            multiple
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={event => {
              onAdd(filesOf(event.target.files))
              event.target.value = ''
            }}
          />
        </section>
      </div>
    </ScrollArea>
  )
}
