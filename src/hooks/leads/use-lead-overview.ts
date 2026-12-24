import { useQuery } from "@tanstack/react-query";

import type { LocationAnalytics } from "@/app/pages/employee/leads/overview/commonComponents/LeadByLocationChart";
import { queryKeys } from "@/lib/queryKeys";
import type { LeadStatus } from "@/models/leads";
import {
  getAllLeadStatus,
  getLeadsByCancellationReasonAnalytics,
  getLeadsByDirectSourceAnalytics,
  getLeadsByLocationAnalytics,
  getLeadsByProjectCategoryAnalytics,
  getLeadsByReferralSourceAnalytics,
  getLeadsByServiceAnalytics,
  getLeadsBySourceAnalytics,
  getLeadsByStatusAnalytics,
  getLeadsBySubcategoryAnalytics,
} from "@/services/lead";
import type { PeriodWireParams } from "@/utils/periodRange";

interface LeadOverviewData {
  statuses: object[];
  services: { service: string | null; serviceId: string }[];
  categories: { category: string | null; categoryId: string }[];
  subcategories: { subcategory: string | null; subcategoryId: string }[];
  directSources: object[];
  referrals: { leadsData?: { id: string; name: string }[] }[];
  sources: object[];
  locations: LocationAnalytics[];
  cancellationReasons: object[];
}

/** Leads and their statuses also change on screens that don't invalidate these keys, so every visit refetches. */
const ALWAYS_STALE = 0;

export const useLeadOverview = (period: PeriodWireParams) =>
  useQuery<LeadOverviewData>({
    queryKey: queryKeys.leads.list({ view: "overview", ...period }),
    queryFn: async () => {
      const range = [period.startDate, period.endDate] as const;
      const [
        statuses,
        services,
        categories,
        subcategories,
        directSources,
        referrals,
        sources,
        locations,
        cancellationReasons,
      ] = await Promise.all([
        getLeadsByStatusAnalytics(...range),
        getLeadsByServiceAnalytics(...range),
        getLeadsByProjectCategoryAnalytics(...range, ""),
        getLeadsBySubcategoryAnalytics(...range),
        getLeadsByDirectSourceAnalytics(...range),
        getLeadsByReferralSourceAnalytics(...range),
        getLeadsBySourceAnalytics(...range),
        getLeadsByLocationAnalytics(...range),
        getLeadsByCancellationReasonAnalytics(...range),
      ]);
      return {
        statuses: statuses?.data ?? [],
        services: services?.data ?? [],
        categories: categories?.data ?? [],
        subcategories: subcategories?.data ?? [],
        directSources: directSources?.data ?? [],
        referrals: referrals?.data ?? [],
        sources: sources?.data ?? [],
        locations: locations?.data ?? [],
        cancellationReasons: cancellationReasons?.data ?? [],
      };
    },
    staleTime: ALWAYS_STALE,
  });

export const useLeadStatuses = () =>
  useQuery<{ leadStatuses: LeadStatus[] }>({
    queryKey: queryKeys.masters.leadStatuses(),
    queryFn: () => getAllLeadStatus(),
    staleTime: ALWAYS_STALE,
  });
