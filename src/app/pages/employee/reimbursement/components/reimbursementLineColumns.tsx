import { sumShown } from '@/ds/patterns/data-table-totals';
import dayjs from 'dayjs';
import { FileText, FileX } from 'lucide-react';
import { SortableHeader, type ColumnDef } from '@/ds/patterns/data-table';
import { Button } from '@/ds/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ds/ui/tooltip';
import OverLimitChip from './OverLimitChip';
import { fmtAmount, NO_VALUE, projectTitle } from '../utils/reimbursementFormat';
import { currencyPrefix } from '@utils/currency';
import { SensitiveValue } from '@/ds/patterns/sensitive';

/**
 * The expense-line columns of a batch (date … receipt), for the design system's DataTable.
 *
 * One definition: the employee's batch detail uses it today, and the approver's batch view should take it
 * when it moves to the kit, so a batch's lines read the same to both. The caller supplies the resolvers (it
 * owns its lookups instance) and appends its own columns (status, note, actions).
 *
 * Every column has `meta.label` (the Columns menu and Export use it) and, where the cell decorates a value,
 * `meta.exportValue` so a file holds the plain text.
 */

export interface LineColumnResolvers {
    resolveClientType: (id: string | null | undefined) => string;
    resolveClientCompany?: (id: string | null | undefined) => string;
    resolveProject?: (id: string | null | undefined) => string;
}

export interface LineColumnOptions {
    /** Adds a footer total to the amount column. */
    showTotal?: boolean;
    /** Opens a receipt. Without it the receipt column shows whether one is attached, no button. */
    onPreview?: (url: string) => void;
}

const text = (v: unknown) => (v == null || v === '' ? NO_VALUE : String(v));

export const buildReimbursementLineColumns = (
    { resolveClientType, resolveClientCompany, resolveProject }: LineColumnResolvers,
    { showTotal = false, onPreview }: LineColumnOptions = {},
): ColumnDef<any, any>[] => [
    {
        accessorKey: 'expenseDate',
        meta: { label: 'Date', exportValue: (r: any) => (r.expenseDate ? dayjs(r.expenseDate).format('DD MMM YYYY') : '') },
        header: ({ column }) => <SortableHeader column={column} title="Date" />,
        cell: ({ row }) => {
            const d = row.original.expenseDate;
            if (!d) return <span className="text-muted-foreground">{NO_VALUE}</span>;
            return (
                <div className="whitespace-nowrap">
                    <div className="font-semibold text-foreground">{dayjs(d).format('DD MMM YYYY')}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">{dayjs(d).format('dddd')}</div>
                </div>
            );
        },
        footer: () => (showTotal ? <span className="uppercase">Total</span> : null),
    },
    {
        id: 'clientType',
        accessorFn: (r: any) => resolveClientType(r.clientTypeId),
        meta: { label: 'Company type' },
        header: 'Company Type',
        cell: ({ getValue }) => text(getValue()),
    },
    {
        id: 'client',
        accessorFn: (r: any) => r.clientCompany?.companyName ?? resolveClientCompany?.(r.clientCompanyId) ?? '',
        meta: { label: 'Company' },
        header: 'Company',
        cell: ({ getValue }) => text(getValue()),
    },
    {
        // The whole chain: lead → project → resolver. Reading only `project.title` is why this column printed
        // N/A on rows that had a perfectly good project (P1-5) — creation resolves the project to a lead.
        id: 'project',
        accessorFn: (r: any) => projectTitle(r, resolveProject),
        meta: { label: 'Project' },
        header: ({ column }) => <SortableHeader column={column} title="Project" />,
        cell: ({ getValue }) => <span className="block max-w-72 whitespace-normal">{text(getValue())}</span>,
    },
    {
        id: 'type',
        accessorFn: (r: any) => r.reimbursementType?.type ?? '',
        meta: { label: 'Category' },
        header: ({ column }) => <SortableHeader column={column} title="Category" />,
        cell: ({ getValue }) => text(getValue()),
    },
    {
        accessorKey: 'amount',
        meta: { label: 'Amount', exportValue: (r: any) => fmtAmount(r.amount) },
        header: ({ column }) => <SortableHeader column={column} title="Amount" />,
        cell: ({ row }) => (
            // Colour alone is not a status — the chip carries the word too.
            <span className="inline-flex items-center gap-2">
                <SensitiveValue className="tabular font-semibold text-foreground">{currencyPrefix()}{fmtAmount(row.original.amount)}</SensitiveValue>
                {row.original.isExceedingLimit && <OverLimitChip />}
            </span>
        ),
        footer: ({ table }) => (showTotal ? <SensitiveValue className="tabular">{currencyPrefix()}{fmtAmount(sumShown(table, (r) => r.amount))}</SensitiveValue> : null),
    },
    {
        accessorKey: 'fromLocation',
        meta: { label: 'From' },
        header: 'From',
        cell: ({ row }) => text(row.original.fromLocation),
    },
    {
        accessorKey: 'toLocation',
        meta: { label: 'To' },
        header: 'To',
        cell: ({ row }) => text(row.original.toLocation),
    },
    {
        accessorKey: 'description',
        meta: { label: 'Remark' },
        header: 'Remark',
        cell: ({ row }) => <span className="block max-w-56 whitespace-normal">{text(row.original.description)}</span>,
    },
    {
        id: 'document',
        enableSorting: false,
        meta: { label: 'Receipt', export: false },
        header: 'Receipt',
        cell: ({ row }) => {
            const url = row.original.document as string | null;
            const label = url ? (onPreview ? 'Preview Receipt' : 'Receipt Attached') : 'No Receipt Attached';
            // The kit tooltip on both states. "No receipt" is a focusable icon, not a disabled button: a
            // disabled button never shows a tooltip, so the reason it can't be opened was hidden.
            return (
                <Tooltip>
                    <TooltipTrigger
                        render={url && onPreview
                            ? <Button variant="tinted" size="icon-sm" aria-label={label} onClick={() => onPreview(url)} />
                            : <span role="img" tabIndex={0} aria-label={label} className="inline-grid size-8 place-items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50" />}
                    >
                        {url ? <FileText aria-hidden className={onPreview ? undefined : 'size-4 text-primary'} /> : <FileX aria-hidden className="size-4 text-muted-foreground" />}
                    </TooltipTrigger>
                    <TooltipContent>{label}</TooltipContent>
                </Tooltip>
            );
        },
    },
];
