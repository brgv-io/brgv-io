import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Cursor } from '@brgv/thread/ui/cursor'
import { Lab } from './Lab.tsx'
import './fonts.ts'
import './lab.css'

createRoot(document.getElementById('lab')!).render(
  <StrictMode>
    {/* brgv's cursor over every screen, as tall as the window. */}
    <Cursor className="h-full">
      <Lab />
    </Cursor>
  </StrictMode>,
)
