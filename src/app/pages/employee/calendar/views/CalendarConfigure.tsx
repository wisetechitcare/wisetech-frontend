import { useEffect, useState } from 'react'
import { Box, Typography, useTheme } from '@mui/material'
import { alpha } from '@mui/material/styles'

import RenameHoliday from './RenameHoliday'
import WeekendsAndWorkingDays from './WeekendsAndWorkingDays'
import { DayMark, MeetingStateBadge } from '@/components/meetings/MeetingMarks'
import Loader from '@/app/modules/common/utils/Loader'
import CalendarConfigForm, { CalendarConfigItem } from './CalendarConfigForm'
import GreetingsSettings from './GreetingsSettings'
import { KTIcon } from '@/_metronic/helpers'
import {
  AutoGrid, GlassCard, SettingsSection, StatusBadge, TRIO, WtButton, type Trio,
} from '@/app/modules/common/components/ui'
import { AppIcon } from '@/app/modules/common/components/ui/AppIcon'

import {
  SHOW_BIRTHDAYS_INTERNAL,
  SHOW_BIRTHDAYS_INTERNAL_INACTIVE,
  SHOW_BIRTHDAYS_EXTERNAL,
  SHOW_ANNIVERSARIES_INTERNAL,
  SHOW_ANNIVERSARIES_INTERNAL_INACTIVE,
  SHOW_ANNIVERSARIES_EXTERNAL,
  SHOW_MARRIAGE_ANNIVERSARY_INTERNAL,
  SHOW_MARRIAGE_ANNIVERSARY_INTERNAL_INACTIVE,
  SHOW_MARRIAGE_ANNIVERSARY_EXTERNAL,
  SHOW_SATURDAY_ON_CALENDAR,
  SHOW_SUNDAY_ON_CALENDAR,
  SHOW_MEETINGS_ON_CALENDAR,
  SHOW_HOLIDAYS_ON_CALENDAR,
  MEETING_HALF_FREE_COLOR,
  MEETING_HALF_AM,
  MEETING_HALF_PM,
  MEETING_STATUS_CANCELLED,
  MEETING_STATUS_AWAITING,
  MEETING_STATUS_NOT_APPLICABLE,
  MEETING_STATUS_HELD,
  MEETING_TIMESHEET_FILLED,
  MEETING_TIMESHEET_PENDING,
} from '@/constants/configurations-key'
import { fetchConfiguration, createNewConfiguration, updateConfigurationById } from '@/services/company'
import { toneStyle } from '@/ds/lib/tone'
import { DEFAULT_HALF_COLORS, DEFAULT_HALF_LABELS, LIFECYCLE_DEFAULT_COLORS } from '@/lib/constants/meetings/meeting-colors'
import { DayHalf, TimesheetState } from '@/lib/utils/meetings/meeting-row'
import { apiErrorMessage } from '@/utils/apiError'
import { safeJsonParse } from '@/utils/safeJson'
import { ConfigPageLayout, C } from '@/app/modules/configuration'
import type { ConfigTab } from '@/app/modules/configuration'
import { errorConfirmation, successConfirmation } from '@/utils/modal'

const TABS: ConfigTab[] = [
  { id: 'display', label: 'Event Display', icon: 'bi-palette' },
  { id: 'greetings', label: 'Greetings', icon: 'bi-envelope-paper-heart-fill' },
  { id: 'holidays', label: 'Public Holidays', icon: 'bi-calendar-heart' },
  { id: 'weekends', label: 'Weekends & Working Days', icon: 'bi-calendar-week' },
]

interface EventItem {
  key: string
  label: string
  desc: string
  /** The title this setting gives an event on the calendar. */
  sample: string
  defaultColor: string
  defaultEnabled?: boolean
  /** Shown as this mark of the meetings calendar. */
  mark?: DayHalf | TimesheetState
  /** Only the two halves can be renamed. */
  defaultLabel?: string
  /** Shown as a meetings table row with this badge; empty means no badge. */
  rowBadge?: string
}

