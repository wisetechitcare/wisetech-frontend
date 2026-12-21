import { useEffect, useState } from "react";

import {
  DEFAULT_HALF_COLORS, DEFAULT_HALF_LABELS, type HalfColors, type HalfLabels, LIFECYCLE_DEFAULT_COLORS, type LifecycleColors,
} from "@/lib/constants/meetings/meeting-colors";
import {
  MEETING_HALF_AM, MEETING_HALF_FREE_COLOR, MEETING_HALF_PM, MEETING_STATUS_AWAITING, MEETING_STATUS_CANCELLED,
  MEETING_STATUS_HELD, MEETING_STATUS_NOT_APPLICABLE, MEETING_TIMESHEET_FILLED, MEETING_TIMESHEET_PENDING,
} from "@/constants/configurations-key";
import { fetchConfiguration } from "@/services/company";
import { safeJsonParse } from "@/utils/safeJson";

interface MeetingAppearance {
  halfColors: HalfColors;
  halfLabels: HalfLabels;
  stateColors: LifecycleColors;
}

interface SavedSetting {
  enabled?: boolean;
  color?: string;
  label?: string;
}

const SETTING_KEYS = [
  MEETING_HALF_FREE_COLOR, MEETING_HALF_AM, MEETING_HALF_PM, MEETING_STATUS_CANCELLED, MEETING_STATUS_AWAITING,
  MEETING_STATUS_HELD, MEETING_TIMESHEET_FILLED, MEETING_TIMESHEET_PENDING, MEETING_STATUS_NOT_APPLICABLE,
];

/** A setting nobody has saved yet answers 400, which is not an error here. */
const readSetting = async (key: string): Promise<SavedSetting> => {
  const response = await fetchConfiguration(key).catch(() => null);
  return safeJsonParse(response?.data?.configuration?.configuration);
};

const colorOf = ({ enabled, color }: SavedSetting, fallback: string) => (enabled !== false && color) || fallback;
const labelOf = ({ label }: SavedSetting, fallback: string) => String(label ?? "").trim() || fallback;

/** The colours and half-day names from Meetings → Configure, or the built-in ones. */
export const useMeetingAppearance = (): MeetingAppearance => {
  const [appearance, setAppearance] = useState<MeetingAppearance>({
    halfColors: DEFAULT_HALF_COLORS,
    halfLabels: DEFAULT_HALF_LABELS,
    stateColors: LIFECYCLE_DEFAULT_COLORS,
  });

  useEffect(() => {
    let isStale = false;
    void Promise.all(SETTING_KEYS.map(readSetting)).then(([free, am, pm, cancelled, awaiting, held, filled, pending, notApplicable]) => {
      if (isStale) return;
      setAppearance({
        halfColors: {
          free: colorOf(free, DEFAULT_HALF_COLORS.free),
          am: colorOf(am, DEFAULT_HALF_COLORS.am),
          pm: colorOf(pm, DEFAULT_HALF_COLORS.pm),
        },
        halfLabels: { am: labelOf(am, DEFAULT_HALF_LABELS.am), pm: labelOf(pm, DEFAULT_HALF_LABELS.pm) },
        stateColors: {
          cancelled: colorOf(cancelled, LIFECYCLE_DEFAULT_COLORS.cancelled),
          awaiting: colorOf(awaiting, LIFECYCLE_DEFAULT_COLORS.awaiting),
          held: colorOf(held, LIFECYCLE_DEFAULT_COLORS.held),
          filled: colorOf(filled, LIFECYCLE_DEFAULT_COLORS.filled),
          pending: colorOf(pending, LIFECYCLE_DEFAULT_COLORS.pending),
          notApplicable: colorOf(notApplicable, LIFECYCLE_DEFAULT_COLORS.notApplicable),
        },
      });
    });
    return () => {
      isStale = true;
    };
  }, []);

  return appearance;
};
