import FullCalendar, {
  type CalendarOptions,
  type CalendarRef,
  type DayCellInfo,
} from "@fullcalendar/react";
import type { Ref } from "react";

import { EventCalendarViewFamily } from "@/ds/lib/event-calendar-view";
import { cn } from "@/ds/lib/utils";
import "@fullcalendar/react/skeleton.css";

const FOCUS_RING_CLASS = "focus-visible:outline-3 outline-ring/50";
const SUNDAY = 0;
const SUNDAY_CLASS = "text-destructive";
const NO_CONTENT = <></>;

const BLOCK_POINTER_RESIZER_CLASS = "absolute hidden group-hover:block";
const ROW_POINTER_RESIZER_CLASS = cn(
  BLOCK_POINTER_RESIZER_CLASS,
  "inset-y-0 w-2",
);
const COLUMN_POINTER_RESIZER_CLASS = cn(
  BLOCK_POINTER_RESIZER_CLASS,
  "inset-x-0 h-2",
);

const BLOCK_TOUCH_RESIZER_CLASS =
  "absolute size-2 border border-(--fc-event-color) bg-background rounded-full";
const ROW_TOUCH_RESIZER_CLASS = cn(BLOCK_TOUCH_RESIZER_CLASS, "top-1/2 -mt-1");
const COLUMN_TOUCH_RESIZER_CLASS = cn(
  BLOCK_TOUCH_RESIZER_CLASS,
  "left-1/2 -ml-1",
);

const TALL_DAY_CELL_BOTTOM_CLASS = "min-h-4";
const getShortDayCellBottomClass = (info: DayCellInfo) =>
  cn(!info.isNarrow && "min-h-px");

const getDayAreaClass = (
  info: Pick<DayCellInfo, "isMajor" | "isDisabled" | "isToday">,
) =>
  cn(
    "border",
    info.isMajor && "border-foreground/20",
    info.isDisabled && "bg-foreground/3",
    info.isToday && "bg-primary/5 ring-2 ring-inset ring-primary",
  );

const DAY_ROW_COMMON_CLASSES: CalendarOptions = {
  listItemEventClass: (info) =>
    cn("mb-0.5 rounded-full", info.isNarrow ? "mx-1" : "mx-1.5"),
  rowEventClass: (info) =>
    cn(
      info.isStart && (info.isNarrow ? "ms-1" : "ms-1.5"),
      info.isEnd && (info.isNarrow ? "me-1" : "me-1.5"),
    ),
  rowMoreLinkClass: (info) =>
    cn(
      "mb-px border rounded-full hover:bg-foreground/5",
      info.isNarrow ? "mx-1 border-primary" : "mx-1.5 border-transparent",
    ),
  rowMoreLinkInnerClass: (info) =>
    info.isNarrow ? "px-0.5 py-px text-2xs" : "px-1 py-0.5 text-xs",
};

export interface EventCalendarViewsProps extends CalendarOptions {
  ref?: Ref<CalendarRef>;
}

