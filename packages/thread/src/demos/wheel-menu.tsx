'use client'
import { useState } from 'react'
import { WheelMenu, type WheelNode } from '@brgv/thread/ui/wheel-menu'
import { Row, Specimen } from './specimen.tsx'

const item = (href: string, name: string): WheelNode => ({ id: name, name, href, children: [] })
const level = (name: string, children: WheelNode[]): WheelNode => ({ id: name, name, children })

const TREE: WheelNode[] = [
  {
    id: 'brand',
    name: 'Brand',
    says: 'The colours and typefaces of a small studio.',
    icon: 'palette',
    children: [
      level('colour', [level('warm', [item('#red', 'red'), item('#orange', 'orange')]), level('cool', [item('#blue', 'blue'), item('#green', 'green'), item('#violet', 'violet')])]),
      level('type', [level('display', [item('#title', 'title'), item('#heading', 'heading')]), level('text', [item('#body', 'body'), item('#caption', 'caption')])]),
    ],
  },
  { id: 'shapes', name: 'Shapes', says: 'The studio’s 3D shapes.', icon: 'shapes', children: [item('#tile', 'tile'), item('#sphere', 'sphere')] },
  { id: 'layouts', name: 'Layouts', says: 'Nothing here yet.', icon: 'layers', children: [] },
]

function pathTo(nodes: readonly WheelNode[], href: string): WheelNode[] {
  for (const node of nodes) {
    if (node.href === href) return [node]
    const rest = pathTo(node.children, href)
    if (rest.length) return [node, ...rest]
  }
  return []
}

export default function WheelMenuDemo({ hover }: { hover?: 'on' | 'off' }) {
  const [href, setHref] = useState('#blue')
  const selected = pathTo(TREE, href)
  return (
    <Specimen>
      <Row label="Point at the menu, or press an icon, then a level" className="flex-col items-stretch">
        <div className="wheel-room relative h-[34rem] w-full overflow-clip rounded-(--control-radius) border">
        <WheelMenu tree={TREE} selected={selected} onGo={setHref} anywhere={false} hover={hover !== 'off'} label="Studio" />
        <p className="absolute right-6 bottom-5 type-caption text-muted-foreground">
          On screen: <span className="text-foreground">{selected.map(node => node.name).join(' › ')}</span>
          </p>
        </div>
      </Row>
    </Specimen>
  )
}
