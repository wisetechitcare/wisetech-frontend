import React from "react";
import { Badge } from "@/ds/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip";
import type { BillingTrackerRow } from "@services/billingTrackers";
import { BillingStatusBadge } from "../components";

/**
 * The Billing Tracker's Bill Stage. Read-only: it follows the project's proformas and tax invoices
 * (`syncBillStageFromDocument` on the server). Wording and colour come from Billing → Configure
 * via the shared kit BillingStatusBadge.
 */
export const TrackerStatusCell: React.FC<{ row: BillingTrackerRow }> = ({ row }) => (
  <Tooltip>
    {/* `w-fit mx-auto` centres the chip in the cell and `leading-none` keeps the row's height to the
        chip itself. The kit Tooltip is render-composed, so the span IS the trigger. */}
    <TooltipTrigger render={<span className="mx-auto block w-fit leading-none" />}>
      {row.status ? (
        <BillingStatusBadge status={row.status} />
      ) : (
        <Badge variant="neutral" dot className="h-5 text-[0.7rem]">Not billed</Badge>
      )}
    </TooltipTrigger>
    <TooltipContent>Follows this project&apos;s latest proforma / tax invoice.</TooltipContent>
  </Tooltip>
);
