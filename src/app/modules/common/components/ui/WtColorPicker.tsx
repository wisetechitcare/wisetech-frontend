import React, { useId, useMemo, useState } from 'react';
import { Box, Stack, TextField } from '@mui/material';
import { Check } from 'lucide-react';
import { Tooltip } from '@/ds/ui/tooltip';
import { TRIO, type Trio } from './patterns';

/**
 * WtColorPicker — the app's colour control: a curated palette plus a custom
 * colour, in one component.
 *
 * Before this, colour picking was a raw `<input type="color">` with Bootstrap
 * `form-control` classes (Public Holiday form, Appearance settings) — both
 * banned by the UI standard, neither themed, and no palette to keep choices
 * coherent. Anything letting a user colour a record should use this.
 *
 * Three ways to choose, in increasing precision: the kit palette for the common
 * case, the custom swatch for a free choice, and the hex field for an exact
 * brand value.
 *
 * The custom swatch opens the BROWSER's colour picker. That is a deliberate
 * trade-off, chosen over a themed in-app popover: it gives a real gradient +
 * eyedropper on every platform, works on touch, is keyboard-accessible, and
 * costs nothing in bundle size. The price is that the popup itself is OS chrome
 * and does not follow the app theme — unlike `<input type="date">`, which is
 * banned here, the colour popup neither formats data by locale nor hides its
 * value, so the mismatch is cosmetic and confined to the moment of picking.
 *
 * Values are a palette entry's `value` (a kit tone name) or a hex string.
 */

export interface ColorSwatch {
    /** Stored value. A kit tone name (`blue`) or a hex — the caller decides. */
    value: string;
    /** Rendered colour. */
    hex: string;
    label: string;
}

/** The kit palette, so a colour chosen here always matches a TRIO surface. */
export const KIT_SWATCHES: readonly ColorSwatch[] = (
    Object.entries(TRIO) as [string, Trio][]
).map(([name, trio]) => ({
    value: name,
    hex: trio.c,
    label: name.charAt(0).toUpperCase() + name.slice(1),
}));

/**
 * The same palette, STORED AS HEX.
 *
 * `KIT_SWATCHES` stores a tone NAME (`blue`), which is right when the consumer resolves that
 * name back through TRIO. A record whose colour is painted directly — a config master's dot,
 * a calendar chip, a status pill — must store the hex, or the element is handed the literal
 * string "rose", which is not a colour and silently renders as nothing.
 *
 * Use this for anything whose colour column is a hex, so those screens still offer the kit
 * palette instead of only the browser's picker.
 */
export const KIT_HEX_SWATCHES: readonly ColorSwatch[] = KIT_SWATCHES.map((s) => ({ ...s, value: s.hex }));

/** True when a stored value is a literal colour rather than a palette name. */
export const isHexColor = (value: unknown): value is string =>
    typeof value === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim());

/**
 * Resolve any stored value to a renderable hex.
 * A palette name resolves through the palette; a hex passes through; anything
 * unrecognised falls back so a bad value never renders as a broken swatch.
 */
export const resolveSwatchHex = (
    value: string | null | undefined,
    palette: readonly ColorSwatch[] = KIT_SWATCHES,
    fallback = TRIO.slate.c,
): string => {
    // Normalise first: the type predicate would otherwise narrow `value` to
    // null|undefined for the palette lookup below, which never matches.
    const raw = typeof value === 'string' ? value.trim() : '';
    if (isHexColor(raw)) return raw;
    const match = palette.find((swatch) => swatch.value === raw);
    return match?.hex ?? fallback;
};

export interface WtColorPickerProps {
    /** Stored value: a palette entry's `value`, or a hex. */
    value: string;
    onChange: (value: string) => void;
    /** Defaults to the kit palette. */
    palette?: readonly ColorSwatch[];
    /** Accessible name for the group, e.g. "Section colour". */
    label: string;
    /** Offer a custom colour beyond the palette. Default true. */
    allowCustom?: boolean;
    size?: number;
    disabled?: boolean;
    /**
     * 'grid' (default) — the palette laid out as swatches, for a form with room.
     * 'row' — one full-width control: dot, prompt, current hex, opening straight
     * into the browser picker. Use where the colour is a single line in a compact
     * dialog and the palette would dominate it.
     */
    variant?: 'grid' | 'row';
}

