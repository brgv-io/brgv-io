import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, Pie, PieChart, XAxis } from 'recharts'
import { type ChartConfig, ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from '@brgv/thread/ui/chart'
import { Row, Specimen } from './specimen.tsx'

const HARVEST = [
  { month: 'Jul', apples: 186, pears: 80 },
  { month: 'Aug', apples: 305, pears: 200 },
  { month: 'Sep', apples: 237, pears: 120 },
  { month: 'Oct', apples: 73, pears: 190 },
  { month: 'Nov', apples: 209, pears: 130 },
  { month: 'Dec', apples: 214, pears: 140 },
]

// Each key becomes the colour `var(--color-<key>)` inside its chart.
const SERIES = {
  apples: { label: 'Apples', color: 'var(--chart-1)' },
  pears: { label: 'Pears', color: 'var(--chart-2)' },
} satisfies ChartConfig

const BASKET = [
  { fruit: 'apples', boxes: 275, fill: 'var(--color-apples)' },
  { fruit: 'pears', boxes: 200, fill: 'var(--color-pears)' },
  { fruit: 'plums', boxes: 187, fill: 'var(--color-plums)' },
  { fruit: 'figs', boxes: 173, fill: 'var(--color-figs)' },
  { fruit: 'kiwis', boxes: 90, fill: 'var(--color-kiwis)' },
]

const FRUITS = {
  ...SERIES,
  plums: { label: 'Plums', color: 'var(--chart-3)' },
  figs: { label: 'Figs', color: 'var(--chart-4)' },
  kiwis: { label: 'Kiwis', color: 'var(--chart-5)' },
} satisfies ChartConfig

const grid = <CartesianGrid vertical={false} />
const months = <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
const legend = <ChartLegend content={<ChartLegendContent />} />

export default function ChartDemo() {
  return (
    <Specimen>
      <Row label="Bars" className="flex-col items-stretch">
        <ChartContainer config={SERIES} className="h-48 w-full">
          <BarChart data={HARVEST}>
            {grid}
            {months}
            <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="dashed" />} />
            {legend}
            <Bar dataKey="apples" fill="var(--color-apples)" radius={4} />
            <Bar dataKey="pears" fill="var(--color-pears)" radius={4} />
          </BarChart>
        </ChartContainer>
      </Row>
      <Row label="Stacked bars" className="flex-col items-stretch">
        <ChartContainer config={SERIES} className="h-48 w-full">
          <BarChart data={HARVEST}>
            {grid}
            {months}
            <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
            {legend}
            <Bar dataKey="apples" stackId="fruit" fill="var(--color-apples)" radius={[0, 0, 4, 4]} />
            <Bar dataKey="pears" stackId="fruit" fill="var(--color-pears)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartContainer>
      </Row>
      <Row label="Lines" className="flex-col items-stretch">
        <ChartContainer config={SERIES} className="h-48 w-full">
          <LineChart data={HARVEST} margin={{ top: 8, left: 12, right: 12 }}>
            {grid}
            {months}
            <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
            {legend}
            <Line dataKey="apples" type="monotone" stroke="var(--color-apples)" strokeWidth={2} dot={false} />
            <Line dataKey="pears" type="monotone" stroke="var(--color-pears)" strokeWidth={2} dot={false} />
          </LineChart>
        </ChartContainer>
      </Row>
      <Row label="Area" className="flex-col items-stretch">
        <ChartContainer config={SERIES} className="h-48 w-full">
          <AreaChart data={HARVEST} margin={{ top: 8, left: 12, right: 12 }}>
            {grid}
            {months}
            <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="dot" />} />
            {legend}
            <Area dataKey="apples" type="monotone" stackId="fruit" fill="var(--color-apples)" fillOpacity={0.4} stroke="var(--color-apples)" />
            <Area dataKey="pears" type="monotone" stackId="fruit" fill="var(--color-pears)" fillOpacity={0.4} stroke="var(--color-pears)" />
          </AreaChart>
        </ChartContainer>
      </Row>
      <Row label="Donut, all five colours" className="flex-col items-stretch">
        <ChartContainer config={FRUITS} className="h-56 w-full">
          <PieChart>
            <ChartTooltip cursor={false} content={<ChartTooltipContent nameKey="fruit" hideLabel />} />
            <ChartLegend content={<ChartLegendContent nameKey="fruit" className="flex-wrap gap-x-4 gap-y-1" />} />
            <Pie data={BASKET} dataKey="boxes" nameKey="fruit" innerRadius={44} />
          </PieChart>
        </ChartContainer>
      </Row>
    </Specimen>
  )
}
