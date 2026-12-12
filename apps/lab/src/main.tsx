import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Lab } from './Lab.tsx'
import './fonts.ts'
import './lab.css'

createRoot(document.getElementById('lab')!).render(
  <StrictMode>
    <Lab />
  </StrictMode>,
)