export function EventCalendarViews({
  views: userViews,
  ...restOptions
}: EventCalendarViewsProps) {
  return (
    <FullCalendar
      eventShortHeight={50}
      eventColor="var(--primary)"
      eventContrastColor="var(--primary-foreground)"
      eventClass={(info) =>
        cn(
          info.isSelected
            ? [
                "outline-3 outline-ring/50",
                info.isDragging ? "shadow-lg" : "shadow-md",
              ]
            : FOCUS_RING_CLASS,
        )
      }
      backgroundEventColor="var(--chart-3)"
      backgroundEventClass="not-print:bg-(--fc-event-color)/10 print:border-1 print:border-(--fc-event-color)"
      backgroundEventTitleClass={(info) =>
        cn(
          "opacity-50 italic",
          info.isNarrow ? "px-1 py-1.5 text-2xs" : "px-2 py-2.5 text-xs",
        )
      }
      listItemEventClass="items-center hover:opacity-80"
      listItemEventBeforeClass="hidden"
      listItemEventInnerClass="grow min-w-0 flex flex-row items-center"
      blockEventClass={(info) =>
        cn(
          "group relative border-transparent print:border-(--fc-event-color)",
          !info.isSelected && info.isDragging && "opacity-75",
        )
      }
      blockEventInnerClass="text-event-contrast print:text-black"
      blockEventTimeClass="whitespace-nowrap overflow-hidden"
      blockEventTitleClass="whitespace-nowrap overflow-hidden text-ellipsis"
      rowEventClass={(info) =>
        cn(
          "mb-px border-y hover:opacity-80",
          info.isStart ? "border-s rounded-s-full" : !info.isNarrow && "ms-2",
          info.isEnd ? "border-e rounded-e-full" : !info.isNarrow && "me-2",
        )
      }
      rowEventBeforeClass={(info) =>
        info.isStartResizable
          ? cn(
              info.isSelected
                ? ROW_TOUCH_RESIZER_CLASS
                : ROW_POINTER_RESIZER_CLASS,
              "-start-1",
            )
          : !info.isStart && !info.isNarrow
            ? "absolute -start-2 w-2 -top-px -bottom-px"
            : ""
      }
      rowEventBeforeContent={(info) =>
        !info.isStart && !info.isNarrow
          ? filledRightTriangle(
              "size-full rotate-180 rtl:rotate-0 text-(--fc-event-color)",
            )
          : NO_CONTENT
      }
      rowEventAfterClass={(info) =>
        info.isEndResizable
          ? cn(
              info.isSelected
                ? ROW_TOUCH_RESIZER_CLASS
                : ROW_POINTER_RESIZER_CLASS,
              "-end-1",
            )
          : !info.isEnd && !info.isNarrow
            ? "absolute -end-2 w-2 -top-px -bottom-px"
            : ""
      }
      rowEventAfterContent={(info) =>
        !info.isEnd && !info.isNarrow
          ? filledRightTriangle(
              "size-full rtl:rotate-180 text-(--fc-event-color)",
            )
          : NO_CONTENT
      }
      rowEventInnerClass="grow min-w-0 flex flex-row items-center"
      columnEventTitleSticky={false}
      columnEventClass={(info) =>
        cn(
          "border-x ring ring-background bg-(--fc-event-color) hover:bg-event-hover print:bg-white",
          info.isInteractive && "active:bg-event-active",
          info.isStart && "border-t rounded-t-lg",
          info.isEnd && "mb-px border-b rounded-b-lg",
        )
      }
      columnEventBeforeClass={(info) =>
        cn(
          info.isStartResizable && [
            info.isSelected
              ? COLUMN_TOUCH_RESIZER_CLASS
              : COLUMN_POINTER_RESIZER_CLASS,
            "-top-1",
          ],
        )
      }
      columnEventAfterClass={(info) =>
        cn(
          info.isEndResizable && [
            info.isSelected
              ? COLUMN_TOUCH_RESIZER_CLASS
              : COLUMN_POINTER_RESIZER_CLASS,
            "-bottom-1",
          ],
        )
      }
      columnEventInnerClass={(info) =>
        cn(
          "flex",
          info.isShort
            ? "flex-row items-center p-1 gap-1"
            : ["flex-col", info.isNarrow ? "px-1 py-0.5" : "px-2 py-1"],
          info.isShort || info.isNarrow ? "text-2xs" : "text-xs",
        )
      }
      columnEventTimeClass={(info) =>
        cn(
          "order-1 shrink-100",
          !info.isShort && (info.isNarrow ? "pb-0.5" : "pb-1"),
        )
      }
      columnEventTitleClass={(info) =>
        cn("shrink-1", !info.isShort && (info.isNarrow ? "py-0.5" : "py-1"))
      }
      moreLinkClass={FOCUS_RING_CLASS}
      moreLinkInnerClass="whitespace-nowrap overflow-hidden"
      columnMoreLinkClass="mb-px border border-transparent print:border-black rounded-lg bg-foreground-tint hover:bg-foreground-tint-strong print:bg-white ring ring-background"
      columnMoreLinkInnerClass={(info) =>
        info.isNarrow ? "p-0.5 text-2xs" : "p-1 text-xs"
      }
      dayHeaderAlign="center"
      dayHeaderClass={(info) =>
        cn(
          "justify-center",
          info.isMajor && "border border-foreground/20",
          info.isDisabled && "bg-foreground/3",
        )
      }
      dayHeaderInnerClass="group mt-2 mx-2 flex flex-col items-center outline-none"
      dayHeaderContent={(info) => (
        <>
          {info.weekdayText && (
            <div
              className={cn(
                "text-xs uppercase font-bold text-foreground",
                info.dow === SUNDAY && SUNDAY_CLASS,
              )}
            >
              {info.weekdayText}
            </div>
          )}
          {info.dayNumberText && (
            <div
              className={cn(
                "m-0.5 rounded-full flex flex-row items-center justify-center font-semibold text-foreground",
                info.isNarrow ? "size-7 text-base" : "size-8 text-lg",
                info.isToday
                  ? [
                      "bg-primary text-primary-foreground",
                      info.hasNavLink && "group-hover:bg-primary/90",
                    ]
                  : [
                      info.dow === SUNDAY && SUNDAY_CLASS,
                      info.hasNavLink && "group-hover:bg-foreground/5",
                    ],
                info.hasNavLink &&
                  "group-focus-visible:outline-3 outline-ring/50",
              )}
            >
              {info.dayNumberText}
            </div>
          )}
        </>
      )}
      dayCellClass={getDayAreaClass}
      dayCellTopClass={(info) =>
        cn("flex flex-row", info.isNarrow ? "min-h-px" : "min-h-0.5")
      }
      dayCellTopInnerClass={(info) =>
        cn(
          "grow flex flex-row items-start justify-between gap-1 font-semibold text-foreground",
          info.dow === SUNDAY && SUNDAY_CLASS,
          info.isNarrow ? "m-1 text-2xs" : "m-1.5 text-sm",
        )
      }
      dayLaneClass={getDayAreaClass}
      dayLaneInnerClass={(info) =>
        info.isStack ? "m-1" : info.isNarrow ? "mx-px" : "ms-0.5 me-lane-gap"
      }
      slotLaneClass={(info) => cn("border", info.isMinor && "border-dotted")}
      singleMonthClass={(info) =>
        cn(
          info.multiMonthColumns > 1 && "m-4",
          info.multiMonthColumns === 1 && !info.isLast && "border-b",
        )
      }
      singleMonthHeaderClass={(info) =>
        cn(
          info.multiMonthColumns > 1 ? "pb-2" : "py-1 border-b bg-background",
          "items-center",
        )
      }
      singleMonthHeaderInnerClass={(info) =>
        cn(
          "px-3 py-1 rounded-full text-base font-bold",
          info.hasNavLink && "hover:bg-foreground/5",
        )
      }
      tableHeaderClass="bg-background"
      fillerClass={(info) =>
        cn("opacity-50 border", info.inTableHeader && "border-transparent")
      }
      dayNarrowWidth={100}
      dayHeaderRowClass="border"
      dayRowClass="border"
      navLinkClass={FOCUS_RING_CLASS}
      inlineWeekNumberClass={(info) =>
        cn(
          "absolute flex flex-row items-center whitespace-nowrap bg-foreground/10",
          info.isNarrow
            ? "top-0.5 start-0 my-px h-4 pe-1 rounded-e-full text-2xs"
            : "top-1.5 start-1 h-6 px-2 rounded-full text-sm",
          info.hasNavLink && ["hover:bg-foreground/20", FOCUS_RING_CLASS],
        )
      }
      nonBusinessHoursClass="bg-foreground/3"
      highlightClass="bg-chart-1/20"
      nowIndicatorLineClass="-m-px border-1 border-destructive"
      nowIndicatorDotClass="-m-1.5 border-6 border-destructive size-0 rounded-full ring-2 ring-background"
      views={{
        ...userViews,
        [EventCalendarViewFamily.DAY_GRID]: {
          ...DAY_ROW_COMMON_CLASSES,
          dayCellBottomClass: getShortDayCellBottomClass,
          ...userViews?.[EventCalendarViewFamily.DAY_GRID],
        },
        [EventCalendarViewFamily.MULTI_MONTH]: {
          ...DAY_ROW_COMMON_CLASSES,
          dayCellBottomClass: getShortDayCellBottomClass,
          tableBodyClass: (info) =>
            cn(
              info.multiMonthColumns > 1 &&
                "border rounded-2xl overflow-hidden",
            ),
          dayHeaderInnerClass: "mb-2",
          dayHeaderDividerClass: (info) =>
            cn(info.multiMonthColumns === 1 && "border-b"),
          ...userViews?.[EventCalendarViewFamily.MULTI_MONTH],
        },
        [EventCalendarViewFamily.TIME_GRID]: {
          ...DAY_ROW_COMMON_CLASSES,
          dayCellBottomClass: TALL_DAY_CELL_BOTTOM_CLASS,
          weekNumberHeaderClass: "items-center justify-end",
          weekNumberHeaderInnerClass: (info) =>
            cn(
              "ms-1 my-2 flex flex-row items-center rounded-full bg-foreground/10",
              info.options.dayMinWidth !== undefined && "me-1",
              info.isNarrow ? "h-5 px-1.5 text-xs" : "h-6 px-2 text-sm",
              info.hasNavLink && ["hover:bg-foreground/20", FOCUS_RING_CLASS],
            ),
          allDayHeaderClass: "items-center justify-end",
          allDayHeaderInnerClass: (info) =>
            cn("m-2 text-end", info.isNarrow ? "text-2xs" : "text-sm"),
          allDayDividerClass: "border-b",
          slotHeaderClass: (info) =>
            cn(
              "w-2 self-end justify-end",
              "border",
              info.isMinor && "border-dotted",
            ),
          slotHeaderInnerClass: (info) =>
            cn(
              "relative ms-2 me-3 my-2",
              info.isNarrow ? "-top-4 text-2xs" : "-top-5 text-sm",
              info.isFirst && "hidden",
            ),
          slotHeaderDividerClass: (info) =>
            cn(
              "border-e",
              info.inTableHeader &&
                info.options.dayMinWidth === undefined &&
                "border-transparent",
            ),
          ...userViews?.[EventCalendarViewFamily.TIME_GRID],
        },
      }}
      {...restOptions}
    />
  );
}

function filledRightTriangle(className?: string) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 800 2200"
      preserveAspectRatio="none"
      className={className}
    >
      <polygon points="0,0 66,0 800,1100 66,2200 0,2200" fill="currentColor" />
    </svg>
  );
}
