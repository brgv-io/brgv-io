import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Dunes } from './Dunes.tsx'
import './lab.css'

createRoot(document.getElementById('lab')!).render(
  <StrictMode>
    <Dunes />
  </StrictMode>,
)
