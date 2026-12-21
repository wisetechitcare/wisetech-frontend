import { CalendarCheck, CircleCheck, Clock, LayoutGrid, Users } from 'lucide-react';

import { type AppearanceItem, type AppearanceSection, AppearanceSettings } from '@/components/calendar/AppearanceSettings';
import { AppearanceBadge } from '@/components/calendar/AppearanceBadge';
import { DayMark, MeetingStateBadge } from '@/components/meetings/MeetingMarks';

import {
  MEETING_HALF_AM,
  MEETING_HALF_FREE_COLOR,
  MEETING_HALF_PM,
  MEETING_KIND_CANCELLED,
  MEETING_KIND_GENERAL,
  MEETING_KIND_PROJECT,
  MEETING_KIND_SITE_VISIT,
  MEETING_STATUS_AWAITING,
  MEETING_STATUS_CANCELLED,
  MEETING_STATUS_HELD,
  MEETING_STATUS_NOT_APPLICABLE,
  MEETING_TIMESHEET_FILLED,
  MEETING_TIMESHEET_PENDING,
  SHOW_MEETINGS_ON_CALENDAR,
} from '@/constants/configurations-key';
import { toneStyle } from '@/ds/lib/tone';
import { DEFAULT_MARK_ICONS } from '@/lib/constants/meetings/meeting-colors';
import type { Appearance } from '@/lib/utils/calendar/appearance-setting';
import { MEETING_KIND_META } from '@/lib/utils/meetings/meeting-types';

const markPreview = (name: (setting: Appearance) => string) => (setting: Appearance) => (
  <div className="flex min-w-0 items-center gap-2 text-sm">
    <DayMark icon={setting.icon || DEFAULT_MARK_ICONS.am} color={setting.color} />
    <span className="truncate">{name(setting)}</span>
  </div>
);

/** A meetings table row; `badge` empty means a row with no badge. */
const statusRowPreview = (sample: string, badge: string) => ({ color }: Appearance) => (
  <div
    style={toneStyle(color)}
    className="flex min-w-0 items-center gap-2 rounded-md border-s-4 border-s-tone-strong bg-tone-strong/15 px-2 py-1.5 text-sm"
  >
    <span className="truncate font-semibold">{sample}</span>
    {badge && <MeetingStateBadge label={badge} color={color} />}
  </div>
);

const kindItem = (key: string, label: string, desc: string, isCancelled = false): AppearanceItem => ({
  key, label, desc,
  preview: ({ color, icon }) => <AppearanceBadge color={color} icon={icon} label={label} isStruck={isCancelled} />,
});

const SECTIONS: AppearanceSection[] = [
  {
    id: 'meetings', tone: 'blue', icon: <Users aria-hidden />,
    title: 'Meetings on the calendar', desc: 'Whether scheduled meetings show on the workspace calendar.',
    items: [
      { key: SHOW_MEETINGS_ON_CALENDAR, label: 'Team meetings', desc: 'Meetings you organise or are invited to.', sample: '[Meeting title]' },
    ],
  },
  {
    id: 'kinds', tone: 'amber', icon: <LayoutGrid aria-hidden />,
    title: 'Meeting types', desc: 'The colour and icon of each meeting on the meetings calendar, and in its legend.',
    items: [
      kindItem(MEETING_KIND_PROJECT, MEETING_KIND_META.PROJECT.label, 'Meetings that belong to a project.'),
      kindItem(MEETING_KIND_GENERAL, MEETING_KIND_META.GENERAL.label, 'Meetings outside any project.'),
      kindItem(MEETING_KIND_SITE_VISIT, MEETING_KIND_META.SITE_VISIT.label, 'Visits to a site.'),
      kindItem(MEETING_KIND_CANCELLED, 'Cancelled', 'Any meeting that was called off.', true),
    ],
  },
  {
    id: 'availability', tone: 'purple', icon: <Clock aria-hidden />,
    title: 'Half-day colours',
    desc: 'What each half of a day is called, and how it is marked on the meetings calendar.',
    items: [
      { key: MEETING_HALF_FREE_COLOR, label: 'Nothing booked', desc: 'A half of the day with no meetings in it.', preview: markPreview(() => 'No meetings') },
      { key: MEETING_HALF_AM, label: 'First half', desc: 'Meetings that start before noon.', preview: markPreview(({ label }) => `${label} meetings`) },
      { key: MEETING_HALF_PM, label: 'Second half', desc: 'Meetings that start from noon onwards.', preview: markPreview(({ label }) => `${label} meetings`) },
    ],
  },
  {
    id: 'status', tone: 'rose', icon: <CircleCheck aria-hidden />,
    title: 'Meeting status colours',
    desc: 'How each outcome is coloured in the meetings table. A scheduled meeting has no outcome yet, so its row stays plain.',
    items: [
      { key: MEETING_STATUS_CANCELLED, label: 'Cancelled', desc: 'Called off, and kept on the project record.', preview: statusRowPreview('Site walkthrough', 'Cancelled') },
      { key: MEETING_STATUS_AWAITING, label: 'Awaiting timesheets', desc: 'Held, but nobody has logged their time against it yet.', preview: statusRowPreview('Design review', 'Awaiting Timesheets') },
      { key: MEETING_STATUS_HELD, label: 'Held', desc: 'Went ahead, with time logged against it.', preview: statusRowPreview('Client call', '') },
      { key: MEETING_STATUS_NOT_APPLICABLE, label: 'Marked N/A', desc: 'Its log or MoM was marked N/A, so nothing is owed.', preview: statusRowPreview('Quick sync', 'N/A') },
    ],
  },
  {
    id: 'timesheets', tone: 'cyan', icon: <CalendarCheck aria-hidden />,
    title: 'Timesheet colours',
    desc: 'The mark a past day gets on the meetings calendar once its meetings are over.',
    items: [
      { key: MEETING_TIMESHEET_FILLED, label: 'Timesheets filled', desc: 'Every attendee has logged their time.', preview: markPreview(() => 'Timesheets filled') },
      { key: MEETING_TIMESHEET_PENDING, label: 'Timesheets pending', desc: 'At least one attendee still has to log their time.', preview: markPreview(() => 'Timesheets pending') },
    ],
  },
];

export function MeetingsAppearancePanel() {
  return (
    <div className="py-2">
      <AppearanceSettings sections={SECTIONS} />
    </div>
  );
}
