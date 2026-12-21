import type { EventDisplayInfo } from "@fullcalendar/react";
import type { CSSProperties } from "react";

import { MeetingIcon } from "./MeetingMarks";
import { Badge } from "@/ds/ui/badge";

import { EventCalendarViewFamily } from "@/ds/lib/event-calendar-view";
import { cn } from "@/lib/utils";
import type { MeetingRow } from "@/lib/utils/meetings/meeting-row";

const EVENT_TONE = { "--tone": "var(--fc-event-color)" } as CSSProperties;

/** A meeting is told apart on the calendar by its project; one without a project by its title. */
const chipLabelOf = (meeting: MeetingRow) => meeting.projectName || meeting.title;

/**
 * The meetings calendar's own event chip: the project name, wrapping to two lines before it is cut short,
 * in place of the shared calendar's one-line title. Passed as `eventContent`, so the shared calendar is untouched.
 */
export function renderMeetingChip(info: EventDisplayInfo) {
  const meeting: MeetingRow = info.event.extendedProps.meeting;
  const label = chipLabelOf(meeting);
  const icon = !info.isNarrow && (
    <span data-icon="inline-start" className="flex shrink-0 pt-px *:size-4 *:text-current">
      <MeetingIcon meeting={meeting} look={info.event.extendedProps.look} />
    </span>
  );

  if (!info.event.allDay && info.view.type.startsWith(EventCalendarViewFamily.TIME_GRID)) {
    return (
      <span className="flex min-w-0 items-start gap-1">
        {icon}
        <span className="flex min-w-0 flex-col">
          {info.timeText && <span className={info.timeClass}>{info.timeText}</span>}
          <span className={cn(info.titleClass, "line-clamp-2 whitespace-normal wrap-break-word")}>{label}</span>
        </span>
      </span>
    );
  }

  return (
    <Badge
      variant="custom"
      style={EVENT_TONE}
      aria-label={info.timeText ? `${info.timeText} ${label}` : label}
      className={cn(
        "h-auto w-full items-start justify-start rounded-md text-start whitespace-normal",
        info.isNarrow && "gap-0.5 px-1 text-2xs",
      )}
    >
      {icon}
      <span className="line-clamp-2 min-w-0 wrap-break-word">
        {!info.isNarrow && info.timeText && <span className="me-1 font-semibold tabular">{info.timeText}</span>}
        {label}
      </span>
    </Badge>
  );
}
