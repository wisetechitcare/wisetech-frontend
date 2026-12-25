import { Link, useLocation } from 'react-router-dom';

import type { ItemRow } from '@/services/purchase';

export const ITEMS_PATH = '/purchase/items';
export const itemPath = (id: string) => `${ITEMS_PATH}/${id}`;

/** The item's name, opening its own page. That page's Back returns to the list as it was searched here. */
export default function ItemLink({ item }: { item: Pick<ItemRow, 'id' | 'name'> }) {
  const { search } = useLocation();
  return (
    <Link
      to={itemPath(item.id)}
      state={{ listSearch: search }}
      className="text-base font-semibold break-words text-foreground hover:text-primary hover:underline"
    >
      {item.name}
    </Link>
  );
}
