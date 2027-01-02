import { useNavigate } from 'react-router-dom';

import ItemTable from './ItemTable';

import { itemPath, useItemLinkState } from './ItemLink';
import { usePurchaseRealtime } from './usePurchaseRealtime';

/** A company's Products tab: every item it is a supplier of. They are changed on their own pages. */
export default function CompanyProducts({ companyId }: { companyId: string }) {
  const navigate = useNavigate();
  const state = useItemLinkState();
  usePurchaseRealtime();
  return <ItemTable supplierId={companyId} onOpen={({ id }) => navigate(itemPath(id), { state })} />;
}
