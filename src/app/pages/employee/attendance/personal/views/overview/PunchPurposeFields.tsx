import { PUNCH_PURPOSE_LABEL, PunchPurposeType } from '@constants/attendance';
import Button from '@/components/common/button/Button';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';
import TextArea from '@/components/form/text-area/TextArea';
import { FieldDescription, FieldLegend, FieldSet } from '@/ds/ui/field';
import { ToggleGroup, ToggleGroupItem } from '@/ds/ui/toggle-group';
import { SearchSelect } from '@/ds/patterns/search-select';
import { isReferenced, NOTE_MAX, recordNoun } from '@utils/punchPurpose';

import type { usePunchPurpose } from './usePunchPurpose';

const KINDS = [PunchPurposeType.PROJECT, PunchPurposeType.LEAD, PunchPurposeType.OTHER];

interface PunchPurposeFieldsProps {
    purpose: ReturnType<typeof usePunchPurpose>;
    /** The working method being punched, for the question: "On-site" or "Hybrid". */
    method: string;
}

/**
 * What is this On-site or Hybrid attendance for? Pick the kind, then the project or lead from the ones the
 * server says you work on (searched there, never the whole organization), then an optional note. Other
 * is explained in words instead of a record.
 */
export default function PunchPurposeFields({ purpose, method }: PunchPurposeFieldsProps) {
    const { value, shownProblem } = purpose;
    const type = value.type;
    const noun = isReferenced(type) ? recordNoun(type) : null;
    const isOther = type === PunchPurposeType.OTHER;
    // The day's saved record may not be on the page the search returned; it must still read as chosen.
    const options =
        value.leadId && !purpose.options.some((o) => o.value === value.leadId)
            ? [{ value: value.leadId, label: value.label ?? value.leadId }, ...purpose.options]
            : purpose.options;

    return (
        <div className="mb-5 flex flex-col gap-4">
            <FieldSet>
                <FieldLegend variant="label">{`What is this ${method} attendance for?`}</FieldLegend>
                <ToggleGroup
                    aria-label={`What this ${method} attendance is for`}
                    variant="outline"
                    spacing={0}
                    value={type ? [type] : []}
                    // Pressing the chosen kind again would clear it; a kind, once chosen, stays chosen.
                    onValueChange={(next: string[]) => {
                        const chosen = KINDS.find((kind) => kind === next[0]);
                        if (chosen) purpose.setType(chosen);
                    }}
                >
                    {KINDS.map((kind) => (
                        <ToggleGroupItem key={kind} value={kind}>
                            {PUNCH_PURPOSE_LABEL[kind]}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
                {shownProblem?.field === 'type' && (
                    <FieldDescription role="alert" className="mt-2 text-destructive">{shownProblem.message}</FieldDescription>
                )}
            </FieldSet>

            {noun && (
                <div className="flex flex-col gap-2">
                    <SearchSelect
                        id="punch-purpose-record"
                        label={`Select ${noun}`}
                        placeholder={`Search your ${noun}s`}
                        clearable
                        value={value.leadId}
                        options={options}
                        onSearch={purpose.onSearch}
                        loading={purpose.loading}
                        hasMore={purpose.hasMore}
                        emptyText={
                            purpose.query
                                ? `No ${noun} matches “${purpose.query}”.`
                                : `No ${noun}s are currently assigned to you. Choose Other to explain.`
                        }
                        hint={purpose.loading && !purpose.options.length ? `Loading your ${noun}s…` : undefined}
                        error={shownProblem?.field === 'record' ? shownProblem.message : undefined}
                        onValueChange={(id, option) => purpose.setRecord(id, option?.label ?? null)}
                    />
                    {purpose.loadFailed && (
                        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
                            <span>{`Unable to load your ${noun}s. Please try again.`}</span>
                            <Button type="button" variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} onClick={purpose.retry}>
                                Try again
                            </Button>
                        </div>
                    )}
                </div>
            )}

            {type && (
                <TextArea
                    name="purpose-note"
                    label={isOther ? 'Explain the purpose' : 'Additional remarks (optional)'}
                    placeholder={isOther ? 'For example: vendor visit at their warehouse' : 'For example: site coordination meeting'}
                    maxLength={NOTE_MAX}
                    // aria-required, not required: the browser's own check would stop the submit before the
                    // screen can say what is missing.
                    aria-required={isOther}
                    value={value.note}
                    onChange={(event) => purpose.setNote(event.target.value)}
                    error={shownProblem?.field === 'note'}
                    hint={shownProblem?.field === 'note' ? shownProblem.message : undefined}
                />
            )}
        </div>
    );
}