export function WtColorPicker({
    value, onChange, palette = KIT_SWATCHES, label, allowCustom = true, size = 36, disabled,
    variant = 'grid',
}: WtColorPickerProps) {
    const inputId = useId();
    /** The hex being typed, until it loses focus (null = show the current colour). */
    const [draft, setDraft] = useState<string | null>(null);
    const currentHex = useMemo(() => resolveSwatchHex(value, palette), [value, palette]);
    const isCustom = useMemo(
        () => isHexColor(value) && !palette.some((swatch) => swatch.hex.toLowerCase() === value.toLowerCase()),
        [value, palette],
    );

    // The hidden `<input type="color">` both layouts drive. A label wrapping it is
    // what opens the picker — no click handler, so keyboard reaches it for free.
    const nativeInput = (
        <Box
            component="input"
            id={inputId}
            type="color"
            aria-label={`${label} — custom colour`}
            disabled={disabled}
            value={currentHex}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) => onChange(event.target.value)}
            sx={{ width: 0, height: 0, opacity: 0, position: 'absolute', pointerEvents: 'none' }}
        />
    );

    if (variant === 'row') {
        return (
            <Box
                component="label"
                htmlFor={inputId}
                sx={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2,
                    px: 2, py: 1.5, borderRadius: '8px',
                    bgcolor: 'action.hover',
                    border: '1px solid', borderColor: 'divider',
                    cursor: disabled ? 'not-allowed' : 'pointer',
                    opacity: disabled ? 0.5 : 1,
                    transition: 'border-color .15s',
                    '&:hover': { borderColor: disabled ? 'divider' : 'text.disabled' },
                    '&:focus-within': { outline: '2px solid', outlineColor: 'text.primary', outlineOffset: 2 },
                }}
            >
                <Stack direction="row" alignItems="center" spacing={1.5}>
                    <Box sx={{
                        width: 20, height: 20, borderRadius: '50%', bgcolor: currentHex,
                        border: '2px solid', borderColor: 'background.paper',
                        boxShadow: '0 0 0 1px rgba(0,0,0,0.12)', flexShrink: 0,
                    }} />
                    <Box component="span" sx={{ fontSize: 14, color: 'text.secondary' }}>Choose Color</Box>
                </Stack>
                <Box component="span" sx={{ fontSize: 12, fontWeight: 500, color: 'text.secondary' }}>
                    {currentHex.toUpperCase()}
                </Box>
                {nativeInput}
            </Box>
        );
    }

    return (
        <Stack spacing={1.25}>
            <Box role="radiogroup" aria-label={label} sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                {palette.map((swatch) => {
                    const selected = !isCustom && (value === swatch.value || value?.toLowerCase() === swatch.hex.toLowerCase());
                    return (
                        <Tooltip key={swatch.value} content={swatch.label}>
                            <Box
                                component="button"
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                aria-label={swatch.label}
                                disabled={disabled}
                                onClick={() => onChange(swatch.value)}
                                // '&&' outranks main.css's kit reset, which the Tooltip's data-slot opts this element into.
                                sx={{ '&&': {
                                    width: size,
                                    height: size,
                                    display: 'grid',
                                    placeItems: 'center',
                                    borderRadius: '10px',
                                    cursor: disabled ? 'not-allowed' : 'pointer',
                                    bgcolor: swatch.hex,
                                    color: '#fff',
                                    border: '2px solid',
                                    borderColor: selected ? 'text.primary' : 'transparent',
                                    // A hairline keeps a white / near-surface swatch visible on the popover.
                                    boxShadow: (t) => `inset 0 0 0 1px ${t.palette.divider}`,
                                    transform: selected ? 'scale(1.08)' : 'none',
                                    transition: 'transform .15s, border-color .15s',
                                    opacity: disabled ? 0.5 : 1,
                                    '&:focus-visible': { outline: '2px solid', outlineColor: 'text.primary', outlineOffset: 2 },
                                } }}
                            >
                                {/* A tick, not colour alone — colour-only state fails WCAG 1.4.1. */}
                                {selected && <Check className="size-3.5" />}
                            </Box>
                        </Tooltip>
                    );
                })}

                {allowCustom && (
                    <Tooltip content="Custom colour">
                        <Box
                            component="label"
                            htmlFor={inputId}
                            sx={{ '&&': {
                                width: size,
                                height: size,
                                display: 'grid',
                                placeItems: 'center',
                                borderRadius: '10px',
                                cursor: disabled ? 'not-allowed' : 'pointer',
                                border: '2px solid',
                                borderColor: isCustom ? 'text.primary' : 'divider',
                                transform: isCustom ? 'scale(1.08)' : 'none',
                                transition: 'transform .15s, border-color .15s',
                                // The sweep reads as "any colour" without claiming
                                // to be one of the palette entries.
                                background: isCustom
                                    ? currentHex
                                    : 'conic-gradient(#ef4444,#f59e0b,#22c55e,#06b6d4,#3b82f6,#a855f7,#ef4444)',
                                color: '#fff',
                                '&:focus-within': { outline: '2px solid', outlineColor: 'text.primary', outlineOffset: 2 },
                            } }}
                        >
                            {isCustom && <Check className="size-3.5" />}
                            {/* Visually hidden, but still a real focusable input so
                                the swatch is reachable by keyboard. */}
                            {nativeInput}
                        </Box>
                    </Tooltip>
                )}
            </Box>

            {allowCustom && (
                <TextField
                    size="small"
                    label="Hex"
                    value={draft ?? currentHex.toUpperCase()}
                    disabled={disabled}
                    onChange={(event) => {
                        const next = event.target.value.trim();
                        // The field keeps what is typed; only a complete, valid hex is
                        // committed — a partial one would repaint to the fallback.
                        setDraft(next);
                        if (isHexColor(next)) onChange(next);
                    }}
                    onBlur={() => setDraft(null)}
                    inputProps={{ maxLength: 7, spellCheck: false }}
                    sx={{ width: 140 }}
                />
            )}

        </Stack>
    );
}

export default WtColorPicker;
