import { ChevronRight, FolderKanban, MessageSquareText, Target } from 'lucide-react';

import { IconBox } from '@/ds/patterns/icon-box';
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@/ds/ui/item';

import { useOpenRecord } from '@/hooks/useOpenRecord';
import { PUNCH_PURPOSE_LABEL, PunchPurposeType } from '@constants/attendance';

export interface PunchPurpose {
    type: PunchPurposeType;
    /** "WT/PROJECT/22-23/325 - RNA Mirage", as it read when the punch was made. */
    label: string | null;
    leadId: string | null;
    /** What the employee typed alongside the purpose. */
    note: string | null;
}

const ICON = {
    [PunchPurposeType.PROJECT]: <FolderKanban />,
    [PunchPurposeType.LEAD]: <Target />,
    [PunchPurposeType.OTHER]: <MessageSquareText />,
};

const TONE = {
    [PunchPurposeType.PROJECT]: 'indigo',
    [PunchPurposeType.LEAD]: 'cyan',
    [PunchPurposeType.OTHER]: 'slate',
} as const;

/** What an On-site or Hybrid punch was for. A project or lead the viewer may open is a link to it. */
export function PunchPurposeCard({ type, label, leadId, note }: PunchPurpose) {
    const { canOpen, openRecord } = useOpenRecord();
    const isProject = type === PunchPurposeType.PROJECT;
    const isOther = type === PunchPurposeType.OTHER;
    const title = isOther ? note || 'No reason given' : label || `${PUNCH_PURPOSE_LABEL[type]} not named`;
    const description = isOther ? null : note;
    const isOpenable = !isOther && canOpen(leadId, isProject);
    const kind = isOther ? 'Purpose' : PUNCH_PURPOSE_LABEL[type];

    const body = (
        <>
            <IconBox icon={ICON[type]} tone={TONE[type]} size="sm" />
            <ItemContent className="min-w-0 gap-0.5">
                <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{kind}</span>
                <ItemTitle className="line-clamp-2 font-semibold">{title}</ItemTitle>
                {description && <ItemDescription className="text-xs">{description}</ItemDescription>}
            </ItemContent>
        </>
    );

    if (!isOpenable) {
        return <Item variant="outline" size="sm">{body}</Item>;
    }

    return (
        <Item
            variant="outline"
            size="sm"
            className="cursor-pointer text-left hover:bg-muted"
            render={
                <button
                    type="button"
                    onClick={() => openRecord(leadId, isProject)}
                    aria-label={`Open ${kind.toLowerCase()} ${title}`}
                />
            }
        >
            {body}
            <ItemActions className="text-muted-foreground">
                <ChevronRight className="size-4" aria-hidden />
            </ItemActions>
        </Item>
    );
}