interface EventSection {
  id: string
  /** False for colours, which are always painted: the section offers a reset instead of a count. */
  showCount?: boolean
  tone: Trio
  icon: string
  title: string
  desc: string
  items: EventItem[]
}

const SECTIONS: EventSection[] = [
  {
    id: 'birthdays', tone: TRIO.amber, icon: 'gift',
    title: 'Birthdays', desc: 'Whose birthdays land on the calendar.',
    items: [
      { key: SHOW_BIRTHDAYS_INTERNAL, label: 'Current employees', desc: 'Everyone on the active roster.', sample: "[Name]'s Birthday", defaultColor: '#E91E63', defaultEnabled: true },
      { key: SHOW_BIRTHDAYS_INTERNAL_INACTIVE, label: 'Former employees', desc: 'People who have since left the company.', sample: "[Name]'s Birthday (Inactive Employee)", defaultColor: '#E91E63' },
      { key: SHOW_BIRTHDAYS_EXTERNAL, label: 'External contacts', desc: 'Client, vendor and partner contacts.', sample: "[Name]'s Birthday", defaultColor: '#0288D1' },
    ],
  },
  {
    id: 'work', tone: TRIO.purple, icon: 'award',
    title: 'Work Anniversaries', desc: 'Whose joining date is marked each year.',
    items: [
      { key: SHOW_ANNIVERSARIES_INTERNAL, label: 'Current employees', desc: 'Everyone on the active roster.', sample: "[Name]'s Work Anniversary", defaultColor: '#9C27B0', defaultEnabled: true },
      { key: SHOW_ANNIVERSARIES_INTERNAL_INACTIVE, label: 'Former employees', desc: 'People who have since left the company.', sample: "[Name]'s Work Anniversary (Inactive Employee)", defaultColor: '#9C27B0' },
      { key: SHOW_ANNIVERSARIES_EXTERNAL, label: 'External contacts', desc: 'Client, vendor and partner contacts.', sample: "[Name]'s Anniversary", defaultColor: '#F57C00' },
    ],
  },
  {
    id: 'marriage', tone: TRIO.rose, icon: 'heart',
    title: 'Marriage Anniversaries', desc: 'Whose wedding anniversary is marked each year.',
    items: [
      { key: SHOW_MARRIAGE_ANNIVERSARY_INTERNAL, label: 'Current employees', desc: 'Everyone on the active roster.', sample: "[Name]'s Marriage Anniversary", defaultColor: '#E64980', defaultEnabled: true },
      { key: SHOW_MARRIAGE_ANNIVERSARY_INTERNAL_INACTIVE, label: 'Former employees', desc: 'People who have since left the company.', sample: "[Name]'s Marriage Anniversary (Inactive Employee)", defaultColor: '#E64980' },
      { key: SHOW_MARRIAGE_ANNIVERSARY_EXTERNAL, label: 'External contacts', desc: 'Client, vendor and partner contacts.', sample: "[Name]'s Marriage Anniversary", defaultColor: '#AE3EC9' },
    ],
  },
  {
    id: 'weekend', tone: TRIO.cyan, icon: 'calendar-8',
    title: 'Weekend Display', desc: 'How Saturdays and Sundays are highlighted.',
    items: [
      { key: SHOW_SATURDAY_ON_CALENDAR, label: 'Saturday', desc: 'Marks every Saturday on the month grid.', sample: 'Saturday', defaultColor: '#FFB300' },
      { key: SHOW_SUNDAY_ON_CALENDAR, label: 'Sunday', desc: 'Marks every Sunday on the month grid.', sample: 'Sunday', defaultColor: '#F44336' },
    ],
  },
  {
    id: 'holidays', tone: TRIO.green, icon: 'flag',
    title: 'Public Holidays', desc: 'How public holidays appear on the workspace calendar.',
    items: [
      { key: SHOW_HOLIDAYS_ON_CALENDAR, label: 'Public holidays', desc: 'Holidays from the list on the Public Holidays tab.', sample: '[Holiday name]', defaultColor: '#1E3A8A', defaultEnabled: true },
    ],
  },
]

