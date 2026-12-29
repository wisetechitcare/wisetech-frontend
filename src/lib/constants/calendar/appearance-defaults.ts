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
  SHOW_ANNIVERSARIES_EXTERNAL,
  SHOW_ANNIVERSARIES_INTERNAL,
  SHOW_ANNIVERSARIES_INTERNAL_INACTIVE,
  SHOW_BIRTHDAYS_EXTERNAL,
  SHOW_BIRTHDAYS_INTERNAL,
  SHOW_BIRTHDAYS_INTERNAL_INACTIVE,
  SHOW_HOLIDAYS_ON_CALENDAR,
  SHOW_MARRIAGE_ANNIVERSARY_EXTERNAL,
  SHOW_MARRIAGE_ANNIVERSARY_INTERNAL,
  SHOW_MARRIAGE_ANNIVERSARY_INTERNAL_INACTIVE,
  SHOW_MEETINGS_ON_CALENDAR,
  SHOW_SATURDAY_ON_CALENDAR,
  SHOW_SUNDAY_ON_CALENDAR,
  SHOW_WEEKENDS_ON_CALENDAR,
} from "@/constants/configurations-key";
import {
  DEFAULT_HALF_COLORS,
  DEFAULT_HALF_LABELS,
  DEFAULT_MARK_ICONS,
  DEFAULT_MEETING_LOOKS,
  LegendMark,
  LIFECYCLE_DEFAULT_COLORS,
} from "@/lib/constants/meetings/meeting-colors";

/**
 * What a calendar appearance setting looks like until someone saves it. A setting offers only the
 * fields it has a default for, and only one with a default `enabled` can be hidden.
 */
export interface AppearanceDefaults {
  enabled?: boolean;
  color?: string;
  icon?: string;
  label?: string;
}

const BIRTHDAY_ICON = "lucide:cake";
const ANNIVERSARY_ICON = "lucide:award";
const MARRIAGE_ICON = "lucide:heart";
// Grey reads as inactive; the icon tells the events apart.
const FORMER_EMPLOYEE_COLOR = "#44546F";

/** Every module of Calendar → Configure and Meetings → Configure, for the screens and the calendars alike. */
export const APPEARANCE_DEFAULTS: Record<string, AppearanceDefaults> = {
  [SHOW_BIRTHDAYS_INTERNAL]: { enabled: true, color: "#AE4787", icon: BIRTHDAY_ICON },
  [SHOW_BIRTHDAYS_INTERNAL_INACTIVE]: { enabled: false, color: FORMER_EMPLOYEE_COLOR, icon: BIRTHDAY_ICON },
  [SHOW_BIRTHDAYS_EXTERNAL]: { enabled: false, color: "#0E7490", icon: "lucide:gift" },
  [SHOW_ANNIVERSARIES_INTERNAL]: { enabled: true, color: "#6E5DC6", icon: "lucide:medal" },
  [SHOW_ANNIVERSARIES_INTERNAL_INACTIVE]: { enabled: false, color: FORMER_EMPLOYEE_COLOR, icon: ANNIVERSARY_ICON },
  [SHOW_ANNIVERSARIES_EXTERNAL]: { enabled: false, color: "#8C6A00", icon: ANNIVERSARY_ICON },
  [SHOW_MARRIAGE_ANNIVERSARY_INTERNAL]: { enabled: true, color: "#C9372C", icon: MARRIAGE_ICON },
  [SHOW_MARRIAGE_ANNIVERSARY_INTERNAL_INACTIVE]: { enabled: false, color: FORMER_EMPLOYEE_COLOR, icon: MARRIAGE_ICON },
  [SHOW_MARRIAGE_ANNIVERSARY_EXTERNAL]: { enabled: false, color: "#4D7C0F", icon: MARRIAGE_ICON },
  [SHOW_WEEKENDS_ON_CALENDAR]: { enabled: false, icon: "lucide:tent-tree" },
  [SHOW_HOLIDAYS_ON_CALENDAR]: { enabled: true, color: "#1E3A8A", icon: "lucide:party-popper" },
  [SHOW_MEETINGS_ON_CALENDAR]: { enabled: true, color: "#0C66E4", icon: "lucide:video" },

  [MEETING_KIND_PROJECT]: DEFAULT_MEETING_LOOKS.PROJECT,
  [MEETING_KIND_GENERAL]: DEFAULT_MEETING_LOOKS.GENERAL,
  [MEETING_KIND_SITE_VISIT]: DEFAULT_MEETING_LOOKS.SITE_VISIT,
  [MEETING_KIND_CANCELLED]: DEFAULT_MEETING_LOOKS[LegendMark.CANCELLED],
  [MEETING_HALF_FREE_COLOR]: { color: DEFAULT_HALF_COLORS.free },
  [MEETING_HALF_AM]: { color: DEFAULT_HALF_COLORS.am, icon: DEFAULT_MARK_ICONS.am, label: DEFAULT_HALF_LABELS.am },
  [MEETING_HALF_PM]: { color: DEFAULT_HALF_COLORS.pm, icon: DEFAULT_MARK_ICONS.pm, label: DEFAULT_HALF_LABELS.pm },
  [MEETING_STATUS_CANCELLED]: { color: LIFECYCLE_DEFAULT_COLORS.cancelled },
  [MEETING_STATUS_AWAITING]: { color: LIFECYCLE_DEFAULT_COLORS.awaiting },
  [MEETING_STATUS_HELD]: { color: LIFECYCLE_DEFAULT_COLORS.held },
  [MEETING_STATUS_NOT_APPLICABLE]: { color: LIFECYCLE_DEFAULT_COLORS.notApplicable },
  [MEETING_TIMESHEET_FILLED]: { color: LIFECYCLE_DEFAULT_COLORS.filled, icon: DEFAULT_MARK_ICONS.filled },
  [MEETING_TIMESHEET_PENDING]: { color: LIFECYCLE_DEFAULT_COLORS.pending, icon: DEFAULT_MARK_ICONS.pending },
};

/** A setting that replaced others follows their saved switch until it is saved itself. */
export const REPLACED_MODULES: Partial<Record<string, string[]>> = {
  [SHOW_WEEKENDS_ON_CALENDAR]: [SHOW_SATURDAY_ON_CALENDAR, SHOW_SUNDAY_ON_CALENDAR],
};
