/**
 * ToneChip — the ONE chip/badge primitive.
 *
 * Replaces the hand-rolled `<span className='badge' style={{backgroundColor, color:'white'}}>`
 * pattern scattered across the app (saturated solid fills, per-file padding/radius drift) with a
 * single themed MUI Chip. Two ways to colour it, and only two:
 *
 *   <ToneChip tone="success" label="Approved" />       // semantic state → tonePair()
 *   <ToneChip color={cfgColor} label="Casual Leaves"/> // config-driven identity (leave types)
 *
 * `tone` is for meaning (approved/rejected/pending). `color` is for identity that an admin
 * configures (leave-type colours) — it wins over `tone`. Never pass a raw hex for something that
 * has a semantic tone; that's how palettes drift.
 *
 * Tint formula matches utils/leaveTypeColors.ts (bg 18%, border 40%) so a leave chip rendered here
 * is pixel-identical to the same leave inside ApplyLeave's calendar. Soft alphas are raised so
 * status + meta chips stay readable on glass cards without a second MetaPill primitive.
 */
import React from 'react';
import { Chip, type ChipProps } from '@mui/material';
import { Badge } from '@/ds/ui/badge';
import { cn } from '@/ds/lib/utils';
// Canonical module, not the ./tokens shim — that file's own docblock says new consumers must
// import from @app/theme/tokens directly (DESIGN_SYSTEM.md Phase 1).
import { tonePair, type SemanticTone } from '@app/theme/tokens';

/**
 * hex → rgba at the given alpha. Accepts #rgb or #rrggbb.
 *
 * Exported because it IS the kit's tint formula: any surface that needs a soft
 * tone fill (chips, count badges, accent tiles) must derive it here rather than
 * hand-rolling an rgba, and must not use `tonePair().soft` — those pastels are
 * light-mode values and wash out on the dark canvas, whereas an alpha tint over
 * the surface stays correct in both modes.
 */
export const toneAlpha = (hex: string, a: number): string => {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    if (Number.isNaN(n) || h.length !== 6) return hex;
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/**
 * @deprecated All app code imports `Badge` from `@/ds/ui/badge` directly.
 * `ToneChip` stays compiled so the remaining adapters link, but no new imports.
 *
 * Migration quick-ref:
 * ```tsx
 * // semantic tone
 * <ToneChip tone="success" dense label="Approved" />
 * → <Badge variant="success">Approved</Badge>
 *
 * // admin-configured colour
 * <ToneChip color={hex} label="Leave type" />
 * → <Badge variant="custom" style={{ '--tone': hex } as React.CSSProperties}>Leave type</Badge>
 *
 * // icon child
 * <ToneChip tone="warning" icon={<Star />} label="Primary" />
 * → <Badge variant="warning" className="gap-1.5"><Star aria-hidden />Primary</Badge>
 *
 * // interactive (clickable / disabled)
 * <ToneChip tone="brand" clickable disabled={x} onClick={fn} label="…" />
 * → <Badge variant="brand" render={<button type="button" disabled={x} onClick={fn} />}
 *           className="cursor-pointer disabled:opacity-50">…</Badge>
 * ```
 */
export interface ToneChipProps extends Omit<ChipProps, 'color' | 'variant'> {
    /** Semantic meaning. Ignored when `color` is given. */
    tone?: SemanticTone;
    /** Explicit identity colour (e.g. an admin-configured leave-type colour). Overrides `tone`. */
    color?: string;
    /** Solid fill instead of the default soft tint. Use sparingly — soft is the standard. */
    solid?: boolean;
    /** Denser variant for in-table use. */
    dense?: boolean;
}

/** @deprecated Use `Badge` from `@/ds/ui/badge`. See the `ToneChipProps` comment for migration examples. */
export function ToneChip({ tone = 'neutral', color, solid = false, dense = false, sx, ...rest }: ToneChipProps) {
    const fg = color ?? tonePair(tone)?.fg ?? '#2563eb';
    return (
        <Chip
            size='small'
            sx={[
                {
                    height: dense ? 20 : 24,
                    fontSize: dense ? '0.7rem' : '0.75rem',
                    fontWeight: 600,
                    borderRadius: 999,
                    maxWidth: '100%',
                    backgroundColor: solid ? fg : toneAlpha(fg, 0.18),
                    color: solid ? '#fff' : fg,
                    border: `1px solid ${solid ? 'transparent' : toneAlpha(fg, 0.4)}`,
                    '& .MuiChip-label': { px: dense ? 0.75 : 1, overflow: 'hidden', textOverflow: 'ellipsis' },
                },
                ...(Array.isArray(sx) ? sx : [sx]),
            ]}
            {...rest}
        />
    );
}

/**
 * StatusPill — legacy adapter over the kit Badge (`variant="custom"`, Storybook "Components/Badge → Custom
 * Colour"): an admin-configured status colour (lead / project / agenda statuses), solid fill, white dot and
 * label, rendered exactly as configured (no auto-contrast darkening — WYSIWYG with the colour picker and
 * with `ConfigColorChip`'s dot on the same status's Configure screen). No colour falls back to the kit's
 * slate. Pass `onClick` and it renders a real button (keyboard-operable, focus ring) — e.g. a status you
 * change in place; `endIcon` carries the affordance (a chevron).
 * New code: use the kit Badge directly.
 */
export function StatusPill({
    label,
    color,
    onClick,
    endIcon,
    disabled,
    ...aria
}: {
    label: React.ReactNode;
    color?: string | null;
    onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
    endIcon?: React.ReactNode;
    disabled?: boolean;
    'aria-label'?: string;
    'aria-haspopup'?: 'menu' | 'listbox';
    'aria-expanded'?: boolean;
}) {
    return (
        <Badge
            variant={color ? 'custom' : 'slate'}
            dot
            style={color ? ({ '--tone': color } as React.CSSProperties) : undefined}
            render={onClick ? <button type="button" disabled={disabled} onClick={onClick} /> : undefined}
            className={cn(
                'max-w-full',
                onClick &&
                    'cursor-pointer hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-60',
            )}
            {...aria}
        >
            <span className="truncate">{label}</span>
            {endIcon && (
                <span aria-hidden className="-ml-0.5 inline-flex">
                    {endIcon}
                </span>
            )}
        </Badge>
    );
}
