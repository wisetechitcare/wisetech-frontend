"use client"

import * as React from "react"
import { Time } from "@internationalized/date"
import { ClockIcon, KeyboardIcon } from "lucide-react"
import { Toggle } from "@base-ui/react/toggle"
import { ToggleGroup } from "@base-ui/react/toggle-group"
import {
  Button as AriaButton,
  TimeField as AriaTimeField,
  composeRenderProps,
  type TimeFieldProps,
} from "react-aria-components"

import { AriaInputGroup, FieldChrome, type FieldChromeProps } from "@/ds/ui/aria-field"
import { Badge } from "@/ds/ui/badge"
import { Button, buttonVariants } from "@/ds/ui/button"
import { DateInput } from "@/ds/ui/date-field"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/ds/ui/dialog"
import { fieldVariants } from "@/ds/ui/field"
import { Input } from "@/ds/ui/input"
import { Label } from "@/ds/ui/label"
import { ClockView, TimeClock } from "@/ds/ui/time-clock"
import { toggleVariants } from "@/ds/ui/toggle"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip"

import { cn } from "@/lib/utils"
import { useHourCycle } from "@/ds/hooks/use-hour-cycle"
import {
  DayPeriod,
  dayPeriodOf,
  HourCycle,
  LAST_HOUR,
  LAST_MINUTE,
  NOON,
  parseIsoTime,
  to12Hour,
  to24Hour,
  toIsoTime,
  twoDigits,
  type IsoTime,
} from "@/ds/lib/iso-time"

type TimeValueProps =
  | "value"
  | "defaultValue"
  | "onChange"
  | "hourCycle"
  | "granularity"
  | "placeholderValue"
  | "minValue"
  | "maxValue"

export interface TimePickerFieldProps extends Omit<TimeFieldProps<Time>, TimeValueProps>, FieldChromeProps {
  /** `HH:mm` (24-hour); `HH:mm:ss` is read too. Empty, null or undefined shows an empty field. */
  value: IsoTime | null | undefined
  /** `HH:mm`, or `''` once cleared. Fires on OK in the dialog and on every complete typed time. */
  onChange: (value: IsoTime) => void
  /** Minutes the dial stops on: 15 gives :00 :15 :30 :45. Typing still takes any minute. Default 1. */
  minuteStep?: number
  /** Defaults to the user's setting, given to KitProvider. */
  hourCycle?: HourCycle
}

interface TypedTime {
  hour: string
  minute: string
}

const MAX_UNIT_DIGITS = 2
const EMPTY_DRAFT = new Time(NOON, 0)

const digitsOnly = (raw: string) => raw.replace(/\D/g, "").slice(0, MAX_UNIT_DIGITS)

interface TimeUnitBoxProps {
  label: string
  text: string
  typedText: string
  isActive: boolean
  isKeyboard: boolean
  autoFocus: boolean
  onType: (raw: string) => void
  onActivate: () => void
  onLeave: () => void
}

function TimeUnitBox({
  label,
  text,
  typedText,
  isActive,
  isKeyboard,
  autoFocus,
  onType,
  onActivate,
  onLeave,
}: TimeUnitBoxProps) {
  const inputId = React.useId()
  const boxClassName = cn(
    "h-20 w-24 rounded-3xl border-0 text-4xl font-medium tabular-nums md:text-4xl",
    isActive ? "bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary" : "bg-muted text-foreground",
  )

  if (!isKeyboard) {
    return (
      <Button
        variant="ghost"
        aria-label={`${label}: ${text}`}
        aria-pressed={isActive}
        onClick={onActivate}
        className={boxClassName}
      >
        {text}
      </Button>
    )
  }

  return (
    <div className="grid gap-1">
      <Input
        id={inputId}
        inputMode="numeric"
        value={typedText}
        autoFocus={autoFocus}
        onChange={(event) => onType(event.target.value)}
        onFocus={(event) => {
          onActivate()
          event.target.select()
        }}
        onBlur={onLeave}
        className={cn(boxClassName, "text-center")}
      />
      <Label htmlFor={inputId} className="text-xs font-normal text-muted-foreground">
        {label}
      </Label>
    </div>
  )
}

interface TimePickerSheetProps {
  initialTime: Time
  hourCycle: HourCycle
  minuteStep: number
  onAccept: (time: Time) => void
  onCancel: () => void
}

