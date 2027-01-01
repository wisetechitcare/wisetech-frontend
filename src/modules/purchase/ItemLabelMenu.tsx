import { useState } from 'react';
import { Download, MoreHorizontal, QrCode, Share2 } from 'lucide-react';

import IconButton from '@/components/common/button/IconButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/ds/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/ds/ui/dropdown-menu';
import ItemLabel, { type LabelItem } from './ItemLabel';
import ItemLabelPanel from './ItemLabelPanel';

import { ButtonVariant } from '@/components/common/button/button-variants';
import { useItemLabel } from './useItemLabel';

/** What can be done with a material's label. For everyone who sees the item, as it changes nothing. */
export default function ItemLabelMenu({ item }: { item: LabelItem }) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const { ref, download, share } = useItemLabel(item);
  return (
    // React hands a click in the menu or dialog to the row around it too, which would open the item.
    <div role="presentation" className="contents" onClick={(event) => event.stopPropagation()}>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<IconButton type="button" variant={ButtonVariant.OUTLINE} icon={<MoreHorizontal />} label={`More options for ${item.name}`} />}
        />
        <DropdownMenuContent align="end" className="min-w-44">
          <DropdownMenuItem onClick={() => setIsOpen(true)}><QrCode aria-hidden /> View QR Code</DropdownMenuItem>
          <DropdownMenuItem onClick={() => void download()}><Download aria-hidden /> Download</DropdownMenuItem>
          <DropdownMenuItem onClick={() => void share()}><Share2 aria-hidden /> Share</DropdownMenuItem>
          {/* Not seen: the picture is made from it. */}
          <div hidden><ItemLabel item={item} ref={ref} /></div>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-h-svh overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="px-8">QR Code</DialogTitle>
          </DialogHeader>
          <ItemLabelPanel item={item} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
