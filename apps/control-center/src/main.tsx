import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Cursor } from '@brgv/thread/ui/cursor'
import { ControlCenter } from './ControlCenter.tsx'
import './fonts.ts'
import './control-center.css'

createRoot(document.getElementById('center')!).render(
  <StrictMode>
    {/* brgv's cursor over Home and every lab, as tall as the window. */}
    <Cursor className="h-full">
      <ControlCenter />
    </Cursor>
  </StrictMode>,
)
