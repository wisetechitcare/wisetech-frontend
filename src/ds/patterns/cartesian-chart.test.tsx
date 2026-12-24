import { renderToString } from "react-dom/server"
import { expect, it } from "vitest"

import { CartesianChart, SeriesMark, type CartesianSeries } from "./cartesian-chart"

interface Month {
  month: string
  inquiries: number
  received: number | null
}

const MONTHS: Month[] = [
  { month: "Apr", inquiries: 10, received: null },
  { month: "May", inquiries: 12, received: null },
]
const inquiries: CartesianSeries<Month> = { field: "inquiries", label: "Inquiries", mark: SeriesMark.BAR }
const received: CartesianSeries<Month> = { field: "received", label: "Received", mark: SeriesMark.BAR }

const barPositions = (series: CartesianSeries<Month>[]) => {
  const html = renderToString(<CartesianChart aria-label="Leads" data={MONTHS} x="month" series={series} />)
  const bars = html.slice(html.indexOf("ts-chart__bar-y")).split("</g>")[0]
  return [...bars.matchAll(/<(?:rect|path)[^>]* (?:x|d)="([^"]+)"/g)].map((match) => match[1])
}

it("a bar series without values takes no place beside the others", () => {
  const alone = barPositions([inquiries])
  expect(alone).toHaveLength(2)
  expect(barPositions([inquiries, received])).toEqual(alone)
})
