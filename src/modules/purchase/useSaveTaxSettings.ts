import { useQueryClient } from '@tanstack/react-query';

import { readSettingsFailure } from './save-failure';
import { PURCHASE_LISTS_KEY } from './usePurchaseLists';
import { toast } from '@/ds/ui/sonner';
import { saveTaxSettings, type PurchaseLists, type TaxSettingsBody } from '@/services/purchase';

/** Saves the company's tax settings and says how it went. True when they were saved. */
export function useSaveTaxSettings() {
  const queryClient = useQueryClient();
  return async ({ taxTreatments, gstRates }: TaxSettingsBody, success: string) => {
    let message = '';
    let isError = true;
    try {
      const saved = await saveTaxSettings({ taxTreatments, gstRates });
      // A read already on its way would bring the old ones back.
      await queryClient.cancelQueries({ queryKey: PURCHASE_LISTS_KEY });
      queryClient.setQueryData<PurchaseLists>(PURCHASE_LISTS_KEY, (lists) => lists && { ...lists, ...saved });
      void queryClient.invalidateQueries({ queryKey: PURCHASE_LISTS_KEY });
      message = success;
      isError = false;
    } catch (error) {
      message = readSettingsFailure(error);
    } finally {
      if (!isError) toast.success(message);
      else if (message) toast.error(message);
    }
    return !isError;
  };
}
