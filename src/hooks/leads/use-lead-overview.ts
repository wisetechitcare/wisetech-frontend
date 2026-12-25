import { useQuery } from "@tanstack/react-query";

import type { LocationAnalytics } from "@/app/pages/employee/leads/overview/commonComponents/LeadByLocationChart";
import { LeadValueType } from "@/lib/constants/leads/lead-value-type";
import { queryKeys } from "@/lib/queryKeys";
import type { LeadTrendMonth } from "@/lib/utils/leads/lead-trend";
import type { LeadStatus } from "@/models/leads";
import {
  getAllLeadStatus,
  getDailyMonthlyRunRate,
  getLeadsByCancellationReasonAnalytics,
  getLeadsByDirectSourceAnalytics,
  getLeadsByLocationAnalytics,
  getLeadsByProjectCategoryAnalytics,
  getLeadsByReferralSourceAnalytics,
  getLeadsByServiceAnalytics,
  getLeadsBySourceAnalytics,
  getLeadsByStatusAnalytics,
  getLeadsBySubcategoryAnalytics,
  getMonthlyLeadAnalytics,
  getMonthlyTargets,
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

/** A month of the monthly analytics. Amounts can arrive as text. */
interface LeadMonth extends LeadTrendMonth {
  inquiryValue?: number | string;
  receivedValue?: number | string;
  inquiryCount?: number;
  receivedCount?: number;
  receivedTarget?: number | string;
}

interface DailyLeadProgress {
  data: { day: string; inquiry: number; received: number; inquiryCount: number; receivedCount: number }[];
  monthlyTargetInquiry?: number;
  monthlyTargetReceived?: number;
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

export const useMonthlyLeads = ({ startDate, endDate }: PeriodWireParams) =>
  useQuery<LeadMonth[]>({
    queryKey: queryKeys.leads.list({ view: "monthly", startDate, endDate }),
    queryFn: async () => (await getMonthlyLeadAnalytics(startDate, endDate))?.data ?? [],
    staleTime: ALWAYS_STALE,
  });

/** `month` counts from 1. */
export const useDailyLeadProgress = (year: number, month: number) =>
  useQuery<DailyLeadProgress>({
    queryKey: queryKeys.leads.list({ view: "daily-progress", year, month }),
    queryFn: async () => (await getDailyMonthlyRunRate(year, month)) ?? { data: [] },
    staleTime: ALWAYS_STALE,
  });

/** The year's twelve monthly targets, January first. */
export const useMonthlyLeadTargets = (year: number, type: LeadValueType) =>
  useQuery<number[]>({
    queryKey: queryKeys.leads.list({ view: "targets", year, type }),
    queryFn: async () => {
      const saved: { month: number; targetAmount: number | string }[] = await getMonthlyTargets(year, type);
      return Array.from({ length: 12 }, (_, month) =>
        Number(saved.find((target) => target.month === month)?.targetAmount ?? 0),
      );
    },
    staleTime: ALWAYS_STALE,
  });
