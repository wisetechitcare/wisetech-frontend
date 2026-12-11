import {
    Bell, BookOpen, ClipboardCheck, FileText, ListChecks, MoreHorizontal, Pencil, RotateCcw, Timer, Trash2, XCircle,
    type LucideIcon,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import IconButton from '@/components/common/button/IconButton';
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger,
} from '@/ds/ui/dropdown-menu';

import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';
import { cn } from '@/ds/lib/utils';
import { toast } from '@/ds/ui/sonner';
import {
    isSiteVisit, meetingActionBlocks,
    type MeetingActionHandlers, type MeetingActionKey, type MeetingActionTarget,
} from './meeting-actions';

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
    const { onRemind, onLogTime, onEdit, onCancel, onDelete, onRecords } = handlers;
    const blocks = meetingActionBlocks(m, viewerEmployeeId, handlers);
    const cancelled = m.lifecycle === 'CANCELLED';
    const siteVisit = isSiteVisit(m);

    const groups: { label: string; items: MenuEntry[] }[] = [
        {
            label: 'Records',
            items: [
                { key: 'detail', label: 'Detail', icon: BookOpen, run: () => navigate(`/employees/meetings/agenda?meeting=${m.id}`) },
                { key: 'agenda', label: 'Agenda', icon: ListChecks, run: () => onRecords?.(m, 'agenda') },
                {
                    key: 'mom',
                    label: siteVisit ? 'Site Report' : 'MOM',
                    icon: siteVisit ? ClipboardCheck : FileText,
                    run: () => onRecords?.(m, siteVisit ? 'report' : 'mom'),
                },
                { key: 'logTime', label: m.loggedMinutes ? 'Edit Time' : 'Log Time', icon: Timer, run: () => onLogTime?.(m) },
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
            <DropdownMenu>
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
                <DropdownMenuContent align="end" className="flex w-auto gap-1">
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
                </DropdownMenuContent>
            </DropdownMenu>
        </span>
    );
}
