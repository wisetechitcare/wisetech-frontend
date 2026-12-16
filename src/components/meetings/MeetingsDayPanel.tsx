import dayjs from "dayjs";
import { CalendarX2, Plus } from "lucide-react";
import type { Ref } from "react";

import { MeetingCard } from "./MeetingCard";
import { DayMark } from "./MeetingMarks";
import Button from "@/components/common/button/Button";
import { EmptyState } from "@/ds/patterns/empty-state";
import { Card } from "@/ds/ui/card";

import type { MeetingActionHandlers } from "@/app/modules/common/components/meeting-actions";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import type { HalfColors, HalfLabels, LifecycleColors } from "@/lib/constants/meetings/meeting-colors";
import { DayHalf, halfOpening, meetingCountLabel, type MeetingRow, splitHalves } from "@/lib/utils/meetings/meeting-row";
import { formatDate, formatDateLong } from "@/utils/dateFormats";

const HALVES = [
  { half: DayHalf.AM, title: "First half", hint: "before 12:00" },
  { half: DayHalf.PM, title: "Second half", hint: "from 12:00" },
];

interface MeetingsDayPanelProps extends MeetingActionHandlers<MeetingRow> {
  ref?: Ref<HTMLDivElement>;
  /** `YYYY-MM-DD` */
  day: string;
  /** Every meeting on the day, also those the calendar's filter hides. */
  meetings: MeetingRow[];
  isShown: (meeting: MeetingRow) => boolean;
  highlightedId?: string;
  viewerEmployeeId?: string;
  onCreate?: (startIso: string) => void;
  halfColors: HalfColors;
  halfLabels: HalfLabels;
  stateColors: LifecycleColors;
}

export function MeetingsDayPanel({
  ref, day, meetings, isShown, highlightedId, viewerEmployeeId, onCreate, halfColors, halfLabels, stateColors,
  ...actions
}: MeetingsDayPanelProps) {
  const date = dayjs(day);
  const halves = splitHalves(meetings);

  return (
    <Card
      ref={ref}
      variant="panel"
      size="sm"
      hoverable={false}
      role="region"
      aria-label={`Meetings on ${date.format("dddd, D MMMM YYYY")}`}
      tabIndex={-1}
      className="scroll-my-20 px-4 outline-none"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 data-slot="meetings-day-title" className="heading-case text-base">{formatDateLong(date)}</h3>
          {meetings.length > 0 && (
            <p data-slot="meetings-day-count" className="text-xs text-muted-foreground">{meetingCountLabel(meetings.length)}</p>
          )}
        </div>
        {onCreate && (
          <Button
            variant={ButtonVariant.OUTLINE}
            size={ButtonSize.SM}
            startIcon={<Plus aria-hidden />}
            onClick={() => onCreate(halfOpening(day, DayHalf.AM))}
          >
            New meeting
          </Button>
        )}
      </div>
      {meetings.length === 0 ? (
        <EmptyState
          size="sm"
          icon={<CalendarX2 />}
          title="No meetings lined up"
          description={onCreate ? "Use New Meeting to book one on this day." : "Pick another day on the calendar."}
        />
      ) : (
        <div className="grid items-start gap-4 @3xl:grid-cols-2">
          {HALVES.map(({ half, title, hint }) => {
            const shown = halves[half].filter(isShown);
            const hiddenCount = halves[half].length - shown.length;
            return (
              <section key={half} aria-label={title} className="flex flex-col gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <DayMark mark={half} color={halves[half].length ? halfColors[half] : halfColors.free} />
                  <h4 data-slot="meetings-half-title" className="heading-case text-sm">{title}</h4>
                  <span className="text-muted-foreground">{halfLabels[half]}, {hint}</span>
                </div>
                {shown.map((meeting) => (
                  <MeetingCard
                    key={meeting.id}
                    meeting={meeting}
                    viewerEmployeeId={viewerEmployeeId}
                    stateColors={stateColors}
                    isHighlighted={meeting.id === highlightedId}
                    {...actions}
                  />
                ))}
                {hiddenCount > 0 && <p data-slot="meetings-hidden" className="text-xs text-muted-foreground">{hiddenCount} hidden by the filter</p>}
                {halves[half].length === 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed p-3 text-xs text-muted-foreground">
                    No meetings
                    {onCreate && (
                      <Button variant={ButtonVariant.TINTED} size={ButtonSize.XS} onClick={() => onCreate(halfOpening(day, half))}>
                        Book {halfLabels[half]} on {formatDate(date)}
                      </Button>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </Card>
  );
}
