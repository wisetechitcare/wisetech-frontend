import { useTheme } from '@mui/material/styles';
import { useMemo } from 'react';

export interface LeavePalette {
    surface: string;
    ink: string;
    inkMuted: string;
    inkFaint: string;
    inkBody: string;
    inkSubtle: string;
    line: string;
    lineSoft: string;
    track: string;
    shadow: string;
    dark: boolean;
}

const LIGHT: LeavePalette = {
    surface: '#fff',
    ink: '#2b2e30',
    inkMuted: '#727577',
    inkFaint: '#8b8e91',
    inkBody: '#5f6266',
    inkSubtle: '#9aa0a6',
    line: '#e6e6e8',
    lineSoft: '#f0f0f1',
    track: '#eef0f2',
    shadow: '0 18px 48px rgba(43,46,48,.16)',
    dark: false,
};

const DARK: LeavePalette = {
    surface: '#1b2027',
    ink: '#e8eaed',
    inkMuted: '#a8afb8',
    inkFaint: '#868d96',
    inkBody: '#9aa2ac',
    inkSubtle: '#7d848d',
    line: '#2e353f',
    lineSoft: '#262c35',
    track: '#2a313a',
    shadow: '0 18px 48px rgba(0,0,0,.5)',
    dark: true,
};

export function useLeavePalette(): LeavePalette {
    const mode = useTheme().palette.mode;
    return useMemo(() => (mode === 'dark' ? DARK : LIGHT), [mode]);
}
