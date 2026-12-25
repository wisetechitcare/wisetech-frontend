import { LeadValueType } from "@/lib/constants/leads/lead-value-type";

/** How the target charts name and colour each value. */
export const LEAD_VALUES: Record<LeadValueType, { label: string; tone: string; targetLabel: string }> = {
  [LeadValueType.INQUIRY]: { label: "Inquiries", tone: "#2563EB", targetLabel: "Inquiry" },
  [LeadValueType.RECEIVED]: { label: "Received", tone: "#10B981", targetLabel: "Received" },
};

export const LEAD_VALUE_OPTIONS = [
  { value: LeadValueType.INQUIRY, label: "Inquiry Value" },
  { value: LeadValueType.RECEIVED, label: "Received Value" },
];

/** The target charts run January to December, as the targets are saved. */
export const getCalendarYear = (year: number) => ({ startDate: `${year}-01-01`, endDate: `${year}-12-31` });
