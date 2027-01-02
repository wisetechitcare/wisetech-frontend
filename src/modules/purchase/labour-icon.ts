import { createLucideIcon } from 'lucide-react';

/** A worker in a helmet: Lucide's own HardHat, without a head under it, reads as a serving dome. */
export const LabourIcon = createLucideIcon('labour', [
  ['path', { d: 'M7 8a5 6 0 0 1 10   0', key: 'helmet' }],
  ['path', { d: 'M5 8h14', key: 'brim' }],
  ['path', { d: 'M12 3v2', key: 'ridge' }],
  ['path', { d: 'M8 8v2a4 4 0 0 0 8 0V8', key: 'face' }],
  ['path', { d: 'M4 21a8 4 0 0 1 16 0', key: 'shoulders' }],
]);
