/**
 * Thin adapter: the old Configure chip props over the kit's `MasterTile` / `MasterGrid`
 * (`ds/patterns/master-list`). New screens import the kit directly.
 */
import React from 'react';
import { IconSlot, type IconSource } from '@/ds/ui/dynamic-icon';
import { MasterGrid, MasterTile } from '@/ds/patterns/master-list';
import { useCanDeleteHere } from './DeleteSection';

export interface ConfigChipAction {
    /** A Lucide component (preferred), or a legacy registry name such as "bi-trash". */
    icon: IconSource;
    /** Tooltip + aria-label. */
    title: string;
    onClick: () => void;
    /** Destructive: hidden from someone who may not delete in the surrounding DeleteSection. */
    danger?: boolean;
    /** Accepted from older callers; the kit row draws every action the same way. */
    tone?: 'revert' | 'neutral';
}

export interface ConfigColorChipProps {
    name: string;
    /** Identity colour as hex. Neutral when empty. */
    color?: string;
    /** Pencil action. Omit for a read-only chip. */
    onEdit?: () => void;
    /** Optional second action — delete, restore, archive. */
    action?: ConfigChipAction;
    /** Muted, non-interactive caption under the name (e.g. the status code). */
    caption?: string;
    /** Accepted from older callers; the kit row has one caption style. */
    captionStrong?: boolean;
    /** Hover title for the name. Defaults to `name`. */
    title?: string;
    /** Short pill after the name — "Default", "Internal". Omit for none. */
    badge?: string;
    disabled?: boolean;
}

export const ConfigColorChip: React.FC<ConfigColorChipProps> = ({
    name, color, onEdit, action, caption, title, badge, disabled,
}) => {
    // A destructive action inside a DeleteSection shows only with Delete on that section. Gated on `danger`,
    // never on the icon's name, so a new destructive action is gated by default.
    const canDeleteHere = useCanDeleteHere();
    const shown = action && (canDeleteHere || !action.danger) ? action : undefined;

    return (
        <MasterTile
            wrapName
            item={{ id: name, name, tone: color || undefined, caption, badge, hint: title, disabled }}
            onEdit={onEdit && (() => onEdit())}
            onDelete={shown && (() => shown.onClick())}
            deleteLabel={shown && (() => shown.title)}
            deleteIcon={shown && <IconSlot icon={shown.icon} />}
        />
    );
};

export const ConfigChipGrid: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <MasterGrid className="mt-3">{children}</MasterGrid>
);

export default ConfigColorChip;
