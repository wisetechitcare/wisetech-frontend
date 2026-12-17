import dayjs from "dayjs";
import type { KeyboardEvent } from "react";

import { Item } from "@/ds/ui/item";
import { Ico, renderProfileOrIcon } from "./WorkspaceDayPanel";

import { getTimeTokens } from "@utils/timeFormat";
import { cn } from "@/lib/utils";
import { eventsOn, evDateOf, evMeta, evTimeOf, meetingOf, relLabel, type WorkspaceEvent, type WorkspaceMeeting } from "./workspace-events";

interface WorkspaceSummaryCardsProps {
  /** Every event, hidden categories included: the counts describe the calendar, not the current filter. */
  events: WorkspaceEvent[];
  visibleEvents: WorkspaceEvent[];
  meetings: WorkspaceMeeting[];
  holidays: WorkspaceEvent[];
  year: string;
  onOpenMeeting: (startDate: string) => void;
}

const emptyInline = (text: string) => (
  <div style={{ padding: "22px 6px", textAlign: "center", color: "var(--mrd-ink-3)", fontSize: 12.5 }}>{text}</div>
);

/** Today's schedule, upcoming meetings, the year's public holidays and the overview tiles under the calendar. */
function WorkspaceSummaryCards({ events, visibleEvents, meetings, holidays, year, onOpenMeeting }: WorkspaceSummaryCardsProps) {
  const startOfToday = dayjs().startOf("day");
  const todayEvents = eventsOn(visibleEvents, new Date());

  const upcomingMeetings = [...meetings]
    .filter((m) => m?.startDate && dayjs(m.startDate).isValid() && !dayjs(m.startDate).startOf("day").isBefore(startOfToday))
    .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())
    .slice(0, 5);

  const holidayList = holidays
    .filter((h) => {
      const t = (h.title || "").toLowerCase();
      return t !== "saturday" && t !== "sunday";
    })
    .filter((h) => h.date && dayjs(h.date).format("YYYY") === year)
    .sort((a, b) => new Date(a.date as string).getTime() - new Date(b.date as string).getTime());

  // Not a repeat of the counts in the other cards' headers: these are the numbers you can't read off the grid.
  const thisMonthCount = events.filter((e) => dayjs(evDateOf(e)).format("YYYY-MM") === dayjs().format("YYYY-MM")).length;
  const weekStart = dayjs().startOf("week");
  const weekEnd = dayjs().endOf("week");
  const thisWeekCount = events.filter((e) => {
    const d = dayjs(evDateOf(e));
    return d.isValid() && !d.isBefore(weekStart) && !d.isAfter(weekEnd);
  }).length;

  // Today through month end, minus weekends and holidays.
  const holidayKeys = new Set(holidayList.map((h) => dayjs(h.date).format("YYYY-MM-DD")));
  const monthEnd = dayjs().endOf("month");
  let workingDaysLeft = 0;
  for (let d = startOfToday; !d.isAfter(monthEnd, "day"); d = d.add(1, "day")) {
    if (d.day() !== 0 && d.day() !== 6 && !holidayKeys.has(d.format("YYYY-MM-DD"))) workingDaysLeft++;
  }

  const nextHoliday = holidayList.find((h) => !dayjs(h.date).startOf("day").isBefore(startOfToday));
  const daysToNextHoliday = nextHoliday ? dayjs(nextHoliday.date).startOf("day").diff(startOfToday, "day") : null;

  return (
    <div className="mrd-cards">
      <section className="mrd-card mrd-card--hover mrd-col-6">
        <div className="mrd-card__head">
          <div className="mrd-card__title"><span className="mrd-thumb"><Ico n="clock" cls="sm" /></span>Today's schedule</div>
          <span className="mrd-spacer" />
          <span className="mrd-card__meta">{dayjs().format("MMM D")}</span>
        </div>
        <div className="mrd-card__body">
          {todayEvents.length
            ? todayEvents.map((e, i) => {
                const m = evMeta(e);
                const meeting = meetingOf(e);
                const time = evTimeOf(e);
                return (
                  <div
                    className="mrd-row"
                    key={i}
                    {...(meeting
                      ? {
                          role: "button",
                          tabIndex: 0,
                          style: { cursor: "pointer" },
                          onClick: () => onOpenMeeting(meeting.startDate),
                          onKeyDown: (ev: KeyboardEvent) => {
                            if (ev.key === "Enter" || ev.key === " ") {
                              ev.preventDefault();
                              onOpenMeeting(meeting.startDate);
                            }
                          },
                        }
                      : {})}
                  >
                    {renderProfileOrIcon(e, 34, "circle", "mrd-av")}
                    <div className="mrd-row__main"><div className="mrd-row__t">{e.title}</div><div className="mrd-row__s">{time || "All day"} · {m.label}</div></div>
                    <span className={cn("mrd-tag", time ? "mrd-tag--today" : "mrd-tag--wk")}>{time || "All day"}</span>
                  </div>
                );
              })
            : emptyInline("No events scheduled today")}
        </div>
      </section>

      <section className="mrd-card mrd-card--hover mrd-col-6">
        <div className="mrd-card__head">
          <div className="mrd-card__title"><span className="mrd-thumb" style={{ background: "var(--mrd-violet-tint)", color: "var(--mrd-violet)", borderColor: "transparent" }}><Ico n="video" cls="sm" /></span>Upcoming meetings</div>
          <span className="mrd-spacer" />
          <span className="mrd-card__meta">{upcomingMeetings.length} scheduled</span>
        </div>
        <div className="mrd-card__body">
          {/* Every row is a meeting, so each is a real button. border-0: the divider is .mrd-row + .mrd-row's border-top. */}
          {upcomingMeetings.length
            ? upcomingMeetings.map((mtg, i) => (
                <Item render={<button type="button" />} className="mrd-row flex-nowrap border-0 text-left" key={i} style={{ cursor: "pointer" }} onClick={() => onOpenMeeting(mtg.startDate)}>
                  <span className="mrd-av" style={{ background: "var(--mrd-violet-tint)", color: "var(--mrd-violet)" }}><Ico n="video" cls="sm" /></span>
                  <div className="mrd-row__main"><div className="mrd-row__t">{mtg.title || "Meeting"}</div><div className="mrd-row__s">{dayjs(mtg.startDate).format(`MMM D · ${getTimeTokens().TIME}`)}</div></div>
                  <span className="mrd-tag mrd-tag--wk">{relLabel(mtg.startDate)}</span>
                </Item>
              ))
            : emptyInline("No upcoming meetings")}
        </div>
      </section>

      <section className="mrd-card mrd-card--hover mrd-col-7">
        <div className="mrd-card__head">
          <div className="mrd-card__title"><span className="mrd-thumb" style={{ background: "var(--mrd-accent-tint)", color: "var(--mrd-accent)", borderColor: "transparent" }}><Ico n="sun" cls="sm" /></span>Public holidays</div>
          <span className="mrd-spacer" />
          <span className="mrd-card__meta">{year} · {holidayList.length} days</span>
        </div>
        <div className="mrd-card__body">
          <div style={{ maxHeight: 296, overflowY: "auto", scrollbarWidth: "thin" }}>
            {holidayList.length
              ? holidayList.map((h, i) => (
                  <div className="mrd-row" key={i}>
                    <span className="mrd-av" style={{ background: "var(--mrd-accent-tint)", color: "var(--mrd-accent)" }}><Ico n="sun" cls="sm" /></span>
                    <div className="mrd-row__main"><div className="mrd-row__t">{h.title}</div><div className="mrd-row__s">{dayjs(h.date).format("dddd")}</div></div>
                    <span className="mrd-tag mrd-tag--soon">{dayjs(h.date).format("DD MMM")}</span>
                  </div>
                ))
              : emptyInline("No holidays found for this year")}
          </div>
        </div>
      </section>

      <section className="mrd-card mrd-card--hover mrd-col-5">
        <div className="mrd-card__head">
          <div className="mrd-card__title"><span className="mrd-thumb"><Ico n="spark" cls="sm" /></span>Overview</div>
          <span className="mrd-spacer" />
          <span className="mrd-card__meta">{dayjs().format("MMMM YYYY")}</span>
        </div>
        <div className="mrd-card__body">
          <div className="mrd-stats">
            <div className="mrd-stat">
              <span className="mrd-stat__ic" style={{ background: "var(--mrd-primary-tint)", color: "var(--mrd-primary)" }}><Ico n="calendar" cls="sm" /></span>
              <div className="mrd-stat__val tnum">{thisMonthCount}</div>
              <div className="mrd-stat__lbl">Events this month</div>
            </div>
            <div className="mrd-stat">
              <span className="mrd-stat__ic" style={{ background: "var(--mrd-violet-tint)", color: "var(--mrd-violet)" }}><Ico n="clock" cls="sm" /></span>
              <div className="mrd-stat__val tnum">{thisWeekCount}</div>
              <div className="mrd-stat__lbl">Events this week</div>
            </div>
            <div className="mrd-stat">
              <span className="mrd-stat__ic" style={{ background: "var(--mrd-emerald-tint)", color: "var(--mrd-emerald)" }}><Ico n="flag" cls="sm" /></span>
              <div className="mrd-stat__val tnum">{workingDaysLeft}</div>
              <div className="mrd-stat__lbl">Working days left this month</div>
            </div>
            <div className="mrd-stat">
              <span className="mrd-stat__ic" style={{ background: "var(--mrd-accent-tint)", color: "var(--mrd-accent)" }}><Ico n="sun" cls="sm" /></span>
              <div className="mrd-stat__val tnum">{nextHoliday ? (daysToNextHoliday === 0 ? "Today" : daysToNextHoliday) : "—"}</div>
              <div className="mrd-stat__lbl">
                {nextHoliday
                  ? `${daysToNextHoliday === 0 ? "" : "Days to "}${nextHoliday.title} · ${dayjs(nextHoliday.date).format("DD MMM")}`
                  : `No holidays left in ${year}`}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default WorkspaceSummaryCards;
