import { useEffect, useState } from "react";

import {
  buildMeetingAppearance,
  DEFAULT_MEETING_APPEARANCE,
  MEETING_APPEARANCE_MODULES,
  type MeetingAppearance,
} from "@/lib/utils/meetings/meeting-appearance";
import { fetchConfiguration } from "@/services/company";
import { safeJsonParse } from "@/utils/safeJson";

/** A setting nobody has saved yet answers 400, which is not an error here. */
const readSetting = async (module: string) => {
  const response = await fetchConfiguration(module).catch(() => null);
  return [module, safeJsonParse(response?.data?.configuration?.configuration)] as const;
};

/** The colours, icons and half-day names from Meetings → Configure, or the built-in ones. */
export const useMeetingAppearance = (): MeetingAppearance => {
  const [appearance, setAppearance] = useState<MeetingAppearance>(DEFAULT_MEETING_APPEARANCE);

  useEffect(() => {
    let isStale = false;
    void Promise.all(MEETING_APPEARANCE_MODULES.map(readSetting)).then((rows) => {
      if (!isStale) setAppearance(buildMeetingAppearance(Object.fromEntries(rows)));
    });
    return () => {
      isStale = true;
    };
  }, []);

  return appearance;
};
