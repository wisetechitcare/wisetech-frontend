import CustomCalendar from '../CustomCalendar';
import ModuleTabBar, { TabItem } from "@app/modules/common/components/ModuleTabBar";
import Holidays from './admin/Holidays';
import Meetings from './views/Meetings';
import { PageTitle } from '@metronic/layout/core';
import CalendarConfigure from './views/CalendarConfigure';
import { hasPermission } from "@utils/authAbac";
import { permissionConstToUseWithHasPermission, resourceNameMapWithCamelCase } from "@constants/statistics";
import { useTabRoute } from '@app/hooks/useTabRoute';

// Tab icons are `bi-*` names, the same ones the aside menu uses (see useNavigation.ts `fontIcon`).
// ModuleTabBar draws the matching Lucide icon.
function Calendar() {
  const tabItems: TabItem[] = [
    {
      title: "Calendar",
      component: <CustomCalendar />,
      icon: 'bi-calendar-event',
    },
    ...(hasPermission(resourceNameMapWithCamelCase.meeting, permissionConstToUseWithHasPermission.readOwn) ? [
    {
      title: "Meetings",
      component: <Meetings />,
      icon: 'bi-people',
    }]:[]),
    ...(hasPermission(resourceNameMapWithCamelCase.holiday, permissionConstToUseWithHasPermission.readOwn) ? [
    {
      title: "Holidays",
      component: <Holidays />,
      icon: 'bi-calendar2-check',
    }]:[]),
    ...(hasPermission(resourceNameMapWithCamelCase.holiday, permissionConstToUseWithHasPermission.editOthers) ? [{
      title: "Configure",
      component: <CalendarConfigure/>,
      icon: 'bi-gear',
    }] : [])
  ];

  /**
   * The tab is the URL (`/employees/calendar/meetings`), so it survives a refresh, a shared
   * link, and the remount the header does at the mobile breakpoint. A meeting clicked on the
   * Calendar tab still lands on the Meetings tab — CustomCalendar navigates to that path, and
   * old `?tab=Meetings` links are rewritten to it by the hook.
   *
   * The base is spelled out rather than derived: the first tab's slug is `calendar`, which is
   * also this page's own last path segment, so the hook could not tell the two apart.
   */
  const { activeTab, setActiveTab } = useTabRoute('/employees/calendar', tabItems.map((t) => t.title));

  const calendarBreadcrumbs = [
    {
      title: 'Employees',
      path: '/employees',
      isSeparator: false,
      isActive: false,
    },
    {
      title: '',
      path: '',
      isSeparator: true,
      isActive: false,
    },
  ];

  return (
    <>
      <PageTitle breadcrumbs={calendarBreadcrumbs}>
        Calendar
      </PageTitle>
      <ModuleTabBar tabItems={tabItems} activeTab={activeTab} onTabChange={setActiveTab} hideScrollButtons accessSection="calendar" />
    </>
  )
}

export default Calendar