function TimePickerSheet({ initialTime, hourCycle, minuteStep, onAccept, onCancel }: TimePickerSheetProps) {
  const [draft, setDraft] = React.useState<Time>(initialTime)
  const [view, setView] = React.useState<ClockView>(ClockView.HOURS)
  const [isKeyboard, setIsKeyboard] = React.useState<boolean>(false)
  const [typed, setTyped] = React.useState<TypedTime>({ hour: "", minute: "" })

  const is12Hour = hourCycle === HourCycle.TWELVE
  const period = dayPeriodOf(draft.hour)
  const hh = twoDigits(is12Hour ? to12Hour(draft.hour) : draft.hour)
  const mm = twoDigits(draft.minute)
  const modeLabel = isKeyboard ? "Switch to dial" : "Switch to text input"

  const toggleKeyboard = () => {
    setTyped({ hour: hh, minute: mm })
    setView(ClockView.HOURS)
    setIsKeyboard((current) => !current)
  }

  const typeHour = (raw: string) => {
    const digits = digitsOnly(raw)
    setTyped((current) => ({ ...current, hour: digits }))
    const hour = Number(digits)
    const isInRange = is12Hour ? hour >= 1 && hour <= NOON : hour <= LAST_HOUR
    if (digits === "" || !isInRange) return
    setDraft(draft.set({ hour: is12Hour ? to24Hour(hour, period) : hour }))
  }

  const typeMinute = (raw: string) => {
    const digits = digitsOnly(raw)
    setTyped((current) => ({ ...current, minute: digits }))
    const minute = Number(digits)
    if (digits === "" || minute > LAST_MINUTE) return
    setDraft(draft.set({ minute }))
  }

  /** Leaving a box with junk in it shows the draft again rather than a stray "7". */
  const resetTyped = () => setTyped({ hour: hh, minute: mm })

  const choosePeriod = (values: string[]) => {
    const next = Object.values(DayPeriod).find((option) => option === values[0])
    if (next) setDraft(draft.set({ hour: to24Hour(draft.hour, next) }))
  }

  return (
    <>
      <DialogHeader className="flex-row items-center justify-between text-left">
        <DialogTitle>{isKeyboard ? "Enter time" : "Select time"}</DialogTitle>
        <Tooltip>
          <TooltipTrigger render={<Badge variant="secondary" className="cursor-help" />}>
            {is12Hour ? "12h" : "24h"}
          </TooltipTrigger>
          <TooltipContent>Your time format is an app-wide setting. Change it in Settings › Date &amp; Time.</TooltipContent>
        </Tooltip>
      </DialogHeader>

      <div className="flex items-start">
        <TimeUnitBox
          label="Hour"
          text={hh}
          typedText={typed.hour}
          isActive={view === ClockView.HOURS}
          isKeyboard={isKeyboard}
          autoFocus
          onType={typeHour}
          onActivate={() => setView(ClockView.HOURS)}
          onLeave={resetTyped}
        />
        <span aria-hidden="true" className="grid h-20 w-6 shrink-0 place-items-center text-4xl font-medium">
          :
        </span>
        <TimeUnitBox
          label="Minute"
          text={mm}
          typedText={typed.minute}
          isActive={view === ClockView.MINUTES}
          isKeyboard={isKeyboard}
          autoFocus={false}
          onType={typeMinute}
          onActivate={() => setView(ClockView.MINUTES)}
          onLeave={resetTyped}
        />
        {is12Hour && (
          // Base UI's group, not the kit's: the kit's sliding highlight painted both fills mid-switch.
          <ToggleGroup
            aria-label="AM or PM"
            orientation="vertical"
            value={[period]}
            onValueChange={choosePeriod}
            className="ms-3 flex h-20 w-16 shrink-0 flex-col overflow-hidden rounded-3xl bg-muted"
          >
            {Object.values(DayPeriod).map((option) => (
              <Toggle
                key={option}
                value={option}
                className={cn(
                  toggleVariants({ size: "sm" }),
                  "h-auto flex-1 rounded-none hover:bg-background focus-visible:ring-inset",
                )}
              >
                {option}
              </Toggle>
            ))}
          </ToggleGroup>
        )}
      </div>

      {!isKeyboard && (
        <div className="grid place-items-center">
          <TimeClock
            value={draft}
            view={view}
            hourCycle={hourCycle}
            minuteStep={minuteStep}
            onChange={setDraft}
            onHourChosen={() => setView(ClockView.MINUTES)}
          />
        </div>
      )}

      <DialogFooter className="items-center justify-between *:flex-none">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                aria-label={modeLabel}
                onClick={toggleKeyboard}
                className="text-muted-foreground"
              />
            }
          >
            {isKeyboard ? <ClockIcon /> : <KeyboardIcon />}
          </TooltipTrigger>
          <TooltipContent>{modeLabel}</TooltipContent>
        </Tooltip>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={() => onAccept(draft)}>OK</Button>
        </div>
      </DialogFooter>
    </>
  )
}

/**
 * A time as `HH:mm` in and out — the time counterpart of DatePickerField. Type into the field, or open the
 * clock button: a dial (hours, then minutes), AM / PM, a keyboard mode and Cancel / OK. The dialog edits a
 * draft; only OK reports it.
 */
function TimePickerField({
  value,
  onChange,
  minuteStep = 1,
  hourCycle: hourCycleProp,
  label,
  description,
  errorMessage,
  className,
  ...props
}: TimePickerFieldProps) {
  const kitHourCycle = useHourCycle()
  const hourCycle = hourCycleProp ?? kitHourCycle
  const time = React.useMemo(() => parseIsoTime(value), [value])
  const [isOpen, setIsOpen] = React.useState<boolean>(false)
  const canPick = !props.isDisabled && !props.isReadOnly

  return (
    <>
      <AriaTimeField
        data-slot="time-picker-field"
        className={composeRenderProps(className, (className) => cn(fieldVariants(), className))}
        {...props}
        hourCycle={hourCycle}
        value={time}
        onChange={(next) => onChange(next ? toIsoTime(next) : "")}
      >
        <FieldChrome label={label} description={description} errorMessage={errorMessage}>
          <AriaInputGroup>
            <DateInput className="flex-1" />
            <AriaButton
              aria-label="Choose time"
              isDisabled={!canPick}
              onPress={() => setIsOpen(true)}
              data-slot="time-picker-trigger"
              className={buttonVariants({
                variant: "ghost",
                size: "icon-sm",
                className: "me-0.5 text-muted-foreground",
              })}
            >
              <ClockIcon />
            </AriaButton>
          </AriaInputGroup>
        </FieldChrome>
      </AriaTimeField>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent showCloseButton={false} className="w-fit gap-4 sm:max-w-fit">
          <TimePickerSheet
            initialTime={time ?? EMPTY_DRAFT}
            hourCycle={hourCycle}
            minuteStep={minuteStep}
            onCancel={() => setIsOpen(false)}
            onAccept={(next) => {
              onChange(toIsoTime(next))
              setIsOpen(false)
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}

export { TimePickerField }
