import { useMemo, type Ref } from 'react';
import QRCode from 'qrcode';

// import { barsOf } from './ItemBarcode';
import { itemPath } from './ItemLink';
import type { ItemRow } from '@/services/purchase';

export type LabelItem = Pick<ItemRow, 'id' | 'code' | 'name'>;

/** The full address of the item's own page. Printed on labels, so it must keep working: never change its form. */
export function itemUrl(id: string) {
  const origin = (import.meta.env.VITE_TENANT_APP_ORIGIN ?? '').trim().replace(/\/+$/, '') || window.location.origin;
  return `${origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}${itemPath(id)}`;
}

const WIDTH = 400;
const HEIGHT = 440;
const QR_SIDE = 340;
/** Blank modules that a scanner needs around the code. */
const QUIET_ZONE = 4;
// const BARS_WIDTH = 340;
// /** The image is drawn at 3 times this size, so thirds land on whole pixels. */
// const THIRDS = 3;
const MAX_NAME = 26;

const FONT = { fontFamily: 'Arial, Helvetica, sans-serif', textAnchor: 'middle', fill: '#000000' } as const;
const centred = (width: number) => Math.round((WIDTH - width) / 2);

interface ItemLabelProps {
  item: LabelItem;
  ref?: Ref<SVGSVGElement>;
  className?: string;
}

/**
 * The item's label. A phone camera reads the QR code, which opens the item's page. One drawing with no outside
 * styles, as it is also saved as a picture.
 */
export default function ItemLabel({ item: { id, code, name }, ref, className }: ItemLabelProps) {
  const url = itemUrl(id);
  const qr = useMemo(() => {
    const { modules } = QRCode.create(url, { errorCorrectionLevel: 'M' });
    const scale = Math.floor(QR_SIDE / (modules.size + 2 * QUIET_ZONE));
    const dark = Array.from(modules.data, (isDark, index) =>
      isDark ? `M${index % modules.size} ${Math.floor(index / modules.size)}h1v1h-1z` : '');
    return { scale, width: modules.size * scale, path: dark.join('') };
  }, [url]);
  // const bars = useMemo(() => barsOf(code), [code]);
  // const barWidth = Math.max(1, Math.floor((BARS_WIDTH * THIRDS) / (bars.length || 1))) / THIRDS;
  const letters = Array.from(name);
  const qrTop = 50 + Math.round((QR_SIDE - qr.width) / 2);

  return (
    <svg
      ref={ref}
      role="img"
      aria-label={`QR code of ${name}, ${code}`}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className={className}
    >
      <rect width={WIDTH} height={HEIGHT} fill="#FFFFFF" />
      <text x={WIDTH / 2} y={40} fontSize={22} fontWeight={700} {...FONT}>
        {letters.length > MAX_NAME ? `${letters.slice(0, MAX_NAME - 1).join('').trimEnd()}…` : name}
      </text>
      <path transform={`translate(${centred(qr.width)} ${qrTop}) scale(${qr.scale})`} d={qr.path} fill="#000000" shapeRendering="crispEdges" />
      {/* Stripes for barcode readers: off for now, as only the QR code is used.
      {bars && (
        <path
          transform={`translate(${centred(bars.length * barWidth)} 345) scale(${barWidth} 70)`}
          d={Array.from(bars.matchAll(/1+/g), ({ index, 0: { length } }) => `M${index} 0h${length}v1h-${length}z`).join('')}
          fill="#000000"
          shapeRendering="crispEdges"
        />
      )}
      */}
      <text x={WIDTH / 2} y={420} fontSize={22} {...FONT}>{code}</text>
    </svg>
  );
}
