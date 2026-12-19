import { useState } from 'react';
import {
    Bell, BookOpen, Check, ClipboardCheck, FileText, ListChecks, MoreHorizontal, Pencil, RotateCcw, Timer, Trash2, X,
    XCircle, type LucideIcon,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import Button from '@/components/common/button/Button';
import IconButton from '@/components/common/button/IconButton';
import { ButtonGroup } from '@/ds/ui/button-group';
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/ds/ui/dropdown-menu';
import { Separator } from '@/ds/ui/separator';
import { SlideChoice, SlideChoiceSide } from '@/ds/ui/slide-choice';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ds/ui/tooltip';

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

interface MeetingActionsProps<T extends MeetingActionTarget> extends MeetingActionHandlers<T> {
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

/** What the ⋯ menu and the button bar both offer, so the two can't disagree. */
function useMeetingActions<T extends MeetingActionTarget>({
    meeting: m, viewerEmployeeId, ...handlers
}: MeetingActionsProps<T>) {
    const navigate = useNavigate();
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

    return { groups, blocks, attendance };
}

interface AttendanceProps {
    attendance: ViewerAttendance;
    blocked: string | null;
    onAnswer: (attended: boolean) => void;
}

/** For touch: a slide can't be answered by a stray tap. */
function AttendanceSlide({ attendance, blocked, onAnswer }: AttendanceProps) {
    return (
        <SlideChoice
            aria-label="Did you attend?"
            value={SLIDE_SIDE_OF[attendance]}
            negative={{ label: 'Absent', icon: <X aria-hidden /> }}
            positive={{ label: 'Present', icon: <Check aria-hidden /> }}
            disabled={!!blocked}
            onValueChange={(side) => onAnswer(side === SlideChoiceSide.POSITIVE)}
        />
    );
}

const ATTENDANCE_ANSWERS = [
    {
        state: ViewerAttendance.ABSENT, attended: false, label: 'Absent', icon: X,
        hover: 'hover:bg-destructive-soft hover:text-destructive-foreground',
        chosen: 'border-(--cta-danger) bg-(--cta-danger) text-white hover:border-(--cta-danger) hover:bg-(--cta-danger) hover:text-white',
    },
    {
        state: ViewerAttendance.LOGGED, attended: true, label: 'Present', icon: Check,
        hover: 'hover:bg-success-soft hover:text-success-foreground',
        chosen: 'border-(--cta-success) bg-(--cta-success) text-white hover:border-(--cta-success) hover:bg-(--cta-success) hover:text-white',
    },
];

/** For a pointer: one click per answer, the standing one filled in. */
function AttendanceButtons({ attendance, blocked, onAnswer, size = ButtonSize.SM }: AttendanceProps & { size?: ButtonSize }) {
    return (
        <ButtonGroup aria-label="Did you attend?">
            {ATTENDANCE_ANSWERS.map(({ state, attended, label, icon: Icon, hover, chosen }) => {
                const isChosen = attendance === state;
                return (
                    <Button
                        key={state}
                        type="button"
                        variant={ButtonVariant.OUTLINE}
                        size={size}
                        startIcon={<Icon aria-hidden />}
                        aria-pressed={isChosen}
                        aria-disabled={blocked ? true : undefined}
                        className={cn('text-xs', hover, isChosen && chosen, blocked && !isChosen && 'opacity-60')}
                        onClick={() => {
                            if (isChosen) return;
                            if (blocked) toast.warning(blocked);
                            else onAnswer(attended);
                        }}
                    >
                        {label}
                    </Button>
                );
            })}
        </ButtonGroup>
    );
}

/** Every meeting action behind one ⋯ button. Blocked ones stay listed and say why on click. */
export function MeetingActionsMenu<T extends MeetingActionTarget>(props: MeetingActionsProps<T>) {
    const { meeting: m, onAttendance } = props;
    const [open, setOpen] = useState<boolean>(false);
    const { groups, blocks, attendance } = useMeetingActions(props);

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
                                <AttendanceSlide
                                    attendance={attendance}
                                    blocked={blocks.attendance}
                                    onAnswer={(attended) => {
                                        setOpen(false);
                                        onAttendance?.(m, attended);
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

/** The same actions laid out as buttons, for a card with room: records first, then managing the meeting. */
export function MeetingActionsBar<T extends MeetingActionTarget>(props: MeetingActionsProps<T>) {
    const { meeting: m, onAttendance } = props;
    const { groups, blocks, attendance } = useMeetingActions(props);

    return (
        <div data-slot="meeting-actions-bar" className="@container flex flex-col gap-2 border-t pt-2.5">
            {groups.map((group, index) => (
                <div
                    key={group.label}
                    role="group"
                    aria-label={`${group.label}: ${m.title}`}
                    className="grid grid-cols-2 gap-1.5 @sm:grid-cols-4"
                >
                    {group.items.map(({ key, label, icon: Icon, run, destructive }) => {
                        const reason = blocks[key];
                        return (
                            <Button
                                key={key}
                                type="button"
                                variant={index === 0 ? ButtonVariant.TINTED : ButtonVariant.OUTLINE}
                                size={ButtonSize.SM}
                                startIcon={<Icon aria-hidden />}
                                aria-disabled={reason ? true : undefined}
                                className={cn('w-full px-1 text-xs', destructive && 'text-destructive-foreground hover:text-destructive-foreground', reason && 'opacity-60')}
                                onClick={() => (reason ? toast.warning(reason) : run())}
                            >
                                {label}
                            </Button>
                        );
                    })}
                </div>
            ))}
            {attendance && (
                <div className="flex flex-col gap-1.5 border-t pt-2.5">
                    <div className="flex items-center justify-between gap-3">
                        <span className="shrink-0 text-xs font-medium">Did you attend?</span>
                        <AttendanceButtons
                            attendance={attendance}
                            blocked={blocks.attendance}
                            onAnswer={(attended) => onAttendance?.(m, attended)}
                        />
                    </div>
                    {blocks.attendance && <p className="m-0 text-xs text-muted-foreground">{blocks.attendance}</p>}
                </div>
            )}
        </div>
    );
}

/** The viewer's attendance in a table row; a dash when they aren't on the meeting. */
function RowAttendance({ attendance, blocked, onAnswer }: Omit<AttendanceProps, 'attendance'> & { attendance: ViewerAttendance | null }) {
    if (attendance) {
        return <AttendanceButtons attendance={attendance} blocked={blocked} onAnswer={onAnswer} size={ButtonSize.XS} />;
    }
    return (
        <Tooltip>
            <TooltipTrigger render={<span tabIndex={0} className="text-xs text-muted-foreground" />}>—</TooltipTrigger>
            <TooltipContent>{blocked}</TooltipContent>
        </Tooltip>
    );
}

/** The same actions for a table row: attendance, the record icons, and managing the meeting behind ⋯ so rows stay short. */
export function MeetingActionsRow<T extends MeetingActionTarget>(props: MeetingActionsProps<T>) {
    const { meeting: m, onAttendance } = props;
    const { groups, blocks, attendance } = useMeetingActions(props);
    const [records, ...more] = groups;
    const manage = more.flatMap((group) => group.items);

    return (
        <div data-slot="meeting-actions-row" className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            {onAttendance && (
                // Fixed width, so the icons line up whether a row shows buttons or a word.
                <div className="flex w-40 shrink-0 justify-center">
                    <RowAttendance
                        attendance={attendance}
                        blocked={blocks.attendance}
                        onAnswer={(attended) => onAttendance(m, attended)}
                    />
                </div>
            )}
            {onAttendance && <Separator orientation="vertical" className="my-1.5" />}
            {records && (
                <div role="group" aria-label={`${records.label}: ${m.title}`} className="flex gap-1">
                    {records.items.map(({ key, label, icon: Icon, run }) => {
                        const reason = blocks[key];
                        return (
                            <IconButton
                                key={key}
                                type="button"
                                tooltip
                                icon={<Icon aria-hidden />}
                                label={label}
                                variant={ButtonVariant.OUTLINE}
                                size={ButtonSize.SM}
                                aria-disabled={reason ? true : undefined}
                                className={cn('size-7 [&_svg]:size-3.5', reason && 'opacity-50')}
                                onClick={() => (reason ? toast.warning(reason) : run())}
                            />
                        );
                    })}
                </div>
            )}
            {manage.length > 0 && (
                <DropdownMenu>
                    <DropdownMenuTrigger
                        render={
                            <IconButton
                                icon={<MoreHorizontal />}
                                label={`More actions for ${m.title}`}
                                variant={ButtonVariant.OUTLINE}
                                size={ButtonSize.SM}
                                className="size-7 [&_svg]:size-3.5"
                            />
                        }
                    />
                    <DropdownMenuContent align="end" className="min-w-40">
                        {manage.map(({ key, label, icon: Icon, run, destructive }) => {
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
                    </DropdownMenuContent>
                </DropdownMenu>
            )}
        </div>
    );
}
