import { MoreHorizontal } from 'lucide-react'
import { fn, within } from 'storybook/test'

import { ButtonSize } from '@/components/common/button/button-variants'
import IconButton from '@/components/common/button/IconButton'
import { Badge } from '@/ds/ui/badge'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/ds/ui/dropdown-menu'
import { PersonCell } from './person'

import { formatDate } from '@/utils/dateFormats'
import type { ColumnDef } from './data-table'

export enum EmployeeStatus {
  ACTIVE = 'Active',
  ON_LEAVE = 'On Leave',
  PROBATION = 'Probation',
}

export interface Employee {
  id: string
  name: string
  code: string
  designation: string
  department: string
  branch: string
  status: EmployeeStatus
  joined: string
}

const FIRST = ['Meera', 'Arjun', 'Tara', 'Ishaan', 'Kavya', 'Rohan', 'Ananya', 'Vikram', 'Sara', 'Dev']
const LAST = ['Joshi', 'Rao', 'Menon', 'Verma', 'Iyer', 'Kapoor', 'Shah', 'Nair']
const DEPARTMENTS = ['Engineering', 'Projects', 'Finance', 'People', 'Sales']
const BRANCHES = ['Mumbai — Andheri', 'Pune', 'Bengaluru', 'Dubai']
const ROLES = ['MEP Engineer', 'Site Supervisor', 'Draughtsman', 'Accountant', 'HR Executive', 'Sales Manager']
const STATUSES = [EmployeeStatus.ACTIVE, EmployeeStatus.ACTIVE, EmployeeStatus.ACTIVE, EmployeeStatus.ON_LEAVE, EmployeeStatus.PROBATION]

const twoDigits = (n: number) => String(n).padStart(2, '0')

export const EMPLOYEES: Employee[] = Array.from({ length: 34 }, (_, i) => ({
  id: String(i + 1),
  name: `${FIRST[i % FIRST.length]} ${LAST[(i * 3) % LAST.length]}`,
  code: `WT-${String(i + 1).padStart(4, '0')}`,
  designation: ROLES[i % ROLES.length],
  department: DEPARTMENTS[(i * 7) % DEPARTMENTS.length],
  branch: BRANCHES[(i * 5) % BRANCHES.length],
  status: STATUSES[i % STATUSES.length],
  joined: `20${18 + (i % 8)}-${twoDigits((i % 12) + 1)}-${twoDigits((i % 27) + 1)}`,
}))

const STATUS_VARIANT = {
  [EmployeeStatus.ACTIVE]: 'success',
  [EmployeeStatus.ON_LEAVE]: 'info',
  [EmployeeStatus.PROBATION]: 'warning',
} as const

/** What a row's Actions menu picked: `(action, employee id)`. */
export const onRowAction = fn()

export const NAME_COLUMN: ColumnDef<Employee> = {
  accessorKey: 'name',
  header: 'Employee',
  enableHiding: false,
  meta: { pin: 'start' },
  cell: ({ row }) => <PersonCell name={row.original.name} code={row.original.code} subtitle={row.original.designation} />,
}

export const STATUS_COLUMN: ColumnDef<Employee> = {
  accessorKey: 'status',
  header: 'Status',
  size: 120,
  meta: { facet: { chips: false } },
  cell: ({ row }) => <Badge variant={STATUS_VARIANT[row.original.status]} dot>{row.original.status}</Badge>,
}

/** Set up as the app's screens do: enum columns filter from a dropdown, dates show the company format. */
export const COLUMNS: ColumnDef<Employee>[] = [
  NAME_COLUMN,
  { accessorKey: 'department', header: 'Department', meta: { facet: { chips: false } } },
  { accessorKey: 'branch', header: 'Branch', meta: { facet: { chips: false } } },
  STATUS_COLUMN,
  {
    accessorKey: 'joined',
    header: 'Joined',
    size: 120,
    meta: { label: 'Date of joining', wrap: false, exportValue: (r) => formatDate(r.joined) },
  },
  {
    id: 'actions',
    header: 'Actions',
    size: 100,
    enableSorting: false,
    enableHiding: false,
    meta: { pin: 'end' },
    cell: ({ row }) => (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<IconButton size={ButtonSize.SM} label={`Actions for ${row.original.name}`} icon={<MoreHorizontal aria-hidden />} />}
        />
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => onRowAction('view', row.original.id)}>View profile</DropdownMenuItem>
          <DropdownMenuItem onClick={() => onRowAction('edit', row.original.id)}>Edit</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => onRowAction('deactivate', row.original.id)}>Deactivate</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  },
]

/** `COLUMNS` with some columns' `meta` replaced, by column id. */
export const columnsWithMeta = (metaById: Record<string, ColumnDef<Employee>['meta']>): ColumnDef<Employee>[] =>
  COLUMNS.map((c) => {
    const meta = metaById[c.id ?? ('accessorKey' in c ? String(c.accessorKey) : '')]
    return meta ? { ...c, meta } : c
  })

export const employeeTableArgs = {
  caption: 'Employees',
  columns: COLUMNS,
  data: EMPLOYEES,
  getRowId: (r: Employee) => r.id,
  searchPlaceholder: 'Search employees',
}

/** The BODY's rows: the header can hold two rows (column filters), so "all rows but the first" is wrong. */
export const bodyRows = (table: HTMLElement) => within(table.querySelector('tbody')!).getAllByRole('row')
