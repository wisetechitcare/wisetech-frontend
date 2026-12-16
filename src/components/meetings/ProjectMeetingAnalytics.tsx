import { CalendarCheck, CalendarClock, ChartLine, CircleX, Hourglass, Timer, Users, Wallet } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useEffect, useState } from "react";

import { FormDialog } from "@/ds/patterns/form-dialog";
import { SectionHeader } from "@/ds/patterns/section-header";
import { StatCard, type StatTone } from "@/ds/patterns/stat-card";

import type { LifecycleColors } from "@/lib/constants/meetings/meeting-colors";
import { formatDuration } from "@/lib/utils/common/format-duration";
import { modeSentence } from "@/lib/utils/meetings/mode-sentence";
import { formatCurrencyRounded } from "@/utils/currency";
import { formatDateTime } from "@/utils/dateFormats";
import { getProjectMeetingAnalytics } from "@/services/employee";

interface EmployeeCost {
  employeeId: string;
  name: string;
  cost: number;
  monthlySalary?: number;
  daysInMonth?: number;
  workingHours?: number;
}

interface MeetingCost {
  id: string;
  title: string;
  startDate: string;
  minutes: number;
  attendees: number;
  cost: number;
}

interface MeetingAnalytics {
  costVisible: boolean;
  totalMeetings: number;
  heldCount: number;
  upcomingCount: number;
  heldMinutes: number;
  upcomingMinutes: number;
  /** Held meetings without logged time; the cost leaves them out. */
  awaitingTimesheets: number;
  loggedMinutes: number;
  cancelledCount: number;
  onlineCount: number;
  inPersonCount: number;
  hybridCount?: number;
  internalAttendees: number;
  externalAttendees: number;
  avgMinutes: number;
  avgAttendees: number;
  heldCost: number | null;
  avgCostPerMeeting: number | null;
  costliestMeeting: { title: string; cost: number } | null;
  byEmployee: EmployeeCost[];
  byMeeting: MeetingCost[];
}

interface Figure {
  label: string;
  value: string;
  hint: string;
  icon: ReactNode;
  tone: StatTone | (string & {});
  onOpen?: () => void;
}

// `formatCurrencyRounded` cuts the decimals off, so the rounding happens here.
const money = (amount: number | null) => formatCurrencyRounded(Math.round(amount ?? 0));
const duration = (minutes: number) => formatDuration(Math.round(minutes ?? 0) * 60);
const heldMeetings = (count: number) => `${count} held ${count === 1 ? "meeting" : "meetings"}`;

const costHint = ({ costVisible, awaitingTimesheets, heldCount }: MeetingAnalytics) => {
  if (!costVisible) return "needs finance access";
  if (awaitingTimesheets) return `${heldCount - awaitingTimesheets} of ${heldCount} meetings logged`;
  return `across ${heldMeetings(heldCount)}`;
};

interface CostListProps {
  title: string;
  emptyText: string;
  rows: { id: string; name: string; detail?: string; cost: number }[];
}

