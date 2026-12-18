// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";

import { useMeetingActions } from "./use-meeting-actions";
import { confirmMeetingDeletion } from "@/components/meetings/ConfirmMeetingDeletion";
import type { MeetingRow } from "@/lib/utils/meetings/meeting-row";
import { deleteMeeting, setMeetingCancelled, updateMeeting } from "@/services/employee";
import { errorConfirmation, successConfirmation } from "@/utils/modal";

const ask = vi.hoisted(() => vi.fn());

vi.mock("@/components/meetings/SeriesScope", () => ({ useSeriesScope: () => ({ ask, dialog: null }) }));
vi.mock("@/components/meetings/ConfirmMeetingDeletion", () => ({ confirmMeetingDeletion: vi.fn() }));
vi.mock("@/app/modules/common/components/ui/dialogStore", () => ({ showDialog: vi.fn() }));
vi.mock("@/utils/modal", () => ({ errorConfirmation: vi.fn(), successConfirmation: vi.fn() }));
vi.mock("@/services/employee", () => ({ deleteMeeting: vi.fn(), setMeetingCancelled: vi.fn(), updateMeeting: vi.fn() }));

const HYBRID = { id: "m1", title: "Review", isOnline: true, meetingMode: "HYBRID", meetingLink: "link", location: "Pune" } as MeetingRow;
const NEXT = { startDate: "2026-12-17T04:30:00.000Z", endDate: "2026-12-17T05:30:00.000Z" };

const setup = () => {
  const onChanged = vi.fn();
  const { result } = renderHook(() => useMeetingActions({ employeeId: "me", cancelMessage: "", onChanged }));
  return { actions: result.current, onChanged };
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("useMeetingActions", () => {
  test("a moved hybrid meeting stays hybrid, and the list reloads", async () => {
    vi.mocked(updateMeeting).mockResolvedValue({ hasError: false });
    const { actions, onChanged } = setup();

    await actions.reschedule(HYBRID, NEXT);

    expect(updateMeeting).toHaveBeenCalledWith(
      "m1", "me", expect.objectContaining({ ...NEXT, meetingMode: "HYBRID", location: "Pune", notifyIds: [] }),
    );
    expect(successConfirmation).toHaveBeenCalledWith("Moved to 17 December 2026");
    expect(onChanged).toHaveBeenCalledOnce();
  });

  test("a refused change shows the server's reason and reloads nothing", async () => {
    vi.mocked(setMeetingCancelled).mockRejectedValue({ response: { data: { detail: "Only the organizer can restore it." } } });
    const { actions, onChanged } = setup();

    await actions.cancel?.({ id: "m1", cancelled: false });

    expect(errorConfirmation).toHaveBeenCalledWith("Only the organizer can restore it.");
    expect(successConfirmation).not.toHaveBeenCalled();
    expect(onChanged).not.toHaveBeenCalled();
  });

  test("backing out of either question deletes nothing", async () => {
    const { actions } = setup();

    ask.mockResolvedValueOnce(null);
    await actions.remove?.("m1", "series");
    vi.mocked(confirmMeetingDeletion).mockResolvedValueOnce(null);
    await actions.remove?.("m1");

    expect(deleteMeeting).not.toHaveBeenCalled();
  });
});
