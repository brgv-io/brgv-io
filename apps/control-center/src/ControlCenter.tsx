/* The control center's window: Home, or the lab the address is in (`labs.ts`). */
import { Home } from './Home.tsx'
import { useLab } from './labs.ts'

export function ControlCenter() {
  const lab = useLab()
  return lab ? <lab.Screens /> : <Home />
}