const MEETING_SECTIONS: EventSection[] = [
  {
    id: 'meetings', tone: TRIO.blue, icon: 'people',
    title: 'Meetings on the calendar', desc: 'Whether scheduled meetings show as calendar events.',
    items: [
      { key: SHOW_MEETINGS_ON_CALENDAR, label: 'Team meetings', desc: 'Meetings you organise or are invited to.', sample: '[Meeting title]', defaultColor: '#2196F3', defaultEnabled: true },
    ],
  },
  {
    id: 'availability', tone: TRIO.purple, icon: 'time', showCount: false,
    title: 'Half-day colours',
    desc: 'What each half of a day is called, and how it is coloured on the meetings calendar.',
    items: [
      { key: MEETING_HALF_FREE_COLOR, mark: DayHalf.AM, label: 'Nothing booked', desc: 'A half of the day with no meetings in it.', sample: 'No meetings', defaultColor: DEFAULT_HALF_COLORS.free, defaultEnabled: true },
      { key: MEETING_HALF_AM, mark: DayHalf.AM, defaultLabel: DEFAULT_HALF_LABELS.am, label: 'First half', desc: 'Meetings that start before noon.', sample: 'meetings', defaultColor: DEFAULT_HALF_COLORS.am, defaultEnabled: true },
      { key: MEETING_HALF_PM, mark: DayHalf.PM, defaultLabel: DEFAULT_HALF_LABELS.pm, label: 'Second half', desc: 'Meetings that start from noon onwards.', sample: 'meetings', defaultColor: DEFAULT_HALF_COLORS.pm, defaultEnabled: true },
    ],
  },
  {
    id: 'status', tone: TRIO.rose, icon: 'check-circle', showCount: false,
    title: 'Meeting status colours',
    desc: 'How each outcome is coloured in the meetings table. A scheduled meeting has no outcome yet, so its row stays plain.',
    items: [
      { key: MEETING_STATUS_CANCELLED, rowBadge: 'Cancelled', label: 'Cancelled', desc: 'Called off, and kept on the project record.', sample: 'Site walkthrough', defaultColor: LIFECYCLE_DEFAULT_COLORS.cancelled, defaultEnabled: true },
      { key: MEETING_STATUS_AWAITING, rowBadge: 'Awaiting Timesheets', label: 'Awaiting timesheets', desc: 'Held, but nobody has logged their time against it yet.', sample: 'Design review', defaultColor: LIFECYCLE_DEFAULT_COLORS.awaiting, defaultEnabled: true },
      { key: MEETING_STATUS_HELD, rowBadge: '', label: 'Held', desc: 'Went ahead, with time logged against it.', sample: 'Client call', defaultColor: LIFECYCLE_DEFAULT_COLORS.held, defaultEnabled: true },
      { key: MEETING_STATUS_NOT_APPLICABLE, rowBadge: 'N/A', label: 'Marked N/A', desc: 'Its log or MoM was marked N/A, so nothing is owed.', sample: 'Quick sync', defaultColor: LIFECYCLE_DEFAULT_COLORS.notApplicable, defaultEnabled: true },
    ],
  },
  {
    id: 'timesheets', tone: TRIO.cyan, icon: 'calendar-tick', showCount: false,
    title: 'Timesheet colours',
    desc: 'The mark a past day gets on the meetings calendar once its meetings are over.',
    items: [
      { key: MEETING_TIMESHEET_FILLED, mark: TimesheetState.FILLED, label: 'Timesheets filled', desc: 'Every attendee has logged their time.', sample: 'Timesheets filled', defaultColor: LIFECYCLE_DEFAULT_COLORS.filled, defaultEnabled: true },
      { key: MEETING_TIMESHEET_PENDING, mark: TimesheetState.PENDING, label: 'Timesheets pending', desc: 'At least one attendee still has to log their time.', sample: 'Timesheets pending', defaultColor: LIFECYCLE_DEFAULT_COLORS.pending, defaultEnabled: true },
    ],
  },
]

const CALENDAR_ITEMS = SECTIONS.flatMap((s) => s.items)
const MEETING_ITEMS = MEETING_SECTIONS.flatMap((s) => s.items)

