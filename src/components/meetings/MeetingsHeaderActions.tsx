import { CalendarDays, CalendarPlus, Table2 } from "lucide-react";
import type { Ref } from "react";

import Button from "@/components/common/button/Button";
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";

import { MeetingsLayout } from "@/lib/utils/meetings/meeting-row";

interface MeetingsHeaderActionsProps {
  viewSwitchRef?: Ref<HTMLDivElement>;
  layout: MeetingsLayout;
  onLayoutChange: (layout: MeetingsLayout) => void;
  /** Leave out to hide Schedule Meeting. */
  onCreate?: () => void;
}

/** The Calendar / Table switch and Schedule Meeting, the same in the header of both views. */
export function MeetingsHeaderActions({ viewSwitchRef, layout, onLayoutChange, onCreate }: MeetingsHeaderActionsProps) {
  return (
    <>
      <ToggleGroup
        ref={viewSwitchRef}
        aria-label="View"
        variant="outline"
        size="lg"
        spacing={0}
        value={[layout]}
        onValueChange={([next]) => next && onLayoutChange(next as MeetingsLayout)}
      >
        <ToggleGroupItem value={MeetingsLayout.CALENDAR}><CalendarDays aria-hidden /><span className="max-sm:sr-only">Calendar</span></ToggleGroupItem>
        <ToggleGroupItem value={MeetingsLayout.TABLE}><Table2 aria-hidden /><span className="max-sm:sr-only">Table</span></ToggleGroupItem>
      </ToggleGroup>
      {onCreate && <Button startIcon={<CalendarPlus aria-hidden />} onClick={() => onCreate()}>Schedule meeting</Button>}
    </>
  );
}
