import dayjs from "dayjs";
import type { CSSProperties, JSX, KeyboardEvent } from "react";

import SmartAvatar from "@app/modules/common/components/SmartAvatar";
import Button from "@/components/common/button/Button";
import IconButton from "@/components/common/button/IconButton";
import { Item } from "@/ds/ui/item";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip";

import { toAbsoluteUrl } from "@metronic/helpers";
import type { BirthdayCardKind } from "@services/employee";
import { hasPermission } from "@utils/authAbac";
import { permissionConstToUseWithHasPermission, resourceNameMapWithCamelCase } from "@constants/statistics";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { PERSON_EVENT_TYPES, WORKSPACE_LEGEND, WorkspaceEventType } from "@/lib/constants/calendar/workspace-event-type";
import { cn } from "@/lib/utils";
import { eventsOn, evDateOf, evMeta, evTimeOf, evType, meetingOf, relLabel, type WorkspaceEvent } from "./workspace-events";

const ICONS: Record<string, JSX.Element> = {
  plus: <path d="M12 5v14M5 12h14" />,
  x: <path d="M18 6L6 18M6 6l12 12" />,
  chevL: <path d="M15 18l-6-6 6-6" />,
  chevR: <path d="M9 18l6-6-6-6" />,
  calendar: <><rect x="3" y="4.5" width="18" height="16" rx="3" /><path d="M3 9h18M8 2.5v4M16 2.5v4" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5V12l3 2" /></>,
  video: <><rect x="2" y="6" width="14" height="12" rx="2.5" /><path d="M22 8l-6 4 6 4V8z" /></>,
  cake: <><path d="M4 21v-8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8" /><path d="M3 21h18" /><path d="M4 16.5s1-1 2.7-1 2.6 1.4 4 1.4 2.3-1.4 4-1.4 2.6 1 2.6 1" /><path d="M8 10.5V8M12 10.5V7.5M16 10.5V8" /></>,
  award: <><circle cx="12" cy="9" r="6" /><path d="M8.5 14L7 22l5-3 5 3-1.5-8" /></>,
  sun: <><circle cx="12" cy="12" r="4.5" /><path d="M12 1.5v2.5M12 20v2.5M3.5 12H1M23 12h-2.5M5 5l1.8 1.8M17.2 17.2L19 19M5 19l1.8-1.8M17.2 6.8L19 5" /></>,
  users: <><path d="M16 20v-1.5A3.5 3.5 0 0 0 12.5 15h-6A3.5 3.5 0 0 0 3 18.5V20" /><circle cx="9.5" cy="8" r="3.5" /></>,
  flag: <><path d="M4 15s1-.8 3.5-.8S12 15.8 15 15.8 19 15 19 15V4s-1 .8-4 .8S9.5 3 6.5 3 4 3.8 4 3.8z" /><path d="M4 21v-6" /></>,
  spark: <path d="M12 3l1.8 4.9L19 9.7l-5.2 1.8L12 16l-1.8-4.5L5 9.7l5.2-1.8z" />,
  gift: <><rect x="3.5" y="8.5" width="17" height="12" rx="2" /><path d="M3.5 12.5h17M12 8.5v12" /><path d="M12 8.5S10.5 4 8 4a2 2 0 0 0 0 4h4zM12 8.5S13.5 4 16 4a2 2 0 0 1 0 4h-4z" /></>,
  file: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></>,
  filter: <path d="M3 5h18l-7 8.2V20l-4-2.2v-4.6z" />,
  eyeOff: <><path d="M9.9 5.1A9.8 9.8 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4M6.5 6.6C3.7 8.2 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4.2-.9M3 3l18 18M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
};

interface IcoProps {
  n: string;
  cls?: string;
}

