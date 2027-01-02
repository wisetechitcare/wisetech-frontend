import CheckboxField from '@/components/form/checkbox-field/CheckboxField';

import type { LinkedCategory, useSupplierSearch } from './usePurchaseLists';

interface SupplierScopeProps {
  scope: ReturnType<typeof useSupplierSearch>['scope'];
  /** The item's, the closest first. */
  categories: LinkedCategory[];
}

export const NO_LINKED_MATCH = 'No linked company matches. Untick the box below to search all.';

/** Under a supplier search: which companies it offers, and the way to the rest. */
export default function SupplierScope({ scope: { linked, isUnlinked, isWide, setIsWide }, categories }: SupplierScopeProps) {
  if (linked) {
    return (
      <CheckboxField
        label={`Only companies linked to ${linked.name}`}
        checked={!isWide}
        onCheckedChange={(checked) => setIsWide(!checked)}
      />
    );
  }
  if (!isUnlinked) return null;
  return (
    <p className="m-0 text-sm text-muted-foreground">
      No company is linked to {categories.map(({ name }) => name).join(' or ')} yet, so all are shown.
    </p>
  );
}
