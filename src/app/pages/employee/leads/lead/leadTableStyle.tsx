import React from "react";
import { StatusPill } from "@app/modules/common/components/ui/chips";
import { NOT_AVAILABLE } from "@app/modules/common/components/table/columns";

/**
 * How a lead looks in a table. Shared by Leads Management and the Lead Reference tab
 * (Company and Contact), so a lead reads the same wherever it is listed — the two had
 * drifted into different pills, row heights and date formats.
 */

type Status = { name?: string; color?: string | null } | null | undefined;

/** A lead status as the kit Badge (via the StatusPill adapter); "N/A" when the lead has none. */
export const LeadStatusPill: React.FC<{ status: Status }> = ({ status }) =>
  status?.name ? <StatusPill label={status.name} color={status.color} /> : <>{NOT_AVAILABLE}</>;

/** Leads created before organizations existed have none. */
export const UNASSIGNED_ORG_LABEL = "Unassigned";
