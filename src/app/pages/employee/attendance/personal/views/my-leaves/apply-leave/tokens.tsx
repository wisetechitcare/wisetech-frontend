import React from 'react';

export const ACCENT   = '#1E3A8A';
export const AMBER    = '#8a5a1e';
export const RED      = '#A64652';
export const RED_DARK = '#9C3F48';
export const GREEN    = '#3E8E6E';
export const PJK      = "'Plus Jakarta Sans', system-ui, sans-serif";

const pad   = (n: number) => String(n).padStart(2, '0');
/** A day the employee picked, so local time, never UTC. */
export const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function expandRange(fromISO: string, toISO: string): string[] {
    const out: string[] = [];
    for (let d = new Date(fromISO + 'T00:00:00'); d <= new Date(toISO + 'T00:00:00'); d.setDate(d.getDate() + 1))
        out.push(isoOf(d));
    return out;
}

export const errBoxOf = (dark: boolean): React.CSSProperties => dark
    ? { background: 'rgba(225,29,72,.14)', border: '1px solid rgba(225,29,72,.34)', borderRadius: 10, padding: '10px 12px', fontSize: 12.5, color: '#fda4af' }
    /* eslint-disable-next-line no-restricted-syntax -- the light branch; the dark one is the line above */
    : { background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '10px 12px', fontSize: 12.5, color: '#991b1b' };

interface LockGlyphProps {
    size?: number;
    color?: string;
}

export const LockGlyph = ({ size = 12, color = AMBER }: LockGlyphProps) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.4}
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
        <rect x="3" y="11" width="18" height="11" rx="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
);

interface ToggleProps {
    on: boolean;
    color: string;
    onClick: () => void;
    disabled?: boolean;
}

export const Toggle = ({ on, color, onClick, disabled }: ToggleProps) => (
    <button data-wt-control="switch" role="switch" aria-checked={on} onClick={() => { if (!disabled) onClick(); }} disabled={disabled} style={{ width: 42, height: 24, borderRadius: 999, background: on ? color : 'rgba(128,134,142,.45)', position: 'relative', border: 'none', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.55 : 1, flexShrink: 0, transition: 'background .15s' }}>
        {/* eslint-disable-next-line no-restricted-syntax -- contrast against the track, not the surface */}
        <span style={{ position: 'absolute', top: 3, left: on ? 21 : 3, width: 18, height: 18, borderRadius: '50%', background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,.25)', transition: 'left .15s' }} />
    </button>
);

interface DRowProps {
    label: string;
    value: string;
    mt?: boolean;
}

export const DRow = ({ label, value, mt }: DRowProps) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: mt ? 7 : 0 }}>
        <span style={{ fontSize: 12, color: '#8b8e91', fontWeight: 600 }}>{label}</span>
        <span style={{ fontSize: 13, fontWeight: 700, color: '#2b2e30' }}>{value}</span>
    </div>
);
