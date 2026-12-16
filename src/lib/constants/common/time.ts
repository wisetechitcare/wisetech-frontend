import { HourCycle } from "@/ds/lib/iso-time";
import type { TimeFormat } from "@utils/timeFormat";

export const HOUR_CYCLE_BY_TIME_FORMAT: Record<TimeFormat, HourCycle> = {
  "12h": HourCycle.TWELVE,
  "24h": HourCycle.TWENTY_FOUR,
};

export const CLOCK_FORMAT: Record<HourCycle, string> = {
  [HourCycle.TWELVE]: "h:mm A",
  [HourCycle.TWENTY_FOUR]: "HH:mm",
};
