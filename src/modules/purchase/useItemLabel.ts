import { useCallback, useRef } from 'react';

import { itemUrl, type LabelItem } from './ItemLabel';

import { toast } from '@/ds/ui/sonner';
import { downloadBlob, svgToPngBlob, toFileNameStem } from '@utils/svgExport';
import { shareFile } from '@utils/webShare';

/** Saves or shares the label that `ref` is put on. */
export function useItemLabel({ id, code, name }: LabelItem) {
  const picture = useRef<Promise<Blob | undefined> | null>(null);
  // Made as soon as the label shows: a phone refuses to share when the tap was too long ago.
  // The text is a dependency, as a changed label needs a new picture.
  const label = `${id} ${code} ${name}`;
  const ref = useCallback((svg: SVGSVGElement | null) => {
    if (svg && label) picture.current = svgToPngBlob(svg).catch(() => undefined);
  }, [label]);

  const withPicture = async (use: (png: Blob, fileName: string) => void | Promise<void>) => {
    const png = await picture.current;
    if (png) await use(png, `${toFileNameStem(`${code} ${name}`, 'label')}.png`);
    else toast.error('The label could not be made. Reload the page and try again');
  };

  const download = () => withPicture(downloadBlob);

  const share = () => withPicture(async (png, fileName) => {
    const outcome = await shareFile({ file: new File([png], fileName, { type: 'image/png' }), title: name, text: `${name} (${code})` });
    if (outcome !== 'unsupported') return;
    downloadBlob(png, fileName);
    const copied = await navigator.clipboard?.writeText(itemUrl(id)).then(() => true, () => false);
    toast.info(`This browser can’t share pictures, so the label was downloaded${copied ? ' and the product link copied' : ''}`);
  });

  return { ref, download, share };
}
