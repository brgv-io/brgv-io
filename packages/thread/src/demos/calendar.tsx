import { enGB } from 'react-day-picker/locale'
import { Calendar } from '@brgv/thread/ui/calendar'
import { Row, Specimen } from './specimen.tsx'

const december = (day: number) => new Date(2026, 11, day)

// A fixed month, "today" and language, so the page is drawn the same wherever and whenever it is built.
const FIXED = { defaultMonth: new Date(2026, 11), today: december(3), locale: enGB }

export default function CalendarDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="One day chosen">
        <Calendar mode="single" selected={december(14)} {...FIXED} />
      </Row>
      <Row label="Several days chosen">
        <Calendar mode="multiple" selected={[december(8), december(9), december(17), december(26)]} {...FIXED} />
      </Row>
      <Row label="A range">
        <Calendar mode="range" selected={{ from: december(10), to: december(16) }} {...FIXED} />
      </Row>
      <Row label="With month and year menus">
        <Calendar mode="single" captionLayout="dropdown" startMonth={new Date(2025, 0)} endMonth={new Date(2028, 11)} selected={december(14)} {...FIXED} />
      </Row>
      <Row label="Past days and weekends disabled">
        <Calendar mode="single" disabled={[{ before: december(3) }, { dayOfWeek: [0, 6] }]} selected={december(14)} {...FIXED} />
      </Row>
      <Row label="With week numbers">
        <Calendar mode="single" showWeekNumber selected={december(14)} {...FIXED} />
      </Row>
    </Specimen>
  )
}
