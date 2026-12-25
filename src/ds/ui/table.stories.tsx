import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'

import { Badge } from './badge'
import { Card } from './card'
import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from './table'

const ROWS = [
  { name: 'Aarav Sharma', dept: 'Engineering', status: ['success', 'Present'], leave: 12.5 },
  { name: 'Diya Nair', dept: 'People', status: ['info', 'On Leave'], leave: 6 },
  { name: 'Rohan Mehta', dept: 'Finance', status: ['warning', 'Late'], leave: 9.5 },
] as const

/**
 * The plain table parts, for a few fixed rows inside a panel or a dialog. Any list a person searches, sorts or pages
 * through is Patterns / Data Table, which is drawn with these same parts.
 */
const meta = {
  title: 'Components/Table',
  component: Table,
} satisfies Meta<typeof Table>

export default meta
type Story = StoryObj<typeof meta>

/** Framed by a `panel` Card, as screens do. Numbers are right-aligned with tabular figures; status uses badges. */
export const Employees: Story = {
  render: () => (
    <Card variant="panel" className="gap-0 py-0">
      <Table>
        <TableCaption className="sr-only">Employees and today's attendance</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Employee</TableHead>
            <TableHead>Department</TableHead>
            <TableHead>Today</TableHead>
            <TableHead className="text-right">Leave left</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ROWS.map((r) => (
            <TableRow key={r.name}>
              <TableCell className="font-medium">{r.name}</TableCell>
              <TableCell className="text-muted-foreground">{r.dept}</TableCell>
              <TableCell>
                <Badge variant={r.status[0]} dot>
                  {r.status[1]}
                </Badge>
              </TableCell>
              <TableCell className="tabular text-right">{r.leave.toFixed(1)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={3}>Total</TableCell>
            <TableCell className="tabular text-right">{ROWS.reduce((sum, r) => sum + r.leave, 0).toFixed(1)}</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </Card>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('row')).toHaveLength(ROWS.length + 2)
    await expect(canvas.getByRole('columnheader', { name: 'Leave Left' })).toBeInTheDocument()
  },
}
