import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@brgv/thread/ui/table'
import { Row, Specimen } from './specimen.tsx'

const ORDERS = [
  { fruit: 'Apple', from: 'Kent', boxes: 12, price: 36, due: '4 Dec 2026', state: 'Packed' },
  { fruit: 'Banana', from: 'Tenerife', boxes: 8, price: 20, due: '7 Dec 2026', state: 'On its way' },
  { fruit: 'Cherry', from: 'Provence', boxes: 3, price: 27, due: '11 Dec 2026', state: 'Waiting' },
  { fruit: 'Grape', from: 'Puglia', boxes: 5, price: 22.5, due: '14 Dec 2026', state: 'Packed' },
]
const TOTAL = ORDERS.reduce((sum, order) => sum + order.price, 0)

const pounds = (amount: number) => `£${amount.toFixed(2)}`

export default function TableDemo() {
  return (
    <Specimen className="max-w-md">
      <Row label="Header, footer and caption, one row selected" className="flex-col items-stretch">
        <Table>
          <TableCaption>Fruit ordered in December.</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Fruit</TableHead>
              <TableHead className="text-right">Boxes</TableHead>
              <TableHead className="text-right">Price</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ORDERS.map(order => (
              <TableRow key={order.fruit} data-state={order.fruit === 'Banana' ? 'selected' : undefined}>
                <TableCell>{order.fruit}</TableCell>
                <TableCell className="text-right tabular-nums">{order.boxes}</TableCell>
                <TableCell className="text-right tabular-nums">{pounds(order.price)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={2}>Total</TableCell>
              <TableCell className="text-right tabular-nums">{pounds(TOTAL)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </Row>
      <Row label="Rows only" className="flex-col items-stretch">
        <Table aria-label="Fruit and where it is from">
          <TableBody>
            {ORDERS.map(order => (
              <TableRow key={order.fruit}>
                <TableCell>{order.fruit}</TableCell>
                <TableCell className="text-muted-foreground">{order.from}</TableCell>
                <TableCell className="text-right tabular-nums">{order.boxes}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Row>
      <Row label="When too wide, scrolls sideways inside itself" className="flex-col items-stretch">
        <Table aria-label="Fruit orders in full">
          <TableHeader>
            <TableRow>
              <TableHead>Fruit</TableHead>
              <TableHead>From</TableHead>
              <TableHead>Due</TableHead>
              <TableHead>State</TableHead>
              <TableHead className="text-right">Boxes</TableHead>
              <TableHead className="text-right">Price</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ORDERS.map(order => (
              <TableRow key={order.fruit}>
                <TableCell>{order.fruit}</TableCell>
                <TableCell>{order.from}</TableCell>
                <TableCell>{order.due}</TableCell>
                <TableCell>{order.state}</TableCell>
                <TableCell className="text-right tabular-nums">{order.boxes}</TableCell>
                <TableCell className="text-right tabular-nums">{pounds(order.price)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Row>
    </Specimen>
  )
}