const defaultSettings = (items: EventItem[]): Record<string, CalendarConfigItem> =>
  Object.fromEntries(items.map((i) => [i.key, {
    id: null, enabled: i.defaultEnabled ?? false, color: i.defaultColor, icon: '', label: '',
  }]))

const settingTitle = (section: EventSection, item: EventItem) =>
  section.title.toLowerCase() === item.label.toLowerCase()
    ? section.title
    : `${section.title} — ${item.label}`

interface EventGlyphProps {
  /** A system icon (`kt:name`) or an image URL; left out for a plain dot. */
  icon?: string
  color: string
}

function EventGlyph({ icon, color }: EventGlyphProps) {
  if (!icon) return <Box sx={{ width: 8, height: 8, borderRadius: 999, bgcolor: color, flexShrink: 0 }} />
  if (icon.startsWith('kt:')) {
    return (
      <Box sx={{ color, display: 'inline-flex', flexShrink: 0 }}>
        <KTIcon iconName={icon.slice(3)} className="fs-5" />
      </Box>
    )
  }
  return <Box component="img" src={icon} alt="" sx={{ width: 15, height: 15, objectFit: 'contain', flexShrink: 0 }} />
}

interface SettingPreviewProps {
  setting: CalendarConfigItem
  item: EventItem
}

interface MarkPreviewProps extends SettingPreviewProps {
  mark: DayHalf | TimesheetState
}

function MarkPreview({ setting, item, mark }: MarkPreviewProps) {
  const name = item.defaultLabel && (setting.label || item.defaultLabel)
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm">
      <DayMark mark={mark} color={setting.enabled ? setting.color : item.defaultColor} />
      <span className="truncate">{[name, item.sample].filter(Boolean).join(' ')}</span>
    </div>
  )
}

function StatusRowPreview({ setting, item }: SettingPreviewProps) {
  const color = setting.enabled ? setting.color : item.defaultColor
  return (
    <div
      style={toneStyle(color)}
      className="flex min-w-0 items-center gap-2 rounded-md border-s-4 border-s-tone-strong bg-(--tone)/15 px-2 py-1.5 text-sm"
    >
      <span className="truncate font-semibold">{item.sample}</span>
      {item.rowBadge && <MeetingStateBadge label={item.rowBadge} color={color} />}
    </div>
  )
}

function EventPreview({ setting, item }: SettingPreviewProps) {
  const dark = useTheme().palette.mode === 'dark'
  const base = {
    display: 'flex', alignItems: 'center', gap: 0.875, px: 1.25, py: 0.875,
    borderRadius: '9px', minWidth: 0,
  }

  if (!setting.enabled) {
    return (
      <Box sx={{ ...base, border: '1px dashed', borderColor: 'divider', color: 'text.disabled' }}>
        <KTIcon iconName="eye-slash" className="fs-6" />
        <Typography component="span" noWrap sx={{ fontSize: 12, fontWeight: 600 }}>
          Not shown on the calendar
        </Typography>
      </Box>
    )
  }
  return (
    <Box sx={{
      ...base,
      bgcolor: alpha(setting.color, dark ? 0.26 : 0.11),
      borderLeft: `3px solid ${setting.color}`,
      borderTopLeftRadius: '4px', borderBottomLeftRadius: '4px',
    }}>
      <EventGlyph icon={setting.icon} color={setting.color} />
      <Typography component="span" noWrap sx={{ fontSize: 12, fontWeight: 600, color: 'text.primary' }}>
        {item.sample}
      </Typography>
    </Box>
  )
}

interface EventSettingCardProps extends SettingPreviewProps {
  tone: Trio
  onOpen: () => void
}