function CostList({ title, emptyText, rows }: CostListProps) {
  return (
    <section aria-label={title}>
      <SectionHeader as="h3" title={title} />
      {!rows.length && <p className="py-2.5 text-sm text-muted-foreground">{emptyText}</p>}
      <ul className="divide-y">
        {rows.map(({ id, name, detail, cost }) => (
          <li key={id} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
            <div className="min-w-0">
              <p className="font-medium wrap-break-word">{name}</p>
              {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
            </div>
            <span className="tabular font-semibold whitespace-nowrap">{money(cost)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface ProjectMeetingAnalyticsProps {
  projectId: string;
  /** Bump to load the figures again. */
  reloadToken?: number;
  stateColors: LifecycleColors;
}

/** What a project's meetings took and cost. Renders nothing until there is a meeting to report on. */
export function ProjectMeetingAnalytics({ projectId, reloadToken, stateColors }: ProjectMeetingAnalyticsProps) {
  const [data, setData] = useState<MeetingAnalytics | null>(null);
  const [isBreakdownOpen, setIsBreakdownOpen] = useState<boolean>(false);

  useEffect(() => {
    let isStale = false;
    getProjectMeetingAnalytics(projectId)
      .then((response) => !isStale && setData(response?.data ?? null))
      .catch(() => !isStale && setData(null));
    return () => {
      isStale = true;
    };
  }, [projectId, reloadToken]);

  if (!data?.totalMeetings) return null;

  const averagePeople = Math.round(data.avgAttendees);
  const figures: Figure[] = [
    {
      label: "Meetings held",
      value: String(data.heldCount),
      hint: `of ${data.totalMeetings} booked in total`,
      icon: <CalendarCheck />,
      tone: "blue",
    },
    {
      label: "Total cost",
      value: data.costVisible ? money(data.heldCost) : "Hidden",
      hint: costHint(data),
      icon: <Wallet />,
      tone: "green",
      onOpen: data.costVisible ? () => setIsBreakdownOpen(true) : undefined,
    },
    {
      label: "Time logged",
      value: duration(data.loggedMinutes),
      hint: `${duration(data.heldMinutes)} of meetings held`,
      icon: <Timer />,
      tone: "cyan",
    },
    {
      label: "Average meeting",
      value: data.costVisible ? money(data.avgCostPerMeeting) : duration(data.avgMinutes),
      hint: data.costVisible
        ? `${duration(data.avgMinutes)} with about ${averagePeople} people`
        : `about ${averagePeople} people in the room`,
      icon: <ChartLine />,
      tone: "purple",
    },
    {
      label: "Still upcoming",
      value: String(data.upcomingCount),
      hint: data.upcomingCount ? `${duration(data.upcomingMinutes)} already in the diary` : "nothing booked ahead",
      icon: <CalendarClock />,
      tone: "indigo",
    },
    {
      label: "Awaiting timesheets",
      value: String(data.awaitingTimesheets),
      hint: data.awaitingTimesheets ? "held with no cost yet" : "every held meeting is logged",
      icon: <Hourglass />,
      tone: stateColors.awaiting,
    },
    {
      label: "Cancelled",
      value: String(data.cancelledCount),
      hint: data.cancelledCount ? "called off, still on the record" : "none called off",
      icon: <CircleX />,
      tone: stateColors.cancelled,
    },
    {
      label: "People involved",
      value: String(data.internalAttendees + data.externalAttendees),
      hint: `${data.internalAttendees} from the team${data.externalAttendees ? `, ${data.externalAttendees} client-side` : ""}`,
      icon: <Users />,
      tone: "slate",
    },
  ];

  return (
    <section aria-label="Meeting figures" className="@container flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 @4xl:grid-cols-4">
        {figures.map(({ onOpen, ...figure }) => (
          <StatCard
            key={figure.label}
            {...figure}
            {...(onOpen && {
              interactive: true,
              role: "button",
              tabIndex: 0,
              onClick: onOpen,
              onKeyDown: (event: KeyboardEvent) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                onOpen();
              },
            })}
          />
        ))}
      </div>
      <div className="text-xs text-muted-foreground">
        <p>{modeSentence(data)}</p>
        {data.awaitingTimesheets > 0 && (
          <p>
            {heldMeetings(data.awaitingTimesheets)} without logged time {data.awaitingTimesheets === 1 ? "is" : "are"} not
            in the total. Cost comes from the timesheets attendees file.
          </p>
        )}
        {data.costVisible && data.costliestMeeting && (
          <p>
            The most expensive was <strong className="text-foreground">{data.costliestMeeting.title}</strong>, at{" "}
            {money(data.costliestMeeting.cost)}.
          </p>
        )}
        {data.costVisible && data.externalAttendees > 0 && (
          <p>Cost covers your team's time only; client attendees are not on payroll.</p>
        )}
      </div>

      <FormDialog
        open={isBreakdownOpen}
        onOpenChange={setIsBreakdownOpen}
        title="Total meeting cost"
        description={`${money(data.heldCost)} across ${heldMeetings(data.heldCount)}`}
        icon={<Wallet />}
        size="lg"
      >
        <div className="grid gap-6 md:grid-cols-2">
          <CostList
            title="By person"
            emptyText="No attendee costs to show."
            rows={data.byEmployee.map((employee) => ({
              id: employee.employeeId,
              name: employee.name,
              detail: employee.monthlySalary == null
                ? undefined
                : `${money(employee.monthlySalary)}/mo ÷ ${employee.daysInMonth} days ÷ ${employee.workingHours}h`,
              cost: employee.cost,
            }))}
          />
          <CostList
            title="By meeting"
            emptyText="No meetings to show."
            rows={data.byMeeting.map((meeting) => ({
              id: meeting.id,
              name: meeting.title,
              detail: `${formatDateTime(meeting.startDate)} · ${duration(meeting.minutes)}, ${meeting.attendees} attending`,
              cost: meeting.cost,
            }))}
          />
        </div>
      </FormDialog>
    </section>
  );
}
