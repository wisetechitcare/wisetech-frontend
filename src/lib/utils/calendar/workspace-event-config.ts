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
  SHOW_WEEKENDS_ON_CALENDAR,
} from "@/constants/configurations-key";
import { modulesToRead, resolveAppearance, type SavedAppearance } from "./appearance-setting";
import type { EventAppearance, WorkspaceEventConfig } from "./workspace-events";

const PEOPLE_MODULES: Record<PersonDateKind, Record<PersonAudience, string>> = {
  [PersonDateKind.BIRTHDAY]: {
    [PersonAudience.ACTIVE]: SHOW_BIRTHDAYS_INTERNAL,
    [PersonAudience.INACTIVE]: SHOW_BIRTHDAYS_INTERNAL_INACTIVE,
    [PersonAudience.EXTERNAL]: SHOW_BIRTHDAYS_EXTERNAL,
  },
  [PersonDateKind.ANNIVERSARY]: {
    [PersonAudience.ACTIVE]: SHOW_ANNIVERSARIES_INTERNAL,
    [PersonAudience.INACTIVE]: SHOW_ANNIVERSARIES_INTERNAL_INACTIVE,
    [PersonAudience.EXTERNAL]: SHOW_ANNIVERSARIES_EXTERNAL,
  },
  [PersonDateKind.MARRIAGE]: {
    [PersonAudience.ACTIVE]: SHOW_MARRIAGE_ANNIVERSARY_INTERNAL,
    [PersonAudience.INACTIVE]: SHOW_MARRIAGE_ANNIVERSARY_INTERNAL_INACTIVE,
    [PersonAudience.EXTERNAL]: SHOW_MARRIAGE_ANNIVERSARY_EXTERNAL,
  },
};

/** Every module to fetch for {@link buildEventConfig}. */
export const EVENT_SETTING_MODULES = modulesToRead([
  ...Object.values(PEOPLE_MODULES).flatMap((audiences) => Object.values(audiences)),
  SHOW_WEEKENDS_ON_CALENDAR,
  SHOW_MEETINGS_ON_CALENDAR,
  SHOW_HOLIDAYS_ON_CALENDAR,
]);

/** `saved` is keyed by module; colours and icons follow Calendar → Configure only. */
export const buildEventConfig = (saved: Record<string, SavedAppearance>): WorkspaceEventConfig => {
  const appearanceOf = (module: string): EventAppearance => {
    const { enabled, color, icon } = resolveAppearance(module, saved);
    return { enabled, color: saved[module]?.color || color, icon };
  };
  const audiencesOf = (kind: PersonDateKind) => ({
    [PersonAudience.ACTIVE]: appearanceOf(PEOPLE_MODULES[kind][PersonAudience.ACTIVE]),
    [PersonAudience.INACTIVE]: appearanceOf(PEOPLE_MODULES[kind][PersonAudience.INACTIVE]),
    [PersonAudience.EXTERNAL]: appearanceOf(PEOPLE_MODULES[kind][PersonAudience.EXTERNAL]),
  });
  const weekends = resolveAppearance(SHOW_WEEKENDS_ON_CALENDAR, saved);
  const holidays = resolveAppearance(SHOW_HOLIDAYS_ON_CALENDAR, saved);

  return {
    people: {
      [PersonDateKind.BIRTHDAY]: audiencesOf(PersonDateKind.BIRTHDAY),
      [PersonDateKind.ANNIVERSARY]: audiencesOf(PersonDateKind.ANNIVERSARY),
      [PersonDateKind.MARRIAGE]: audiencesOf(PersonDateKind.MARRIAGE),
    },
    weekends: { enabled: weekends.enabled, icon: weekends.icon },
    meetings: appearanceOf(SHOW_MEETINGS_ON_CALENDAR),
    holidays: { enabled: holidays.enabled, color: holidays.color, icon: holidays.icon },
  };
};
