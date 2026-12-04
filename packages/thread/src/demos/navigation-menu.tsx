import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from '@brgv/thread/ui/navigation-menu'
import { Row, Specimen } from './specimen.tsx'

type Entry = { name: string; says: string }

const GUIDES: Entry[] = [
  { name: 'Getting started', says: 'Set up a project in five minutes.' },
  { name: 'Writing pages', says: 'Headings, lists, pictures and links.' },
  { name: 'Publishing', says: 'Put a project where people can read it.' },
]
const LIBRARY: Entry[] = [
  { name: 'Templates', says: 'Pages to start from.' },
  { name: 'Pictures', says: 'Everything you have uploaded.' },
]
const HELP: Entry[] = [
  { name: 'Questions', says: 'Answers to what people ask most.' },
  { name: 'Shortcuts', says: 'Every key that saves a click.' },
]

/** One panel: a list of links, each a title and one line. */
function Panel({ entries }: { entries: Entry[] }) {
  return (
    <ul className="flex w-64 flex-col gap-1">
      {entries.map(entry => (
        <li key={entry.name}>
          <NavigationMenuLink href="#navigation-menu">
            <div className="flex flex-col gap-0.5">
              <span className="font-medium">{entry.name}</span>
              <span className="text-muted-foreground">{entry.says}</span>
            </div>
          </NavigationMenuLink>
        </li>
      ))}
    </ul>
  )
}

function PlainLink({ name, active }: { name: string; active?: boolean }) {
  return (
    <NavigationMenuItem>
      <NavigationMenuLink href="#navigation-menu" active={active} className={navigationMenuTriggerStyle()}>
        {name}
      </NavigationMenuLink>
    </NavigationMenuItem>
  )
}

export default function NavigationMenuDemo() {
  return (
    <Specimen className="max-w-md">
      <Row label="Two panels and a plain link">
        <NavigationMenu aria-label="Main">
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuTrigger>Guides</NavigationMenuTrigger>
              <NavigationMenuContent>
                <Panel entries={GUIDES} />
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuTrigger>Library</NavigationMenuTrigger>
              <NavigationMenuContent>
                <Panel entries={LIBRARY} />
              </NavigationMenuContent>
            </NavigationMenuItem>
            <PlainLink name="About" />
          </NavigationMenuList>
        </NavigationMenu>
      </Row>
      <Row label="A panel under its own item">
        <NavigationMenu aria-label="Help" viewport={false}>
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuTrigger>Help</NavigationMenuTrigger>
              {/* Below 768 px the component leaves this panel in the line of the bar; these two classes float it. */}
              <NavigationMenuContent className="absolute w-auto">
                <Panel entries={HELP} />
              </NavigationMenuContent>
            </NavigationMenuItem>
            <PlainLink name="Contact" />
          </NavigationMenuList>
        </NavigationMenu>
      </Row>
      <Row label="Plain links, one current">
        <NavigationMenu aria-label="Project">
          <NavigationMenuList>
            <PlainLink name="Overview" active />
            <PlainLink name="Activity" />
            <PlainLink name="Settings" />
          </NavigationMenuList>
        </NavigationMenu>
      </Row>
    </Specimen>
  )
}
