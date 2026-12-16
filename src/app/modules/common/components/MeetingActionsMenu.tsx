import { useState } from 'react';
import {
    Bell, BookOpen, Check, ClipboardCheck, FileText, ListChecks, MoreHorizontal, Pencil, RotateCcw, Timer, Trash2, X,
    XCircle, type LucideIcon,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import IconButton from '@/components/common/button/IconButton';
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/ds/ui/dropdown-menu';
import { SlideChoice, SlideChoiceSide } from '@/ds/ui/slide-choice';

import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';
import { cn } from '@/ds/lib/utils';
import { toast } from '@/ds/ui/sonner';
import {
    MeetingRecordKind, ViewerAttendance, isSiteVisit, meetingActionBlocks, viewerAttendanceOf,
    type MeetingActionHandlers, type MeetingActionKey, type MeetingActionTarget,
} from './meeting-actions';

const SLIDE_SIDE_OF: Record<ViewerAttendance, SlideChoiceSide | null> = {
    [ViewerAttendance.ABSENT]: SlideChoiceSide.NEGATIVE,
    [ViewerAttendance.LOGGED]: SlideChoiceSide.POSITIVE,
    [ViewerAttendance.UNANSWERED]: null,
};

interface MeetingActionsMenuProps<T extends MeetingActionTarget> extends MeetingActionHandlers<T> {
    meeting: T;
    viewerEmployeeId?: string;
}

interface MenuEntry {
    key: MeetingActionKey;
    label: string;
    icon: LucideIcon;
    run: () => void;
    destructive?: boolean;
}

/** Every meeting action behind one ⋯ button. Blocked ones stay listed and say why on click. */
export function MeetingActionsMenu<T extends MeetingActionTarget>({
    meeting: m, viewerEmployeeId, ...handlers
}: MeetingActionsMenuProps<T>) {
    const navigate = useNavigate();
    const [open, setOpen] = useState<boolean>(false);
    const { onRemind, onLogTime, onEdit, onCancel, onDelete, onRecords, onAttendance } = handlers;
    const blocks = meetingActionBlocks(m, viewerEmployeeId, handlers);
    const cancelled = m.lifecycle === 'CANCELLED';
    const siteVisit = isSiteVisit(m);
    // Only people on the meeting answer for themselves, and only where the page handles it.
    const attendance = onAttendance ? viewerAttendanceOf(m, viewerEmployeeId) : null;
    // With the slider, "Present" logs time, so the item is always "Edit Time" — greyed until there is some.
    const logTimeLabel = attendance || m.loggedMinutes ? 'Edit Time' : 'Log Time';

    const groups: { label: string; items: MenuEntry[] }[] = [
        {
            label: 'Records',
            items: [
                { key: 'detail', label: 'Detail', icon: BookOpen, run: () => navigate(`/employees/meetings/agenda?meeting=${m.id}`) },
                { key: 'agenda', label: 'Agenda', icon: ListChecks, run: () => onRecords?.(m, MeetingRecordKind.AGENDA) },
                {
                    key: 'mom',
                    label: siteVisit ? 'Site Report' : 'MOM',
                    icon: siteVisit ? ClipboardCheck : FileText,
                    run: () => onRecords?.(m, siteVisit ? MeetingRecordKind.REPORT : MeetingRecordKind.MOM),
                },
                { key: 'logTime', label: logTimeLabel, icon: Timer, run: () => onLogTime?.(m) },
            ],
        },
        {
            label: 'Meeting',
            items: [
                { key: 'remind', label: 'Remind Me', icon: Bell, run: () => onRemind?.(m) },
                { key: 'edit', label: 'Edit', icon: Pencil, run: () => onEdit?.(m) },
                {
                    key: 'cancel',
                    label: cancelled ? 'Restore' : 'Cancel',
                    icon: cancelled ? RotateCcw : XCircle,
                    run: () => onCancel?.({ id: m.id, cancelled: !cancelled, seriesId: m.seriesId ?? null }),
                },
                { key: 'delete', label: 'Delete', icon: Trash2, destructive: true, run: () => onDelete?.(m.id, m.seriesId ?? null) },
            ],
        },
    ];

    return (
        // Portal clicks still bubble through React — keep them off the card/row underneath.
        <span className="inline-flex shrink-0" onClick={(e) => e.stopPropagation()}>
            <DropdownMenu open={open} onOpenChange={setOpen}>
                <DropdownMenuTrigger
                    render={
                        <IconButton
                            icon={<MoreHorizontal />}
                            label={`Actions for ${m.title}`}
                            variant={ButtonVariant.TINTED}
                            size={ButtonSize.SM}
                        />
                    }
                />
                <DropdownMenuContent align="end" className="flex w-auto flex-col gap-1">
                    <div className="flex gap-1">
                        {groups.map((group) => (
                            <DropdownMenuGroup key={group.label} className="flex min-w-36 flex-col">
                                <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
                                {group.items.map(({ key, label, icon: Icon, run, destructive }) => {
                                    const reason = blocks[key];
                                    return (
                                        <DropdownMenuItem
                                            key={key}
                                            variant={destructive ? 'destructive' : 'default'}
                                            aria-disabled={reason ? true : undefined}
                                            closeOnClick={!reason}
                                            className={cn(reason && 'opacity-60')}
                                            onClick={() => (reason ? toast.warning(reason) : run())}
                                        >
                                            <Icon aria-hidden /> {label}
                                        </DropdownMenuItem>
                                    );
                                })}
                            </DropdownMenuGroup>
                        ))}
                    </div>
                    {attendance && (
                        <>
                            <DropdownMenuSeparator />
                            <DropdownMenuGroup className="flex flex-col gap-1.5 px-1.5 pb-1.5">
                                <DropdownMenuLabel className="px-1.5 pb-0">Did you attend?</DropdownMenuLabel>
                                <SlideChoice
                                    aria-label="Did you attend?"
                                    value={SLIDE_SIDE_OF[attendance]}
                                    negative={{ label: 'Absent', icon: <X aria-hidden /> }}
                                    positive={{ label: 'Present', icon: <Check aria-hidden /> }}
                                    disabled={!!blocks.attendance}
                                    onValueChange={(side) => {
                                        setOpen(false);
                                        onAttendance?.(m, side === SlideChoiceSide.POSITIVE);
                                    }}
                                />
                                {blocks.attendance && (
                                    <p className="m-0 max-w-72 px-1.5 text-xs text-muted-foreground">{blocks.attendance}</p>
                                )}
                            </DropdownMenuGroup>
                        </>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
        </span>
    );
}
