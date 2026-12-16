import { ItemCard } from "@/ds/patterns/item-card";
import { ItemGroup } from "@/ds/ui/item";
import { Popover, PopoverHeader, PopoverTitle } from "@/ds/ui/popover";
import { renderProfileOrIcon } from "./WorkspaceDayPanel";

import { PERSON_EVENT_TYPES } from "@/lib/constants/calendar/workspace-event-type";
import { formatDateLong } from "@utils/dateFormats";
import { evMeta, evTimeOf, evType, type WorkspaceEvent } from "./workspace-events";

const AVATAR_PX = 32;

export interface WorkspaceMoreDay {
  /** YYYY-MM-DD */
  date: string;
  /** The "+N more" link FullCalendar drew. */
  link: HTMLElement;
  events: WorkspaceEvent[];
}

interface WorkspaceMorePopoverProps {
  day: WorkspaceMoreDay | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onShowEvent: (event: WorkspaceEvent) => void;
}

/** Every event of a "+N more" day. `day` stays set while closing so the rows don't blank out mid-animation. */
function WorkspaceMorePopover({ day, open, onOpenChange, onShowEvent }: WorkspaceMorePopoverProps) {
  return (
    <Popover
      anchor={day?.link}
      open={open}
      onOpenChange={onOpenChange}
      className="max-h-(--available-height) overflow-y-auto"
      content={
        <>
          <PopoverHeader>
            <PopoverTitle>{formatDateLong(day?.date)}</PopoverTitle>
          </PopoverHeader>
          <ItemGroup className="gap-2">
            {day?.events.map((event, index) => (
              <div role="listitem" key={index}>
                <ItemCard
                  avatar={
                    PERSON_EVENT_TYPES.includes(evType(event))
                      ? renderProfileOrIcon(event, AVATAR_PX, "circle", "")
                      : <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: event.color }} />
                  }
                  title={event.title}
                  description={[evTimeOf(event), evMeta(event).label].filter(Boolean).join(" · ")}
                  onClick={() => {
                    onOpenChange(false);
                    onShowEvent(event);
                  }}
                />
              </div>
            ))}
          </ItemGroup>
        </>
      }
    />
  );
}

export default WorkspaceMorePopover;
