import React, { createContext, useContext } from 'react';

/**
 * View-density engine for the 360° Lead/Project detail page.
 *
 *   overview  → only business-critical fields (the at-a-glance hub)
 *   detailed  → every populated field + all relation rows
 *   advanced  → adds system / technical fields (ids, flags, raw timestamps)
 *
 * Sections read `useDensity()` and gate individual rows with `atLeast()`
 * so we never duplicate markup per mode.
 */
export type DensityMode = 'overview' | 'detailed' | 'advanced';

const RANK: Record<DensityMode, number> = { overview: 0, detailed: 1, advanced: 2 };

/** True when the active mode is at least as detailed as `min`. */
export const atLeast = (active: DensityMode, min: DensityMode) => RANK[active] >= RANK[min];

const DensityContext = createContext<DensityMode>('detailed');

export const DensityProvider: React.FC<{ mode: DensityMode; children: React.ReactNode }> = ({
  mode,
  children,
}) => <DensityContext.Provider value={mode}>{children}</DensityContext.Provider>;

export const useDensity = (): DensityMode => useContext(DensityContext);
