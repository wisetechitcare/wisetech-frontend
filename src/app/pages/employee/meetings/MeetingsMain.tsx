/**
 * Dedicated Meetings workspace (sidebar). Same ModuleTabBar / useTabRoute pattern as Calendar.
 * Reuses MeetingDialog + MeetingsList for scheduling; minutes live on the MOM tab.
 */
import { useMemo } from 'react';
import ModuleTabBar, { TabItem } from '@app/modules/common/components/ModuleTabBar';
import { PageTitle } from '@metronic/layout/core';
import { useTabRoute } from '@app/hooks/useTabRoute';
import CalendarMeetingsTab from '../calendar/views/Meetings';
import MeetingsOverviewTab from './tabs/MeetingsOverviewTab';
import MeetingsAgendaHubTab from './tabs/MeetingsAgendaHubTab';
import MeetingsConfigureTab from './tabs/MeetingsConfigureTab';
import { MeetingsLayout } from '@/lib/utils/meetings/meeting-row';

// Who may open this page is decided by the route's SectionGuard (Read on Meetings); which tabs
// show is decided by ModuleTabBar from the same section (Access → Meetings → Advanced).
function MeetingsMain() {
  // Stable tab elements — recreating <MeetingsAgendaHubTab /> each render remounts the hub
  // and clears search / selection state while typing.
  const tabItems: TabItem[] = useMemo(
    () => [
      { title: 'Overview', component: <MeetingsOverviewTab />, icon: 'bi-speedometer2' },
      { title: 'All Meetings', component: <CalendarMeetingsTab fixedLayout={MeetingsLayout.TABLE} />, icon: 'bi-people' },
      { title: 'Agenda', label: 'MOM', component: <MeetingsAgendaHubTab />, icon: 'bi-list-check' },
      { title: 'Configure', component: <MeetingsConfigureTab />, icon: 'bi-gear' },
    ],
    [],
  );

  const { activeTab, setActiveTab } = useTabRoute(
    '/employees/meetings',
    tabItems.map((t) => t.title),
  );

  return (
    <>
      <PageTitle>Meetings</PageTitle>
      <ModuleTabBar
        tabItems={tabItems}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        hideScrollButtons
        accessSection="meetings"
      />
    </>
  );
}

export default MeetingsMain;
