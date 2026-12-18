import dayjs from 'dayjs';
import updateLocale from 'dayjs/plugin/updateLocale';
import localeData from 'dayjs/plugin/localeData';

export const APP_WEEK_START = 1 as const;

let configured = false;

export function configureWeekStart(): void {
  if (configured) return;
  configured = true;

  dayjs.extend(updateLocale);
  dayjs.extend(localeData);
  dayjs.updateLocale('en', { weekStart: APP_WEEK_START });
}
