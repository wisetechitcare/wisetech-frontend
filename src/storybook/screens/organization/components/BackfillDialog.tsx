import { useState, type FormEvent } from "react"
import { CalendarRange } from "lucide-react"
import { toast } from "@/ds/ui/sonner"

import { FormDialog } from "@/ds/patterns/form-dialog"
import { DateRangePickerField } from "@/ds/ui/date-picker-field"

import type { IsoDateRange } from "@/ds/lib/iso-date"
import type { IBiometricDevice } from "@/models/biometric"
import { formatDate } from "@/storybook/screens/organization/utils/format"

const FORM_ID = "backfill-form"

interface BackfillDialogProps {
  device: IBiometricDevice
  onOpenChange: (open: boolean) => void
}

/** Pull punches for past days the scheduled sync missed (pull-capable devices only). */
export function BackfillDialog({ device, onOpenChange }: BackfillDialogProps) {
  const [range, setRange] = useState<IsoDateRange | null>(null)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!range) return
    toast.success(`Backfill started for ${device.name}: ${formatDate(range.start)} to ${formatDate(range.end)}.`)
    onOpenChange(false)
  }

  return (
    <FormDialog
      open
      onOpenChange={onOpenChange}
      title="Backfill past dates"
      description={device.name}
      icon={<CalendarRange />}
      tone="info"
      size="sm"
      formId={FORM_ID}
      submitLabel="Start backfill"
      submitDisabled={!range}
      dirty={!!range}
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="space-y-3">
        <DateRangePickerField label="Dates" value={range} onChange={setRange} isRequired />
        <p className="text-sm text-muted-foreground">Punches already imported are skipped, so it is safe to overlap.</p>
      </form>
    </FormDialog>
  )
}
