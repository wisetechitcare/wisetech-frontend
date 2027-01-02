import { useMemo } from 'react';
import JsBarcode from 'jsbarcode';

import { cn } from '@/lib/utils';
import type { ItemRow } from '@/services/purchase';

/**
 * In pixels, the same for every code so that they line up in a list; a longer code has thinner bars.
 * Narrower than this, screens at 125% blur the bars of a code like MAT-00005-B past scanning.
 * ponytail: fits codes of up to some 12 characters, as ours are. Widen it for longer ones.
 */
const WIDTH = 208;
const HEIGHT = 40;
/** The blank space that a scanner needs at each end. */
const QUIET_ZONE = 20;

/** The bars of a Code 128 barcode, as 1 for dark and 0 for light. Empty for text that it cannot hold. */
export function barsOf(text: string): string {
  const drawn: { encodings?: { data: string }[] } = {};
  // With `valid` set, text it cannot hold is reported there and not thrown.
  JsBarcode(drawn, text, { format: 'CODE128', valid: () => undefined });
  return drawn.encodings?.map(({ data }) => data).join('') ?? '';
}

interface ItemBarcodeProps {
  item: Pick<ItemRow, 'code' | 'name'>;
  /** Times the size it has in a list. */
  scale?: number;
  className?: string;
}

/** Scanned, it gives the item's code, which no other item has. */
export default function ItemBarcode({ item: { code, name }, scale = 1, className }: ItemBarcodeProps) {
  const bars = useMemo(() => barsOf(code), [code]);
  if (!bars) return <span>{code}</span>;

  return (
    // Dark on white in every theme, or scanners fail.
    <div
      className={cn('inline-flex max-w-full flex-col items-center rounded-md bg-white py-2 text-black', className)}
      style={{ paddingInline: QUIET_ZONE * scale }}
    >
      <svg
        role="img"
        aria-label={`Barcode of ${name}`}
        width={WIDTH * scale}
        height={HEIGHT * scale}
        viewBox={`0 0 ${bars.length} 1`}
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        className="max-w-full"
      >
        <path d={Array.from(bars.matchAll(/1+/g), ({ index, 0: { length } }) => `M${index} 0h${length}v1h-${length}z`).join('')} fill="currentColor" />
      </svg>
      <span aria-hidden className="mt-1 text-xs">{code}</span>
    </div>
  );
}
