import { useState } from 'react';
import type { Dayjs } from 'dayjs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ds/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/ds/ui/toggle-group';
import { RadioGroup, RadioGroupItem } from '@/ds/ui/radio-group';
import { Input } from '@/ds/ui/input';
import { Label } from '@/ds/ui/label';
import { DatePickerField } from '@/ds/ui/date-picker-field';
import {
    REPEAT_PRESETS, presetLabel, ruleForPreset, describeRule, maxUntil, validateRule,
    MAX_OCCURRENCES, type RecurrenceRule, type RepeatPreset, type RepeatFreq,
} from './meetingRecurrence';

const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const UNIT: Record<RepeatFreq, [string, string]> = {
    DAILY: ['day', 'days'], WEEKLY: ['week', 'weeks'], MONTHLY: ['month', 'months'], YEARLY: ['year', 'years'],
};

/**
 * "Does not repeat ▾" — Google Calendar's repeat picker: quick presets worded for the chosen
 * date, plus Custom (every N days/weeks/months/years, weekdays, monthly mode, ends on/after).
 * There is no "never": every repeat ends, within a year and at most 100 times.
 */
export function MeetingRepeatField({ start, value, onChange }: {
    start: Dayjs;
    value: RecurrenceRule | null;
    onChange: (rule: RecurrenceRule | null) => void;
}) {
    const [preset, setPreset] = useState<RepeatPreset>(value ? 'CUSTOM' : 'NONE');
    const problem = value ? validateRule(value, start) : null;
    const set = (patch: Partial<RecurrenceRule>) => value && onChange({ ...value, ...patch } as RecurrenceRule);

    return (
        <div className="grid gap-2">
            <Select
                items={REPEAT_PRESETS.map((p) => ({ value: p, label: presetLabel(p, start) }))}
                value={preset}
                onValueChange={(p) => {
                    setPreset(p as RepeatPreset);
                    onChange(ruleForPreset(p as RepeatPreset, start));
                }}
            >
                <SelectTrigger className="w-full" aria-label="Repeat"><SelectValue /></SelectTrigger>
                <SelectContent>
                    {REPEAT_PRESETS.map((p) => <SelectItem key={p} value={p}>{presetLabel(p, start)}</SelectItem>)}
                </SelectContent>
            </Select>

            {value && preset === 'CUSTOM' && (
                <div className="grid gap-3 rounded-xl border border-border p-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <Label className="text-sm">Repeat every</Label>
                        <Input
                            type="number" min={1} max={99} inputMode="numeric"
                            className="h-9 w-16"
                            aria-label="Repeat every"
                            value={value.interval}
                            onChange={(e) => set({ interval: Math.max(1, Math.min(99, Number(e.target.value) || 1)) })}
                        />
                        <Select
                            items={(Object.keys(UNIT) as RepeatFreq[]).map((f) => ({ value: f, label: UNIT[f][value.interval === 1 ? 0 : 1] }))}
                            value={value.freq}
                            onValueChange={(v) => {
                                const f = v as RepeatFreq;
                                set({
                                    freq: f,
                                    byWeekday: f === 'WEEKLY' ? (value.byWeekday?.length ? value.byWeekday : [start.day()]) : undefined,
                                    monthlyBy: f === 'MONTHLY' ? (value.monthlyBy ?? 'DATE') : undefined,
                                });
                            }}
                        >
                            <SelectTrigger className="h-9 w-28" aria-label="Repeat unit"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                {(Object.keys(UNIT) as RepeatFreq[]).map((f) => (
                                    <SelectItem key={f} value={f}>{UNIT[f][value.interval === 1 ? 0 : 1]}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    {value.freq === 'WEEKLY' && (
                        <div className="grid gap-1.5">
                            <Label className="text-sm">Repeat on</Label>
                            <ToggleGroup
                                multiple
                                value={(value.byWeekday ?? []).map(String)}
                                onValueChange={(v: string[]) => set({ byWeekday: v.map(Number) })}
                                aria-label="Repeat on"
                                className="flex-wrap"
                            >
                                {WEEKDAY_LETTERS.map((l, i) => (
                                    <ToggleGroupItem key={i} value={String(i)} aria-label={WEEKDAY_NAMES[i]} className="size-9 rounded-full">
                                        {l}
                                    </ToggleGroupItem>
                                ))}
                            </ToggleGroup>
                        </div>
                    )}

                    {value.freq === 'MONTHLY' && (
                        <Select
                            items={[
                                { value: 'DATE', label: `Monthly on day ${start.date()}` },
                                { value: 'NTH_WEEKDAY', label: presetLabel('MONTHLY_NTH', start) },
                            ]}
                            value={value.monthlyBy ?? 'DATE'}
                            onValueChange={(m) => set({ monthlyBy: m as 'DATE' | 'NTH_WEEKDAY' })}
                        >
                            <SelectTrigger className="w-full" aria-label="Monthly on"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="DATE">{`Monthly on day ${start.date()}`}</SelectItem>
                                <SelectItem value="NTH_WEEKDAY">{presetLabel('MONTHLY_NTH', start)}</SelectItem>
                            </SelectContent>
                        </Select>
                    )}

                    <div className="grid gap-2">
                        <Label className="text-sm">Ends</Label>
                        <RadioGroup
                            value={value.end.type}
                            onValueChange={(t) => set({
                                end: t === 'COUNT'
                                    ? { type: 'COUNT', count: 10 }
                                    : { type: 'UNTIL', until: start.add(3, 'month').format('YYYY-MM-DD') },
                            })}
                            className="grid gap-2"
                        >
                            <div className="flex flex-wrap items-center gap-2">
                                <RadioGroupItem value="UNTIL" id="repeat-ends-on" />
                                <Label htmlFor="repeat-ends-on" className="w-12 text-sm">On</Label>
                                {value.end.type === 'UNTIL' && (
                                    <div className="min-w-40 flex-1">
                                        <DatePickerField
                                            aria-label="Repeat until"
                                            value={value.end.until}
                                            minValue={start.format('YYYY-MM-DD')}
                                            maxValue={maxUntil(start)}
                                            onChange={(d) => d && set({ end: { type: 'UNTIL', until: d } })}
                                        />
                                    </div>
                                )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <RadioGroupItem value="COUNT" id="repeat-ends-after" />
                                <Label htmlFor="repeat-ends-after" className="w-12 text-sm">After</Label>
                                {value.end.type === 'COUNT' && (
                                    <>
                                        <Input
                                            type="number" min={2} max={MAX_OCCURRENCES} inputMode="numeric"
                                            className="h-9 w-20"
                                            aria-label="Number of occurrences"
                                            value={value.end.count}
                                            onChange={(e) => set({ end: { type: 'COUNT', count: Math.min(MAX_OCCURRENCES, Number(e.target.value) || 2) } })}
                                        />
                                        <span className="text-sm text-muted-foreground">occurrences</span>
                                    </>
                                )}
                            </div>
                        </RadioGroup>
                    </div>
                </div>
            )}

            {value && (
                <p className={problem ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>
                    {problem ?? describeRule(value, start)}
                </p>
            )}
        </div>
    );
}
