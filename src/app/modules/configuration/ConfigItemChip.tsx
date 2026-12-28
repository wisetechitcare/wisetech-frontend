import type { CSSProperties } from 'react';
import { Lock, Pencil, RotateCcw, Trash2 } from 'lucide-react';

import IconButton from '@/components/common/button/IconButton';
import { IfCanDelete } from '@app/modules/common/components/ui/DeleteSection';

import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';
import { C, FONT, RADIUS, SP } from './ConfigDesignSystem';

const DANGER_TINT = { '--tint': 'var(--cta-danger)' } as CSSProperties;
const RESTORE_TINT = { '--tint': 'var(--warning)' } as CSSProperties;

export interface ConfigItem {
  id: string;
  name: string;
  color?: string | null;
  isBuiltin?: boolean;
  /** Why a built-in one can't be changed, in place of the usual reason. */
  lockReason?: string;
}

export interface ConfigItemChipProps<T extends ConfigItem> {
  item: T;
  /** Shows the actions. */
  canWrite: boolean;
  onEdit: (item: T) => void;
  onDelete?: (id: string) => void;
  /** For a built-in value that can be renamed: puts its default back, and takes the place of Delete. */
  onRestore?: (item: T) => void;
}

/** One configured value: its name with Edit, and Delete or Restore. Used by Employees and Item Master → Configure. */
export default function ConfigItemChip<T extends ConfigItem>({ item, canWrite, onEdit, onDelete, onRestore }: ConfigItemChipProps<T>) {
  return (
    <div
      style={{
        backgroundColor: C.bgCard,
        border: `1px solid ${C.border}`,
        borderRadius: RADIUS.md,
        padding: `${SP.sm} ${SP.md}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        transition: 'all 0.2s ease',
        cursor: 'pointer',
        marginBottom: SP.md,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = `0 4px 12px ${C.primaryShadowMd}`;
        e.currentTarget.style.transform = 'translateY(-2px)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = 'none';
        e.currentTarget.style.transform = 'translateY(0)';
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: SP.sm }}>
        {item.color && (
          <div
            style={{
              width: '16px',
              height: '16px',
              borderRadius: '50%',
              backgroundColor: item.color,
              flexShrink: 0,
            }}
          />
        )}
        <span
          style={{
            fontFamily: FONT.body,
            fontSize: '14px',
            color: C.textPrimary,
            fontWeight: 500,
            maxWidth: '200px',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          title={item.name}
        >
          {item.name}
        </span>
      </div>
      {canWrite && item.isBuiltin && (
        // Office / On-site / Hybrid: attendance and biometric rules match them by name.
        <span title={item.lockReason ?? "Built in — attendance rules recognise this name, so it can't be renamed or deleted"} style={{ color: C.textMuted, flexShrink: 0 }}>
          <Lock className="size-4" aria-hidden />
        </span>
      )}
      {canWrite && !item.isBuiltin && <div style={{ display: 'flex', gap: SP.sm, alignItems: 'center', flexShrink: 0 }}>
        <IconButton type="button" variant={ButtonVariant.TINTED} size={ButtonSize.SM} icon={<Pencil />} label="Edit" onClick={() => onEdit(item)} />
        {onRestore ? (
          <IconButton
            type="button" variant={ButtonVariant.TINTED} size={ButtonSize.SM} style={RESTORE_TINT}
            icon={<RotateCcw />} label={`Built in — restore ${item.name} to its default`} onClick={() => onRestore(item)}
          />
        ) : onDelete && <IfCanDelete>
          <IconButton
            type="button" variant={ButtonVariant.TINTED} size={ButtonSize.SM} style={DANGER_TINT}
            icon={<Trash2 />} label="Delete" onClick={() => onDelete(item.id)}
          />
        </IfCanDelete>}
      </div>}
    </div>
  );
}
