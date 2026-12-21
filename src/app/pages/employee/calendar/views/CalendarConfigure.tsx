import { Box } from '@mui/material'
import { Award, CalendarDays, Flag, Gift, Heart } from 'lucide-react'
import { type CSSProperties, useState } from 'react'

import GreetingsSettings from './GreetingsSettings'
import RenameHoliday from './RenameHoliday'
import WeekendsAndWorkingDays from './WeekendsAndWorkingDays'
import { type AppearanceSection, AppearanceSettings } from '@/components/calendar/AppearanceSettings'
import { Badge } from '@/ds/ui/badge'
import { DynamicIcon } from '@/ds/ui/dynamic-icon'

import { ConfigPageLayout, C, type ConfigTab } from '@/app/modules/configuration'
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
  SHOW_WEEKENDS_ON_CALENDAR,
  SHOW_HOLIDAYS_ON_CALENDAR,
} from '@/constants/configurations-key'

const TABS: ConfigTab[] = [
  { id: 'display', label: 'Event Display', icon: 'bi-palette' },
  { id: 'greetings', label: 'Greetings', icon: 'bi-envelope-paper-heart-fill' },
  { id: 'holidays', label: 'Public Holidays', icon: 'bi-calendar-heart' },
  { id: 'weekends', label: 'Weekends & Working Days', icon: 'bi-calendar-week' },
]

const SECTIONS: AppearanceSection[] = [
  {
    id: 'birthdays', tone: 'amber', icon: <Gift aria-hidden />,
    title: 'Birthdays', desc: 'Whose birthdays land on the calendar.',
    items: [
      { key: SHOW_BIRTHDAYS_INTERNAL, label: 'Current employees', desc: 'Everyone on the active roster.', sample: "[Name]'s Birthday" },
      { key: SHOW_BIRTHDAYS_INTERNAL_INACTIVE, label: 'Former employees', desc: 'People who have since left the company.', sample: "[Name]'s Birthday (Inactive Employee)" },
      { key: SHOW_BIRTHDAYS_EXTERNAL, label: 'External contacts', desc: 'Client, vendor and partner contacts.', sample: "[Name]'s Birthday" },
    ],
  },
  {
    id: 'work', tone: 'purple', icon: <Award aria-hidden />,
    title: 'Work Anniversaries', desc: 'Whose joining date is marked each year.',
    items: [
      { key: SHOW_ANNIVERSARIES_INTERNAL, label: 'Current employees', desc: 'Everyone on the active roster.', sample: "[Name]'s Work Anniversary" },
      { key: SHOW_ANNIVERSARIES_INTERNAL_INACTIVE, label: 'Former employees', desc: 'People who have since left the company.', sample: "[Name]'s Work Anniversary (Inactive Employee)" },
      { key: SHOW_ANNIVERSARIES_EXTERNAL, label: 'External contacts', desc: 'Client, vendor and partner contacts.', sample: "[Name]'s Anniversary" },
    ],
  },
  {
    id: 'marriage', tone: 'rose', icon: <Heart aria-hidden />,
    title: 'Marriage Anniversaries', desc: 'Whose wedding anniversary is marked each year.',
    items: [
      { key: SHOW_MARRIAGE_ANNIVERSARY_INTERNAL, label: 'Current employees', desc: 'Everyone on the active roster.', sample: "[Name]'s Marriage Anniversary" },
      { key: SHOW_MARRIAGE_ANNIVERSARY_INTERNAL_INACTIVE, label: 'Former employees', desc: 'People who have since left the company.', sample: "[Name]'s Marriage Anniversary (Inactive Employee)" },
      { key: SHOW_MARRIAGE_ANNIVERSARY_EXTERNAL, label: 'External contacts', desc: 'Client, vendor and partner contacts.', sample: "[Name]'s Marriage Anniversary" },
    ],
  },
  {
    id: 'weekends', tone: 'cyan', icon: <CalendarDays aria-hidden />,
    title: 'Weekends', desc: 'The icon in the corner of every Saturday and Sunday that is a day off.',
    items: [
      {
        key: SHOW_WEEKENDS_ON_CALENDAR, label: 'Weekends', desc: 'Saturdays and Sundays, as set on the Weekends & Working Days tab.',
        preview: ({ icon }) => (
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <DynamicIcon name={icon} aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            <span className="truncate">Saturday and Sunday</span>
          </div>
        ),
      },
    ],
  },
  {
    id: 'holidays', tone: 'green', icon: <Flag aria-hidden />,
    title: 'Public Holidays', desc: 'How public holidays appear on the workspace calendar.',
    items: [
      {
        key: SHOW_HOLIDAYS_ON_CALENDAR, label: 'Public holidays', desc: 'Holidays from the list on the Public Holidays tab.',
        preview: ({ color }) => (
          <Badge variant="custom" dot style={{ '--tone': color } as CSSProperties} className="max-w-full">
            <span className="truncate">[Holiday name]</span>
          </Badge>
        ),
      },
    ],
  },
]

function CalendarConfigure() {
  const [activeTab, setActiveTab] = useState<string>('display')

  return (
    <Box className="cfg-fade-in" sx={{ py: 3, backgroundColor: C.bgPage }}>
      <ConfigPageLayout tabs={TABS} activeTab={activeTab} onTabChange={setActiveTab}>
        {activeTab === 'display' && <AppearanceSettings sections={SECTIONS} />}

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
  )
}

export default CalendarConfigure