function EventSettingCard({ item, setting, tone, onOpen }: EventSettingCardProps) {
  return (
    <GlassCard
      preset="tile"
      interactive
      component="button"
      onClick={onOpen}
      aria-label={`Configure ${item.label}`}
      sx={{
        p: 1.75, width: '100%', textAlign: 'left', cursor: 'pointer',
        display: 'flex', flexDirection: 'column', gap: 1.25,
        '&:focus-visible': { outline: `2px solid ${tone.c}`, outlineOffset: 2 },
        '&:hover .cfg-go': { color: tone.c },
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography component="span" sx={{ display: 'block', fontSize: 14.5, fontWeight: 700, color: 'text.primary', lineHeight: 1.3 }}>
          {item.label}
        </Typography>
        <Typography component="span" sx={{ display: 'block', fontSize: 12.5, color: 'text.secondary', lineHeight: 1.45, mt: 0.25 }}>
          {item.desc}
        </Typography>
      </Box>

      {item.mark
        ? <MarkPreview setting={setting} item={item} mark={item.mark} />
        : item.rowBadge !== undefined
          ? <StatusRowPreview setting={setting} item={item} />
          : <EventPreview setting={setting} item={item} />}

      <Box className="cfg-go" sx={{
        mt: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.5,
        color: 'text.secondary', transition: 'color .15s ease',
      }}>
        <Typography component="span" sx={{ fontSize: 12.5, fontWeight: 700, color: 'inherit' }}>Configure</Typography>
        <KTIcon iconName="arrow-right" className="fs-7" />
      </Box>
    </GlassCard>
  )
}

function useAppearanceSettings(items: EventItem[]) {
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [settings, setSettings] = useState<Record<string, CalendarConfigItem>>(() => defaultSettings(items));
  const [showModal, setShowModal] = useState<boolean>(false);
  const [modalTitle, setModalTitle] = useState<string>('');
  const [editingModuleKey, setEditingModuleKey] = useState<string>('');
  const [editingSetting, setEditingSetting] = useState<CalendarConfigItem | null>(null);
  const [editingTextLabel, setEditingTextLabel] = useState<{ caption: string; fallback: string } | undefined>();
  const [resetting, setResetting] = useState<string | null>(null);

  const loadConfigs = async () => {
    setIsLoading(true);
    try {
      // An unconfigured module answers 400, which must not discard the other settings.
      const entries = await Promise.all(items.map(async (item) => {
        const res = await fetchConfiguration(item.key).catch(() => null);
        const config = safeJsonParse(res?.data?.configuration?.configuration || '{}');
        return [item.key, {
          id: res?.data?.configuration?.id || null,
          enabled: config.enabled ?? (item.defaultEnabled ?? false),
          color: config.color || item.defaultColor,
          icon: config.icon || '',
          label: config.label || '',
        }] as const;
      }));
      setSettings(Object.fromEntries(entries));
    } catch (error) {
      console.error("Error loading configurations:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadConfigs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openEditModal = (section: EventSection, item: EventItem) => {
    setEditingModuleKey(item.key);
    setModalTitle(settingTitle(section, item));
    setEditingSetting(settings[item.key]);
    setEditingTextLabel(item.defaultLabel
      ? { caption: 'What this half is called', fallback: item.defaultLabel }
      : undefined);
    setShowModal(true);
  };

  const handleSaveSuccess = (updatedSetting: CalendarConfigItem) => {
    setSettings((prev) => ({ ...prev, [editingModuleKey]: updatedSetting }));
    setShowModal(false);
  };

  // Writes the defaults; it never deletes the saved rows.
  const resetSection = async (section: EventSection) => {
    setResetting(section.id);
    let message = 'Could not restore the defaults. Please try again.';
    let isError = true;
    try {
      const restored = await Promise.all(section.items.map(async (item) => {
        const current = settings[item.key];
        // The name goes back with the colour.
        const configuration = { enabled: true, color: item.defaultColor, icon: '', label: '' };
        const id = current?.id
          ? (await updateConfigurationById(current.id, { module: item.key, configuration }), current.id)
          : (await createNewConfiguration({ module: item.key, configuration }))?.data?.configuration?.id || null;
        return [item.key, { id, ...configuration }] as const;
      }));
      setSettings((prev) => ({ ...prev, ...Object.fromEntries(restored) }));
      isError = false;
      message = `${section.title} restored to defaults`;
    } catch (error) {
      message = apiErrorMessage(error, message);
    } finally {
      if (isError) {
        errorConfirmation(message);
      } else {
        successConfirmation(message);
      }
      setResetting(null);
    }
  };

  const renderSections = (key: string, list: EventSection[]) => (
    <Box key={key} className="cfg-fade-in" sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {list.map((section) => {
                const shown = section.items.filter((i) => settings[i.key]?.enabled).length;
                const summary = section.items.length === 1
                  ? (shown ? 'On calendar' : 'Hidden')
                  : `${shown} of ${section.items.length} on calendar`;
                const atDefaults = section.items.every((i) => settings[i.key]?.color === i.defaultColor);
                return (
                  <SettingsSection
                    key={section.id}
                    tone={section.tone}
                    icon={section.icon}
                    title={section.title}
                    description={section.desc}
                    action={section.showCount === false
                      ? (
                        <WtButton
                          ghost
                          disabled={atDefaults || resetting === section.id}
                          onClick={() => resetSection(section)}
                          startIcon={<AppIcon name="bi-arrow-counterclockwise" />}
                        >
                          {resetting === section.id ? 'restoring…' : atDefaults ? 'at defaults' : 'reset to defaults'}
                        </WtButton>
                      )
                      : <StatusBadge trio={shown ? TRIO.green : TRIO.slate} label={summary} />}
                  >
                    <AutoGrid min={264} gap={12}>
                      {section.items.map((item) => (
                        <EventSettingCard
                          key={item.key}
                          item={item}
                          tone={section.tone}
                          setting={settings[item.key]}
                          onOpen={() => openEditModal(section, item)}
                        />
                      ))}
                    </AutoGrid>
                  </SettingsSection>
                );
      })}
    </Box>
  );

  return {
    isLoading,
    showModal,
    setShowModal,
    editingSetting,
    editingModuleKey,
    modalTitle,
    editingTextLabel,
    handleSaveSuccess,
    renderSections,
  };
}

function CalendarConfigure() {
  const [activeTab, setActiveTab] = useState<string>('display');
  const appearance = useAppearanceSettings(CALENDAR_ITEMS);

  if (appearance.isLoading) {
    return <Loader />;
  }

  return (
    <>
      <Box className="cfg-fade-in" sx={{ py: 3, backgroundColor: C.bgPage }}>
        <ConfigPageLayout
          tabs={TABS}
          activeTab={activeTab}
          onTabChange={setActiveTab}
        >
          {activeTab === 'display' && appearance.renderSections('display', SECTIONS)}

          {activeTab === 'greetings' && (
            <div key="greetings" className="cfg-fade-in">
              <GreetingsSettings />
            </div>
          )}

          {activeTab === 'holidays' && (
            <div key="holidays" className="cfg-fade-in">
              <RenameHoliday />
            </div>
          )}

          {activeTab === 'weekends' && (
            <div key="weekends" className="cfg-fade-in">
              <WeekendsAndWorkingDays />
            </div>
          )}
        </ConfigPageLayout>
      </Box>

      <CalendarConfigForm
        show={appearance.showModal}
        onClose={() => appearance.setShowModal(false)}
        initialData={appearance.editingSetting}
        moduleKey={appearance.editingModuleKey}
        title={appearance.modalTitle}
        textLabel={appearance.editingTextLabel}
        onSuccess={appearance.handleSaveSuccess}
      />
    </>
  );
}

export function MeetingsAppearancePanel() {
  const appearance = useAppearanceSettings(MEETING_ITEMS);

  if (appearance.isLoading) {
    return <Loader />;
  }

  return (
    <>
      <Box className="cfg-fade-in" sx={{ py: 1, backgroundColor: C.bgPage }}>
        {appearance.renderSections('meetings', MEETING_SECTIONS)}
      </Box>
      <CalendarConfigForm
        show={appearance.showModal}
        onClose={() => appearance.setShowModal(false)}
        initialData={appearance.editingSetting}
        moduleKey={appearance.editingModuleKey}
        title={appearance.modalTitle}
        textLabel={appearance.editingTextLabel}
        onSuccess={appearance.handleSaveSuccess}
      />
    </>
  );
}

export default CalendarConfigure
