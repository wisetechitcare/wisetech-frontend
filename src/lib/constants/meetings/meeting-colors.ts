import type { MeetingKind } from "@/lib/utils/meetings/meeting-types";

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
  held: "#15803D",
  filled: "#0F766E",
  pending: "#BE123C",
  notApplicable: "#94A3B8",
};

export type LifecycleColors = typeof LIFECYCLE_DEFAULT_COLORS;

/** The legend entries that are not a kind of meeting. Also the key of a cancelled meeting's look. */
export enum LegendMark {
  CANCELLED = "CANCELLED",
  AM = "AM",
  PM = "PM",
  TIMESHEETS_FILLED = "TIMESHEETS_FILLED",
  TIMESHEETS_PENDING = "TIMESHEETS_PENDING",
}

/** A saved icon (`DynamicIcon` draws it) for each mark a day of the meetings calendar can carry. */
export interface MarkIcons {
  am: string;
  pm: string;
  filled: string;
  pending: string;
}

export const DEFAULT_MARK_ICONS: MarkIcons = {
  am: "lucide:sun",
  pm: "lucide:sunset",
  filled: "lucide:clock-check",
  pending: "lucide:clock-alert",
};

export interface MeetingLook {
  color: string;
  icon: string;
}

export type MeetingLookKey = MeetingKind | LegendMark.CANCELLED;
export type MeetingLooks = Record<MeetingLookKey, MeetingLook>;

/** The kit's strong blue, purple, amber and slate: the colours the meeting kinds had before they could be configured. */
export const DEFAULT_MEETING_LOOKS: MeetingLooks = {
  PROJECT: { color: "#1E508B", icon: "lucide:briefcase" },
  GENERAL: { color: "#563F8A", icon: "lucide:users" },
  SITE_VISIT: { color: "#764200", icon: "lucide:map-pin" },
  [LegendMark.CANCELLED]: { color: "#48515C", icon: "lucide:circle-x" },
};
