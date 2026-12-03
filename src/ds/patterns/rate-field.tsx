"use client"

import * as React from "react"

import { Field, FieldLabel } from "@/ds/ui/field"
import { NumberField } from "@/ds/ui/number-field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ds/ui/select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip"

type RateUnit = {
  value: string
  /** Shown in the unit select, e.g. "Hourly". */
  label: string
  /** The amount field's label while this unit is selected, e.g. "Hourly rate". */
  amountLabel: string
}

type RateFieldProps = {
  unit: string
  units: RateUnit[]
  amount: number | null
  onChange: (next: { unit: string; amount: number | null }) => void
  /** ISO 4217 code for the amount's formatting. Required: the kit has no default currency (it follows the branch). */
  currency: string
  /** Label of the unit select. */
  unitLabel?: string
  /** A projection or note under the amount; the caller computes it. */
  hint?: string | null
  error?: string
  disabled?: boolean
  /** Locks only the unit select; pair with `lockedUnitReason` so the lock is explained. */
  lockedUnit?: boolean
  lockedUnitReason?: string
  id?: string
}

/** An amount of money together with the unit it is quoted per (hour, day, month, year). Domain-agnostic: the caller owns the units. */
function RateField({
  unit,
  units,
  amount,
  onChange,
  currency,
  unitLabel = "Unit",
  hint,
  error,
  disabled,
  lockedUnit,
  lockedUnitReason,
  id,
}: RateFieldProps) {
  const reactId = React.useId()
  const reasonId = `${id ?? reactId}-locked`
  const current = units.find((u) => u.value === unit)
  const explained = Boolean(lockedUnit && lockedUnitReason)

  const trigger = (
    <SelectTrigger
      className="w-full"
      aria-label={unitLabel}
    >
      <SelectValue />
    </SelectTrigger>
  )

  return (
    <div id={id} data-slot="rate-field" className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
      <Field className="gap-1.5">
        <FieldLabel>{unitLabel}</FieldLabel>
        <Select
          items={units}
          value={unit}
          disabled={disabled || lockedUnit}
          onValueChange={(next) => onChange({ unit: String(next), amount })}
        >
          {explained ? (
            <Tooltip>
              {/* A disabled control cannot take focus, so the tooltip rides on a focusable wrapper. */}
              <TooltipTrigger
                render={
                  <span
                    tabIndex={0}
                    role="group"
                    aria-label={`${unitLabel}: ${current?.label ?? unit}`}
                    aria-describedby={reasonId}
                    className="block rounded-4xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  />
                }
              >
                {trigger}
              </TooltipTrigger>
              <TooltipContent>{lockedUnitReason}</TooltipContent>
            </Tooltip>
          ) : (
            trigger
          )}
          <SelectContent>
            {units.map((u) => (
              <SelectItem key={u.value} value={u.value}>
                {u.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {explained && (
          <span id={reasonId} className="sr-only">
            {lockedUnitReason}
          </span>
        )}
      </Field>
      <NumberField
        label={current?.amountLabel ?? "Amount"}
        value={amount ?? NaN}
        onChange={(next) => onChange({ unit, amount: Number.isNaN(next) ? null : next })}
        minValue={0}
        steppers={false}
        formatOptions={{ style: "currency", currency }}
        isDisabled={disabled}
        isInvalid={Boolean(error)}
        errorMessage={error}
        description={hint ?? undefined}
        inputClassName="text-right"
      />
    </div>
  )
}

export { RateField }
export type { RateFieldProps, RateUnit }
