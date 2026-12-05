import * as React from "react"
import { titleCaseChildren } from "@/ds/lib/text"
import { cn } from "@/ds/lib/utils"

export type DescriptionRow = {
  label: React.ReactNode
  /** Empty values render as an em dash so a missing field reads as missing, not as a layout gap. */
  value: React.ReactNode
  /** Emphasise the value (a total, the key figure of the section). */
  strong?: boolean
  /** Span both columns (long text such as an address). */
  wide?: boolean
}

/**
 * Read-only label / value pairs for a record — personal details, bank details, a request's facts.
 * Replaces the live kit's `KeyValueList`, `KeyValueRow` and `DetailGrid`. A real <dl>, so assistive tech
 * reads each label with its value. Put it inside a Card with a SectionHeader for the `DetailCard` look.
 */
export function DescriptionList({
  rows,
  columns = 2,
  emptyText = "Nothing recorded yet.",
  className,
}: {
  rows: ReadonlyArray<DescriptionRow>
  /**
   * 2 columns from `sm` up; always 1 on phones. `"auto"`: as many columns as fit (each at least 208px), one on a
   * phone — for a strip of short facts (registration numbers, dates) across a wide page.
   */
  columns?: 1 | 2 | "auto"
  emptyText?: string
  className?: string
}) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{emptyText}</p>
  return (
    <dl
      data-slot="description-list"
      className={cn(
        "grid gap-x-8 gap-y-4 text-sm",
        columns === 2 && "sm:grid-cols-2",
        columns === "auto" && "grid-cols-[repeat(auto-fit,minmax(min(100%,--spacing(52)),1fr))]",
        className,
      )}
    >
      {rows.map((row, i) => {
        const empty = row.value === null || row.value === undefined || row.value === ""
        return (
          <div key={i} className={cn("min-w-0 space-y-1", row.wide && (columns === "auto" ? "col-span-full" : "sm:col-span-2"))}>
            <dt className="text-muted-foreground">{titleCaseChildren(row.label)}</dt>
            <dd
              className={cn(
                "break-words",
                row.strong ? "tabular text-base font-semibold" : "font-medium",
                empty && "font-normal text-muted-foreground",
              )}
            >
              {empty ? "—" : row.value}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}
