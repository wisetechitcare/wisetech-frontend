import { expect, test } from "vitest";

import { buildMeetingAppearance, DEFAULT_MEETING_APPEARANCE } from "./meeting-appearance";

import {
  MEETING_HALF_AM,
  MEETING_KIND_SITE_VISIT,
  MEETING_STATUS_HELD,
  MEETING_TIMESHEET_PENDING,
} from "@/constants/configurations-key";
import { DEFAULT_MEETING_LOOKS, LIFECYCLE_DEFAULT_COLORS } from "@/lib/constants/meetings/meeting-colors";

test("each saved setting lands on its own mark, and the rest keep their defaults", () => {
  const appearance = buildMeetingAppearance({
    [MEETING_HALF_AM]: { color: "#111111", label: " Morning " },
    [MEETING_KIND_SITE_VISIT]: { color: "#222222", icon: "lucide:hard-hat" },
    [MEETING_TIMESHEET_PENDING]: { icon: "lucide:hourglass" },
  });

  expect(appearance.halfColors).toEqual({ ...DEFAULT_MEETING_APPEARANCE.halfColors, am: "#111111" });
  expect(appearance.halfLabels).toEqual({ ...DEFAULT_MEETING_APPEARANCE.halfLabels, am: "Morning" });
  expect(appearance.looks).toEqual({ ...DEFAULT_MEETING_LOOKS, SITE_VISIT: { color: "#222222", icon: "lucide:hard-hat" } });
  expect(appearance.markIcons).toEqual({ ...DEFAULT_MEETING_APPEARANCE.markIcons, pending: "lucide:hourglass" });
  expect(appearance.stateColors).toEqual(LIFECYCLE_DEFAULT_COLORS);
});

test("a colour switched off on the old form draws its default", () => {
  const { stateColors } = buildMeetingAppearance({ [MEETING_STATUS_HELD]: { enabled: false, color: "#333333" } });

  expect(stateColors.held).toBe(LIFECYCLE_DEFAULT_COLORS.held);
});
