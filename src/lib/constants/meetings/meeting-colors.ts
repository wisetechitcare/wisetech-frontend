import type { MeetingKind } from "@app/pages/employee/meetingTypes";
import type { HueTone } from "@/ds/lib/tone";
import { MeetingStatus } from "@/lib/utils/meetings/meeting-row";

export interface HalfColors {
  free: string;
  am: string;
  pm: string;
}

export interface HalfLabels {
  am: string;
  pm: string;
}

export const DEFAULT_HALF_COLORS: HalfColors = { free: "#F8FAFC", am: "#1E3A8A", pm: "#B45309" };
export const DEFAULT_HALF_LABELS: HalfLabels = { am: "AM", pm: "PM" };

export const LIFECYCLE_DEFAULT_COLORS = {
  cancelled: "#DC2626",
  awaiting: "#D97706",
  filled: "#0F766E",
  pending: "#BE123C",
};

export type LifecycleColors = typeof LIFECYCLE_DEFAULT_COLORS;

export const MEETING_KIND_TONES: Record<MeetingKind, HueTone> = { PROJECT: "blue", GENERAL: "purple", SITE_VISIT: "amber" };

type StatusBadgeVariant = "success" | "warning" | "danger" | "info" | "brand" | "neutral";

/** The same Badge colours the Agenda page gives each stage. */
export const MEETING_STATUS_META: Record<MeetingStatus, { label: string; variant: StatusBadgeVariant }> = {
  [MeetingStatus.TIME_PENDING]: { label: "Log time pending", variant: "warning" },
  [MeetingStatus.AGENDA_PENDING]: { label: "Agenda pending", variant: "warning" },
  [MeetingStatus.MOM_PENDING]: { label: "MoM pending", variant: "danger" },
  [MeetingStatus.TASKS_PENDING]: { label: "Tasks pending", variant: "brand" },
  [MeetingStatus.TASKS_ASSIGNED]: { label: "Task assigned", variant: "success" },
  [MeetingStatus.SCHEDULED]: { label: "Scheduled", variant: "info" },
  [MeetingStatus.COMPLETED]: { label: "Completed", variant: "success" },
  [MeetingStatus.CANCELLED]: { label: "Cancelled", variant: "neutral" },
};
