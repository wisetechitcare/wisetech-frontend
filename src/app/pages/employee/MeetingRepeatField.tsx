import { useEffect, useRef, useState } from "react";
import type { Dayjs } from "dayjs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ds/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";
import { RadioGroup, RadioGroupItem } from "@/ds/ui/radio-group";
import { Input } from "@/ds/ui/input";
import { Label } from "@/ds/ui/label";
import Button from "@/components/common/button/Button";
import { DatePickerField } from "@/ds/ui/date-picker-field";
import { Popover } from "@/ds/ui/popover";
import { ButtonSize } from "@/components/common/button/button-variants";
import {
  REPEAT_PRESETS,
  presetLabel,
  ruleForPreset,
  describeRule,
  maxUntil,
  validateRule,
  MAX_OCCURRENCES,
  type RecurrenceRule,
  type RepeatPreset,
  type RepeatFreq,
} from "./meetingRecurrence";

const WEEKDAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const UNIT: Record<RepeatFreq, [string, string]> = {
  DAILY: ["day", "days"],
  WEEKLY: ["week", "weeks"],
  MONTHLY: ["month", "months"],
  YEARLY: ["year", "years"],
};

/**
 * "Does not repeat ▾" — Google Calendar's repeat picker: quick presets worded for the chosen
 * date, plus Custom (every N days/weeks/months/years, weekdays, monthly mode, ends on/after).
 * There is no "never": every repeat ends, within a year and at most 100 times.
 */