/** The workspace calendar's outline icon set. */
export const Ico = ({ n, cls = "" }: IcoProps) => (
  <svg className={cn("mrd-ico", cls)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
    {ICONS[n]}
  </svg>
);

export const resolveAvatarUrl = (url?: string | null) => {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) return url;
  if (!url.startsWith("media/") && !url.startsWith("/media/")) {
    const cleanUrl = url.startsWith("/") ? url.slice(1) : url;
    return toAbsoluteUrl(`media/${cleanUrl}`);
  }
  return toAbsoluteUrl(url);
};

/** A person event's avatar; any other event's category icon (or a plain dot). */
export const renderProfileOrIcon = (
  e: WorkspaceEvent,
  size: number,
  shape: "circle" | "rounded" = "circle",
  fallbackClass: string,
  useDotFallback: boolean = false,
) => {
  if (PERSON_EVENT_TYPES.includes(evType(e))) {
    const user = e.extendedProps?.user;
    const contact = e.extendedProps?.contact;
    return (
      <SmartAvatar
        name={user?.name || contact?.name || e.title || ""}
        id={user?.id || contact?.id || null}
        imageUrl={resolveAvatarUrl(user?.avatar || contact?.profilePhoto || null)}
        size={size}
        shape={shape}
        imageFit="cover"
      />
    );
  }

  const m = evMeta(e);
  if (useDotFallback) return <span className={fallbackClass} style={{ background: m.color }} />;

  return (
    <span className={fallbackClass} style={{ background: m.tint, color: m.color }}>
      <Ico n={m.icon} cls="sm" />
    </span>
  );
};

export interface BirthdayCardTarget {
  kind: BirthdayCardKind;
  id: string;
  name: string;
}

/**
 * The card target for a birthday event, or null for anything that is not one. Employee events carry
 * `extendedProps.user` (the USER's id, which `/birthday-card/employee/:id` resolves on) and contact events
 * carry `extendedProps.contact`. Anniversaries do not match: they are a different occasion.
 */
const birthdayTargetOf = (e: WorkspaceEvent): BirthdayCardTarget | null => {
  const type = evType(e);
  if (type !== WorkspaceEventType.BIRTHDAY && type !== WorkspaceEventType.CONTACT_BIRTHDAY) return null;
  const who = type === WorkspaceEventType.BIRTHDAY ? e.extendedProps?.user : e.extendedProps?.contact;
  if (!who?.id) return null;
  return { kind: type === WorkspaceEventType.BIRTHDAY ? "employee" : "contact", id: who.id, name: who.name || e.title || "" };
};

interface ChooserOptionProps {
  icon: string;
  tint: string;
  color: string;
  title: string;
  sub: string;
  onClick: () => void;
}

const ChooserOption = ({ icon, tint, color, title, sub, onClick }: ChooserOptionProps) => (
  <Item render={<button type="button" />} className="mrd-opt flex-nowrap" onClick={onClick}>
    <span className="mrd-opt__ic" style={{ background: tint, color }}><Ico n={icon} /></span>
    <span className="mrd-opt__txt">
      <span className="mrd-opt__t">{title}</span>
      <span className="mrd-opt__s">{sub}</span>
    </span>
  </Item>
);

interface WorkspaceDayPanelProps {
  isMobile: boolean;
  sheetOpen: boolean;
  onCloseSheet: () => void;
  /** Mobile sheet in filter mode: the legend replaces the day view. */
  showFilters: boolean;
  panelDate: Date;
  onPanelDateChange: (date: Date) => void;
  focusedEvent: WorkspaceEvent | null;
  onClearFocus: () => void;
  /** Events left after the legend toggles. */
  events: WorkspaceEvent[];
  chooserOpen: boolean;
  chooserDate?: string;
  onCloseChooser: () => void;
  onCreateHoliday: () => void;
  onCreateLeave: () => void;
  onCreateMeeting: () => void;
  onCreateEvent: (date: Date) => void;
  onShowEvent: (event: WorkspaceEvent) => void;
  onOpenMeeting: (startDate: string) => void;
  hiddenCats: Set<string>;
  onToggleCats: (keys: string[]) => void;
  onShowAllCats: () => void;
  canIssueBirthdayCard: boolean;
  onBirthdayCard: (target: BirthdayCardTarget) => void;
}

