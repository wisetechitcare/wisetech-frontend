import { Tooltip, TooltipContent, TooltipTrigger } from '@/ds/ui/tooltip';

import { useOpenRecord } from '@/hooks/useOpenRecord';
import { PunchChip } from '@/components/common/punch-location/PunchChip';
import { PUNCH_PURPOSE_LABEL, PunchPurposeType } from '@constants/attendance';

interface PunchPurposeCellProps {
    type?: PunchPurposeType | null;
    label?: string | null;
    leadId?: string | null;
}

const TONE = {
    [PunchPurposeType.PROJECT]: 'indigo',
    [PunchPurposeType.LEAD]: 'cyan',
    [PunchPurposeType.OTHER]: 'slate',
} as const;

/** What a punch was for, in a table cell. A project or lead the viewer may open links to it. */
export function PunchPurposeCell({ type, label, leadId }: PunchPurposeCellProps) {
    const { canOpen, openRecord } = useOpenRecord();
    if (!type) return <span className="text-muted-foreground">—</span>;

    const isProject = type === PunchPurposeType.PROJECT;
    const isOpenable = type !== PunchPurposeType.OTHER && canOpen(leadId, isProject);

    return (
        <div className="flex min-w-0 items-center gap-2 text-xs">
            <PunchChip tone={TONE[type]} label={PUNCH_PURPOSE_LABEL[type]} />
            {label && (
                <Tooltip>
                    <TooltipTrigger
                        render={
                            isOpenable ? (
                                <button
                                    type="button"
                                    onClick={() => openRecord(leadId, isProject)}
                                    className="min-w-0 truncate text-left leading-4.5 font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
                                />
                            ) : (
                                <span className="min-w-0 truncate leading-4.5 font-medium" />
                            )
                        }
                    >
                        {label}
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs">{label}</TooltipContent>
                </Tooltip>
            )}
        </div>
    );
}
