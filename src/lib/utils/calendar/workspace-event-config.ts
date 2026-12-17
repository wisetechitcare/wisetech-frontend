import { PersonAudience, PersonDateKind } from "@/lib/constants/calendar/workspace-event-type";
import {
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
} from "@/constants/configurations-key";
import type { EventAppearance, WorkspaceEventConfig } from "./workspace-events";

/** One module of Calendar → Configure as it is stored. The `show…` flags are how the oldest rows say "enabled". */
export interface SavedEventSetting {
  enabled?: boolean;
  color?: string;
  icon?: string;
  showBirthdaysInternal?: boolean;
  showBirthdaysExternal?: boolean;
  showAnniversariesInternal?: boolean;
  showAnniversariesExternal?: boolean;
}

interface EventSetting {
  module: string;
  enabled: boolean;
  color: string;
  oldFlag?: Exclude<keyof SavedEventSetting, "enabled" | "color" | "icon">;
}

/** What each module falls back to while nobody has configured it. */
const PEOPLE_SETTINGS: Record<PersonDateKind, Record<PersonAudience, EventSetting>> = {
  [PersonDateKind.BIRTHDAY]: {
    [PersonAudience.ACTIVE]: { module: SHOW_BIRTHDAYS_INTERNAL, enabled: true, color: "#E91E63", oldFlag: "showBirthdaysInternal" },
    [PersonAudience.INACTIVE]: { module: SHOW_BIRTHDAYS_INTERNAL_INACTIVE, enabled: false, color: "#E91E63" },
    [PersonAudience.EXTERNAL]: { module: SHOW_BIRTHDAYS_EXTERNAL, enabled: false, color: "#0288d1", oldFlag: "showBirthdaysExternal" },
  },
  [PersonDateKind.ANNIVERSARY]: {
    [PersonAudience.ACTIVE]: { module: SHOW_ANNIVERSARIES_INTERNAL, enabled: true, color: "#9C27B0", oldFlag: "showAnniversariesInternal" },
    [PersonAudience.INACTIVE]: { module: SHOW_ANNIVERSARIES_INTERNAL_INACTIVE, enabled: false, color: "#9C27B0" },
    [PersonAudience.EXTERNAL]: { module: SHOW_ANNIVERSARIES_EXTERNAL, enabled: false, color: "#f57c00", oldFlag: "showAnniversariesExternal" },
  },
  [PersonDateKind.MARRIAGE]: {
    [PersonAudience.ACTIVE]: { module: SHOW_MARRIAGE_ANNIVERSARY_INTERNAL, enabled: true, color: "#E64980" },
    [PersonAudience.INACTIVE]: { module: SHOW_MARRIAGE_ANNIVERSARY_INTERNAL_INACTIVE, enabled: false, color: "#E64980" },
    [PersonAudience.EXTERNAL]: { module: SHOW_MARRIAGE_ANNIVERSARY_EXTERNAL, enabled: false, color: "#AE3EC9" },
  },
};

const SATURDAY: EventSetting = { module: SHOW_SATURDAY_ON_CALENDAR, enabled: false, color: "#FFB300" };
const SUNDAY: EventSetting = { module: SHOW_SUNDAY_ON_CALENDAR, enabled: false, color: "#F44336" };
const MEETINGS: EventSetting = { module: SHOW_MEETINGS_ON_CALENDAR, enabled: true, color: "#2196F3" };

/** Every module to fetch for {@link buildEventConfig}. */
export const EVENT_SETTING_MODULES = [
  ...Object.values(PEOPLE_SETTINGS).flatMap((audiences) => Object.values(audiences).map(({ module }) => module)),
  SATURDAY.module,
  SUNDAY.module,
  MEETINGS.module,
  SHOW_HOLIDAYS_ON_CALENDAR,
];

/** `saved` is keyed by module; `momentColors` is the company's own birthday and anniversary colour. */
export const buildEventConfig = (
  saved: Record<string, SavedEventSetting>,
  momentColors: { birthdaysColor?: string; anniversariesColor?: string } = {},
): WorkspaceEventConfig => {
  const appearanceOf = ({ module, enabled, color, oldFlag }: EventSetting, companyColor?: string): EventAppearance => {
    const setting = saved[module] ?? {};
    return {
      enabled: setting.enabled ?? (oldFlag && setting[oldFlag]) ?? enabled,
      color: setting.color || companyColor || color,
      icon: setting.icon,
    };
  };
  const audiencesOf = (kind: PersonDateKind, companyColor?: string) => ({
    [PersonAudience.ACTIVE]: appearanceOf(PEOPLE_SETTINGS[kind][PersonAudience.ACTIVE], companyColor),
    [PersonAudience.INACTIVE]: appearanceOf(PEOPLE_SETTINGS[kind][PersonAudience.INACTIVE]),
    [PersonAudience.EXTERNAL]: appearanceOf(PEOPLE_SETTINGS[kind][PersonAudience.EXTERNAL]),
  });
  const holidays = saved[SHOW_HOLIDAYS_ON_CALENDAR] ?? {};

  return {
    people: {
      [PersonDateKind.BIRTHDAY]: audiencesOf(PersonDateKind.BIRTHDAY, momentColors.birthdaysColor),
      [PersonDateKind.ANNIVERSARY]: audiencesOf(PersonDateKind.ANNIVERSARY, momentColors.anniversariesColor),
      [PersonDateKind.MARRIAGE]: audiencesOf(PersonDateKind.MARRIAGE),
    },
    saturday: appearanceOf(SATURDAY),
    sunday: appearanceOf(SUNDAY),
    meetings: appearanceOf(MEETINGS),
    holidays: { enabled: holidays.enabled ?? true, color: holidays.color, icon: holidays.icon },
  };
};