/**
 * The day detail panel: a side rail on tablet and up, an on-demand bottom sheet on mobile (opened from a day
 * or from the toolbar's filter button) so its sections don't add a long scroll under the calendar on phones.
 */
function WorkspaceDayPanel({
  isMobile,
  sheetOpen,
  onCloseSheet,
  showFilters,
  panelDate,
  onPanelDateChange,
  focusedEvent,
  onClearFocus,
  events,
  chooserOpen,
  chooserDate,
  onCloseChooser,
  onCreateHoliday,
  onCreateLeave,
  onCreateMeeting,
  onCreateEvent,
  onShowEvent,
  onOpenMeeting,
  hiddenCats,
  onToggleCats,
  onShowAllCats,
  canIssueBirthdayCard,
  onBirthdayCard,
}: WorkspaceDayPanelProps) {
  const startOfToday = dayjs().startOf("day");
  const panelEvents = eventsOn(events, panelDate);
  const panelItems = focusedEvent ? [focusedEvent] : panelEvents;
  const panelRelLabel = relLabel(panelDate);
  const panelLabel =
    panelRelLabel === "Today" || panelRelLabel === "Tomorrow"
      ? panelRelLabel
      : dayjs(panelDate).startOf("day").diff(startOfToday, "day") === -1
        ? "Yesterday"
        : "Selected day";

  // From today onward, respecting the legend toggles.
  const upcomingEvents = events
    .filter((e) => {
      const d = dayjs(evDateOf(e));
      return d.isValid() && !d.startOf("day").isBefore(startOfToday);
    })
    .sort((a, b) => new Date(evDateOf(a)).getTime() - new Date(evDateOf(b)).getTime())
    .slice(0, 6);

  const isPastDate = !!chooserDate && dayjs(chooserDate).startOf("day").isBefore(startOfToday);
  const canHoliday = hasPermission(resourceNameMapWithCamelCase.holiday, permissionConstToUseWithHasPermission.editOthers);
  const canLeave = hasPermission(resourceNameMapWithCamelCase.leave, permissionConstToUseWithHasPermission.create);
  const canMeeting = hasPermission(resourceNameMapWithCamelCase.meeting, permissionConstToUseWithHasPermission.create);

  const leaveOption = canLeave && (
    <ChooserOption icon="file" tint="var(--mrd-blue-tint)" color="var(--mrd-blue)" title="Create a Leave Request" sub="Fill in the leave request form" onClick={onCreateLeave} />
  );

  return (
    <>
      {isMobile && (
        <div data-wt-control="backdrop" className={cn("mrd-panel-backdrop", sheetOpen && "is-open")} onClick={onCloseSheet} aria-hidden="true" />
      )}

      <aside
        className={cn("mrd-card mrd-panel", isMobile && "mrd-panel--sheet", sheetOpen && "is-open")}
        // Only the open mobile sheet is modal; the tablet+ side rail is part of the page.
        {...(isMobile && sheetOpen ? { role: "dialog", "aria-modal": true } : {})}
      >
        <div className="mrd-panel__head">
          <div className="mrd-panel__top">
            {isMobile && <span className="mrd-panel__grabber" aria-hidden="true" />}
            <span className="mrd-eyebrow">{showFilters ? "Filters" : panelLabel}</span>
            <span className="mrd-spacer" />
            {/* max-[760px]:size-10 keeps the touch-size growth (WCAG ~44px) on phones. */}
            {!showFilters && (
              <>
                <IconButton variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} className="max-[760px]:size-10" onClick={() => onPanelDateChange(dayjs(panelDate).subtract(1, "day").toDate())} label="Previous day" icon={<Ico n="chevL" cls="sm" />} />
                <IconButton variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} className="max-[760px]:size-10" onClick={() => onPanelDateChange(dayjs(panelDate).add(1, "day").toDate())} label="Next day" icon={<Ico n="chevR" cls="sm" />} />
              </>
            )}
            {isMobile && (
              <IconButton variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} className="max-[760px]:size-10" onClick={onCloseSheet} label="Close" icon={<Ico n="x" cls="sm" />} />
            )}
          </div>
          <div className="mrd-panel__date">
            {showFilters ? (
              <h2>Show on calendar</h2>
            ) : (
              <>
                <h2>{dayjs(panelDate).format("MMM D")}</h2>
                <span className="wd">{dayjs(panelDate).format("dddd, YYYY")}</span>
              </>
            )}
          </div>
        </div>
        <div className="mrd-panel__body">
          {chooserOpen ? (
            <div className="mrd-chooser">
              <div className="mrd-chooser__head">
                <span className="mrd-sect__t">Select Event Type</span>
                <IconButton variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} onClick={onCloseChooser} label="Close" icon={<Ico n="x" cls="sm" />} />
              </div>
              {isPastDate ? (
                <>
                  <div className="mrd-opt__note">
                    You've selected a past date — events, holidays and meetings can't be created for past dates. You can still submit a leave request.
                  </div>
                  {leaveOption}
                </>
              ) : (
                <>
                  {canHoliday && <ChooserOption icon="gift" tint="var(--mrd-amber-tint)" color="var(--mrd-amber)" title="Create a Holiday" sub="Fill in the holiday form" onClick={onCreateHoliday} />}
                  {leaveOption}
                  {canMeeting && <ChooserOption icon="users" tint="var(--mrd-violet-tint)" color="var(--mrd-violet)" title="Create Meetings" sub="Fill in the meetings form" onClick={onCreateMeeting} />}
                </>
              )}
            </div>
          ) : (
            <>
              {/* Tapping a day and tapping Filters are two intents: on mobile the sheet answers one at a time. */}
              {!showFilters && (
                <>
                  {focusedEvent && panelEvents.length > 1 && (
                    <Button variant={ButtonVariant.GHOST} size={ButtonSize.SM} className="mb-2 -ml-1" onClick={onClearFocus} startIcon={<Ico n="chevL" cls="xs" />}>
                      All {panelEvents.length} events on this day
                    </Button>
                  )}
                  {panelItems.length ? (
                    <div className="mrd-tl">
                      {panelItems.map((e, i) => {
                        const m = evMeta(e);
                        const meeting = meetingOf(e);
                        const target = canIssueBirthdayCard ? birthdayTargetOf(e) : null;
                        return (
                          <div className="mrd-tl__item" key={i}>
                            <span className="mrd-tl__node" style={{ borderColor: m.color }} />
                            <div className="mrd-tl__time">{evTimeOf(e) || "All day"}</div>
                            <div
                              className="mrd-tl__card group/tl"
                              // Only meetings have somewhere to go, so only they become a control.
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
                              {renderProfileOrIcon(e, 36, "circle", "mrd-tl__ic")}
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div className="mrd-tl__title">{e.title}</div>
                                <div className="mrd-tl__sub">{m.label}</div>
                              </div>
                              {/* Issued here because employee and contact birthdays meet on this one list. Admin only. */}
                              {target && (
                                <Tooltip>
                                  <TooltipTrigger
                                    render={
                                      // Quiet until the row is hovered or the button focused; always full on touch.
                                      <IconButton
                                        variant={ButtonVariant.TINTED}
                                        size={ButtonSize.SM}
                                        className="opacity-55 group-hover/tl:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                                        style={{ "--tint": "var(--mrd-rose)" } as CSSProperties}
                                        label={`Generate a birthday card for ${target.name}`}
                                        icon={<Ico n="gift" cls="sm" />}
                                        onClick={() => onBirthdayCard(target)}
                                      />
                                    }
                                  />
                                  <TooltipContent>Birthday card for {target.name}</TooltipContent>
                                </Tooltip>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="mrd-noev">
                      <span className="mrd-noev__ic"><Ico n="calendar" /></span>
                      <div className="mrd-noev__txt">
                        <div className="mrd-noev__t">No events scheduled</div>
                        <div className="mrd-noev__s">Enjoy your free day!</div>
                      </div>
                    </div>
                  )}

                  {/* The panel's one hero action, hence the glow. The chevron points down: it opens the chooser. */}
                  <Button
                    size={ButtonSize.LG}
                    className="mt-3 mb-1 w-full shadow-glow hover:shadow-glow-hover"
                    onClick={() => onCreateEvent(panelDate)}
                    startIcon={<Ico n="plus" cls="sm" />}
                    endIcon={<Ico n="chevR" cls="xs rotate-90" />}
                  >
                    Create Event
                  </Button>

                  <div className="mrd-sect">
                    <div className="mrd-sect__head">
                      <span className="mrd-sect__t">Upcoming Events</span>
                      <Button variant={ButtonVariant.OUTLINE} size={ButtonSize.XS} onClick={() => onPanelDateChange(new Date())}>View All</Button>
                    </div>
                    {upcomingEvents.length ? (
                      <div className="mrd-up">
                        {upcomingEvents.map((e, i) => (
                          <Item render={<button type="button" />} className="mrd-up__row flex-nowrap" key={i} onClick={() => onShowEvent(e)}>
                            <span className="mrd-up__col">{renderProfileOrIcon(e, 32, "circle", "mrd-up__dot", true)}</span>
                            <span className="mrd-up__main">
                              <span className="mrd-up__t">{e.title}</span>
                              <span className="mrd-up__s">{relLabel(evDateOf(e))}</span>
                            </span>
                            <Ico n="chevR" cls="xs" />
                          </Item>
                        ))}
                      </div>
                    ) : (
                      <div className="mrd-sect__empty">No upcoming events</div>
                    )}
                  </div>
                </>
              )}

              {/* Per-category visibility toggles: they drive every list via the parent's visible events. */}
              {(!isMobile || showFilters) && (
                <div className="mrd-sect">
                  <div className="mrd-sect__head">
                    <span className="mrd-sect__t">Show on Calendar</span>
                    {hiddenCats.size > 0 && (
                      <Button variant={ButtonVariant.OUTLINE} size={ButtonSize.XS} onClick={onShowAllCats}>Show All</Button>
                    )}
                  </div>
                  <div className="mrd-leg">
                    {WORKSPACE_LEGEND.map((g) => {
                      const keys = g.children.map((c) => c.key);
                      // A group is off only when every row under it is.
                      const groupOff = keys.every((k) => hiddenCats.has(k));
                      return (
                        <div className="mrd-leg__grp" key={g.key}>
                          <button type="button" className={cn("mrd-leg__row", groupOff && "is-off")} onClick={() => onToggleCats(keys)} aria-pressed={!groupOff}>
                            <span className="mrd-leg__dot" style={{ background: g.color }} />
                            <span className="mrd-leg__t">{g.label}</span>
                            <span className="mrd-leg__sw" />
                          </button>

                          {/* A single-row group is its own toggle. */}
                          {g.children.length > 1 &&
                            g.children.map((c) => {
                              const off = hiddenCats.has(c.key);
                              return (
                                <button type="button" className={cn("mrd-leg__row mrd-leg__row--sub", off && "is-off")} key={c.key} onClick={() => onToggleCats([c.key])} aria-pressed={!off}>
                                  <span className="mrd-leg__t">{c.label}</span>
                                  <span className="mrd-leg__sw" />
                                </button>
                              );
                            })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </>
  );
}

export default WorkspaceDayPanel;
