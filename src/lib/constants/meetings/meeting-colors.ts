import type { MeetingKind } from "@app/pages/employee/meetingTypes";
import type { HueTone } from "@/ds/lib/tone";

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
