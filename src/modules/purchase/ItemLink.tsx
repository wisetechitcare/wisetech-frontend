import { Link, useLocation } from 'react-router-dom';

import type { ItemRow } from '@/services/purchase';

export const ITEMS_PATH = '/purchase/items';
export const itemPath = (id: string) => `${ITEMS_PATH}/${id}`;

/** For the item's page, whose Back returns to the list as it was searched here, or to the company it was opened from. */
export function useItemLinkState() {
  const { pathname, search } = useLocation();
  return pathname.startsWith(ITEMS_PATH) ? { listSearch: search } : { isFromElsewhere: true };
}

/** The item's name, opening its own page. */
export default function ItemLink({ item }: { item: Pick<ItemRow, 'id' | 'name'> }) {
  const state = useItemLinkState();
  return (
    <Link
      to={itemPath(item.id)}
      state={state}
      className="text-base font-semibold break-words text-foreground hover:text-primary hover:underline"
    >
      {item.name}
    </Link>
  );
}
