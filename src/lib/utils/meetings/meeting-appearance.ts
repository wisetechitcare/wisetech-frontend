import {
  MEETING_HALF_AM,
  MEETING_HALF_FREE_COLOR,
  MEETING_HALF_PM,
  MEETING_KIND_CANCELLED,
  MEETING_KIND_GENERAL,
  MEETING_KIND_PROJECT,
  MEETING_KIND_SITE_VISIT,
  MEETING_STATUS_AWAITING,
  MEETING_STATUS_CANCELLED,
  MEETING_STATUS_HELD,
  MEETING_STATUS_NOT_APPLICABLE,
  MEETING_TIMESHEET_FILLED,
  MEETING_TIMESHEET_PENDING,
} from "@/constants/configurations-key";
import {
  type HalfColors,
  type HalfLabels,
  LegendMark,
  type LifecycleColors,
  type MarkIcons,
  type MeetingLooks,
} from "@/lib/constants/meetings/meeting-colors";
import { resolveAppearance, type SavedAppearance } from "@/lib/utils/calendar/appearance-setting";

export interface MeetingAppearance {
  halfColors: HalfColors;
  halfLabels: HalfLabels;
  stateColors: LifecycleColors;
  markIcons: MarkIcons;
  looks: MeetingLooks;
}

/** Every module of Meetings → Configure that the meetings calendar draws. */
export const MEETING_APPEARANCE_MODULES = [
  MEETING_HALF_FREE_COLOR, MEETING_HALF_AM, MEETING_HALF_PM, MEETING_STATUS_CANCELLED, MEETING_STATUS_AWAITING,
  MEETING_STATUS_HELD, MEETING_TIMESHEET_FILLED, MEETING_TIMESHEET_PENDING, MEETING_KIND_PROJECT, MEETING_KIND_GENERAL,
  MEETING_KIND_SITE_VISIT, MEETING_KIND_CANCELLED, MEETING_STATUS_NOT_APPLICABLE,
];

/** `saved` is keyed by module; anything not saved takes its default. */
export const buildMeetingAppearance = (saved: Record<string, SavedAppearance>): MeetingAppearance => {
  const of = (module: string) => resolveAppearance(module, saved);
  const am = of(MEETING_HALF_AM);
  const pm = of(MEETING_HALF_PM);
  const filled = of(MEETING_TIMESHEET_FILLED);
  const pending = of(MEETING_TIMESHEET_PENDING);
  const lookOf = (module: string) => {
    const { color, icon } = of(module);
    return { color, icon };
  };
  return {
    halfColors: { free: of(MEETING_HALF_FREE_COLOR).color, am: am.color, pm: pm.color },
    halfLabels: { am: am.label, pm: pm.label },
    stateColors: {
      cancelled: of(MEETING_STATUS_CANCELLED).color,
      awaiting: of(MEETING_STATUS_AWAITING).color,
      held: of(MEETING_STATUS_HELD).color,
      filled: filled.color,
      pending: pending.color,
      notApplicable: of(MEETING_STATUS_NOT_APPLICABLE).color,
    },
    markIcons: { am: am.icon, pm: pm.icon, filled: filled.icon, pending: pending.icon },
    looks: {
      PROJECT: lookOf(MEETING_KIND_PROJECT),
      GENERAL: lookOf(MEETING_KIND_GENERAL),
      SITE_VISIT: lookOf(MEETING_KIND_SITE_VISIT),
      [LegendMark.CANCELLED]: lookOf(MEETING_KIND_CANCELLED),
    },
  };
};

export const DEFAULT_MEETING_APPEARANCE = buildMeetingAppearance({});