export function MeetingRepeatField({
  start,
  value,
  onChange,
}: {
  start: Dayjs;
  value: RecurrenceRule | null;
  onChange: (rule: RecurrenceRule | null) => void;
}) {
  const [preset, setPreset] = useState<RepeatPreset>(value ? "CUSTOM" : "NONE");
  const [expanded, setExpanded] = useState<boolean>(false);
  const [intervalText, setIntervalText] = useState<string>(String(value?.interval ?? 1));
  const [countText, setCountText] = useState<string>(String(value?.end.type === 'COUNT' ? value.end.count : 10));
  const [fieldElement, setFieldElement] = useState<HTMLDivElement | null>(null);
  const repeatTriggerRef = useRef<HTMLButtonElement>(null);
  // Sync local text when the rule changes from outside (preset switch).
  useEffect(() => {
    if (value) setIntervalText(String(value.interval));
    if (value?.end.type === 'COUNT') setCountText(String(value.end.count));
  }, [value?.interval, value?.end.type === 'COUNT' ? value.end.count : null]);

  const problem = value ? validateRule(value, start) : null;
  const set = (patch: Partial<RecurrenceRule>) =>
    value && onChange({ ...value, ...patch } as RecurrenceRule);

  return (
    <div ref={setFieldElement} className="grid gap-2">
      <Select
        items={REPEAT_PRESETS.map((p) => ({
          value: p,
          label: presetLabel(p, start),
        }))}
        value={preset}
        onValueChange={(p) => {
          setPreset(p as RepeatPreset);
          onChange(ruleForPreset(p as RepeatPreset, start));
          setExpanded(p === "CUSTOM");
        }}
      >
        <SelectTrigger ref={repeatTriggerRef} className="w-full" aria-label="Repeat">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {REPEAT_PRESETS.map((p) => (
            <SelectItem key={p} value={p}>
              {presetLabel(p, start)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {value && preset === "CUSTOM" && (
        <Popover
          open={expanded}
          onOpenChange={setExpanded}
          anchor={fieldElement}
          align="start"
          aria-label="Custom repeat"
          finalFocus={repeatTriggerRef}
          className="w-max max-w-(--available-width) min-w-(--anchor-width) gap-3 p-3"
          content={
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Label className="text-sm">Repeat every</Label>
                <Input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  className="h-9 w-16 text-center"
                  aria-label="Repeat every"
                  value={intervalText}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, '');
                    setIntervalText(v);
                    const n = Number(v);
                    if (n >= 1) set({ interval: Math.min(99, n) });
                  }}
                  onBlur={() => {
                    const n = Math.max(1, Math.min(99, Number(intervalText) || 1));
                    set({ interval: n });
                    setIntervalText(String(n));
                  }}
                />
                <Select
                  items={(Object.keys(UNIT) as RepeatFreq[]).map((f) => ({
                    value: f,
                    label: UNIT[f][value.interval === 1 ? 0 : 1],
                  }))}
                  value={value.freq}
                  onValueChange={(v) => {
                    const f = v as RepeatFreq;
                    set({
                      freq: f,
                      byWeekday:
                        f === "WEEKLY"
                          ? value.byWeekday?.length
                            ? value.byWeekday
                            : [start.day()]
                          : undefined,
                      monthlyBy:
                        f === "MONTHLY" ? (value.monthlyBy ?? "DATE") : undefined,
                    });
                  }}
                >
                  <SelectTrigger className="h-9 w-28" aria-label="Repeat unit">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(UNIT) as RepeatFreq[]).map((f) => (
                      <SelectItem key={f} value={f}>
                        {UNIT[f][value.interval === 1 ? 0 : 1]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {value.freq === "WEEKLY" && (
                <div className="grid gap-1.5">
                  <Label className="text-sm">Repeat on</Label>
                  <ToggleGroup
                    multiple
                    value={(value.byWeekday ?? []).map(String)}
                    onValueChange={(v: string[]) =>
                      set({ byWeekday: v.map(Number) })
                    }
                    aria-label="Repeat on"
                    className="flex-wrap"
                  >
                    {WEEKDAY_LETTERS.map((l, i) => (
                      <ToggleGroupItem
                        key={i}
                        value={String(i)}
                        aria-label={WEEKDAY_NAMES[i]}
                        className="size-9 rounded-full"
                      >
                        {l}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </div>
              )}

              {value.freq === "MONTHLY" && (
                <Select
                  items={[
                    { value: "DATE", label: presetLabel("MONTHLY_DATE", start) },
                    {
                      value: "NTH_WEEKDAY",
                      label: presetLabel("MONTHLY_NTH", start),
                    },
                  ]}
                  value={value.monthlyBy ?? "DATE"}
                  onValueChange={(m) =>
                    set({ monthlyBy: m as "DATE" | "NTH_WEEKDAY" })
                  }
                >
                  <SelectTrigger className="w-full" aria-label="Monthly on">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DATE">{presetLabel("MONTHLY_DATE", start)}</SelectItem>
                    <SelectItem value="NTH_WEEKDAY">
                      {presetLabel("MONTHLY_NTH", start)}
                    </SelectItem>
                  </SelectContent>
                </Select>
              )}

              <div className="grid gap-2">
                <Label className="text-sm">Ends</Label>
                <RadioGroup
                  value={value.end.type}
                  onValueChange={(t) =>
                    set({
                      end:
                        t === "COUNT"
                          ? { type: "COUNT", count: 10 }
                          : {
                              type: "UNTIL",
                              until: start.add(3, "month").format("YYYY-MM-DD"),
                            },
                    })
                  }
                  className="grid gap-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <RadioGroupItem value="UNTIL" id="repeat-ends-on" />
                    <Label htmlFor="repeat-ends-on" className="w-12 text-sm">
                      On
                    </Label>
                    {value.end.type === "UNTIL" && (
                      <div className="min-w-40 flex-1">
                        <DatePickerField
                          aria-label="Repeat until"
                          value={value.end.until}
                          minValue={start.format("YYYY-MM-DD")}
                          maxValue={maxUntil(start)}
                          onChange={(d) =>
                            d && set({ end: { type: "UNTIL", until: d } })
                          }
                        />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <RadioGroupItem value="COUNT" id="repeat-ends-after" />
                    <Label htmlFor="repeat-ends-after" className="w-12 text-sm">
                      After
                    </Label>
                    {value.end.type === "COUNT" && (
                      <>
                        <Input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          className="h-9 w-20 text-center"
                          aria-label="Number of occurrences"
                          value={countText}
                          onChange={(e) => {
                            const v = e.target.value.replace(/\D/g, '');
                            setCountText(v);
                            const n = Number(v);
                            if (n >= 2) set({ end: { type: 'COUNT', count: Math.min(MAX_OCCURRENCES, n) } });
                          }}
                          onBlur={() => {
                            const n = Math.max(2, Math.min(MAX_OCCURRENCES, Number(countText) || 2));
                            set({ end: { type: 'COUNT', count: n } });
                            setCountText(String(n));
                          }}
                        />
                        <span className="text-sm text-muted-foreground">
                          occurrences
                        </span>
                      </>
                    )}
                  </div>
                </RadioGroup>
              </div>

              <Button size={ButtonSize.SM} className="ml-auto" onClick={() => setExpanded(false)}>
                Done
              </Button>
            </>
          }
        />
      )}

      {value && (
        <p
          className={
            problem
              ? "text-sm text-destructive"
              : preset === "CUSTOM" && !expanded
                ? "text-sm text-primary cursor-pointer hover:underline"
                : "text-sm text-muted-foreground"
          }
          onClick={preset === "CUSTOM" && !expanded ? () => setExpanded(true) : undefined}
        >
          {problem ?? describeRule(value, start)}
        </p>
      )}
    </div>
  );
}
