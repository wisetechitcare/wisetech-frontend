import { Download, Share2 } from 'lucide-react';

import Button from '@/components/common/button/Button';
import { Alert, AlertDescription } from '@/ds/ui/alert';
import ItemLabel, { itemUrl, type LabelItem } from './ItemLabel';

import { ButtonVariant } from '@/components/common/button/button-variants';
import { useItemLabel } from './useItemLabel';

const isThisComputer = (url: string) => ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);

/** The label with its buttons. */
export default function ItemLabelPanel({ item }: { item: LabelItem }) {
  const { ref, download, share } = useItemLabel(item);
  return (
    <div className="flex flex-col items-center gap-4">
      <ItemLabel item={item} ref={ref} className="w-full max-w-72 rounded-xl border" />
      {isThisComputer(itemUrl(item.id)) && (
        <Alert>
          <AlertDescription>This is a test address, so a phone can’t open this QR code. Print labels from the live site.</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" startIcon={<Download aria-hidden />} onClick={() => void download()}>Download</Button>
        <Button type="button" variant={ButtonVariant.OUTLINE} startIcon={<Share2 aria-hidden />} onClick={() => void share()}>Share</Button>
      </div>
    </div>
  );
}
