export const LEAVE_MANAGEMENT = 'leave management';
/** When false, on-site check-ins are never marked late */
export const ENFORCE_ONSITE_DEADLINE_KEY = 'Enforce Onsite Deadline';
export const GRACE_TIME_ON_SITE_KEY = 'Grace Time - On Site';
/**
 * Master policy switch inside the leave-management config (Attendance Settings →
 * "On-site, Holiday & Weekend Settings for late attendance"). Stored as "1" / "0".
 * When "1", NO late mark is given for on-site, holiday or weekend check-ins — it
 * outranks ENFORCE_ONSITE_DEADLINE_KEY and the company shift+grace rule.
 * Must match backend services/utils/onsiteGraceResolver.ts.
 * NOTE: distinct from ON_SITE_HOLIDAY_WEEKEND_KEY below, which is the camelCase
 * form field name, not the stored config key.
 */
export const ONSITE_HOLIDAY_WEEKEND_EXEMPTION_KEY =
  'On-site, Holiday & Weekend Settings for late attendance';
/**
 * When "1", an On-site or Hybrid check-in/check-out does NOT land in attendance directly —
 * it becomes a pending attendance request on the approval workflow, and the real attendance
 * row is written only once it is approved. Default OFF.
 * Must match backend services/utils/onsiteGraceResolver.ts.
 */
export const REQUIRE_SITE_HYBRID_APPROVAL_KEY =
  'Require Approval for Site & Hybrid Attendance';
/** No late mark the day after a work day that ran past LATE_NIGHT_WAIVER_TIME_KEY.
 *  Must match backend utils/lateNightWaiver.ts. */
export const LATE_NIGHT_WAIVER_KEY = 'Late Night Waiver';
export const LATE_NIGHT_WAIVER_TIME_KEY = 'Late Night Waiver Time';
export const GROSS_PAY = 'grossPay';
export const DEDUCTIONS = 'deductions';
export const EXCLUDE_FROM_LATE_ATTENDANCE = 'excludeFromLateAttendance';
export const PAYMENT_MODE = 'paymentMode';
export const PAY_BASIS = 'payBasis';
export const PROFESSIONAL_FEES_ENABLED_LIST = 'professionalFeesEmployees';
export const CUSTOM_SALARY = 'custom';
export const SANDWICH_LEAVE_KEY = 'sandwichLeaveSettings';
export const DATE_SETTINGS_KEY = 'dateSettings';
/** Multi-type auto-allocation policy: probation, priority order, cumulative overflow.
 *  Must match backend LEAVE_POLICY_MODULE in utils/leavePolicyConfig.ts. */
export const LEAVE_POLICY_KEY = 'leave policy';
export const LOAN_KEY = 'loan';
export const LEAVE_ATTENDANCE_KEY = 'leaveAttendance';
export const DISABLE_LAUNCH_DEDUCTION_TIME_KEY = 'disableLaunchDeductionTime';
export const RESTRICT_ATTENDANCE_TO_7_DAYS_KEY = 'restrictAttendanceTo7Days';
export const ON_SITE_HOLIDAY_WEEKEND_KEY = 'onSiteHolidayWeekendSettings';
export const SHOW_BIRTHDAY_ON_CALENDAR='showBirthdaysOnCalendar';
export const SHOW_WORK_ANIVERSARY_ON_CALENDAR='showWorkAniversaryOnCalendar';
export const SHOW_BIRTHDAYS_INTERNAL='showBirthdaysInternal';
export const SHOW_BIRTHDAYS_INTERNAL_INACTIVE='showBirthdaysInternalInactive';
export const SHOW_BIRTHDAYS_EXTERNAL='showBirthdaysExternal';
export const SHOW_ANNIVERSARIES_INTERNAL='showAnniversariesInternal';
export const SHOW_ANNIVERSARIES_INTERNAL_INACTIVE='showAnniversariesInternalInactive';
export const SHOW_ANNIVERSARIES_EXTERNAL='showAnniversariesExternal';
export const SHOW_MARRIAGE_ANNIVERSARY_INTERNAL='showMarriageAnniversaryInternal';
export const SHOW_MARRIAGE_ANNIVERSARY_INTERNAL_INACTIVE='showMarriageAnniversaryInternalInactive';
export const SHOW_MARRIAGE_ANNIVERSARY_EXTERNAL='showMarriageAnniversaryExternal';

/**
 * Automated greeting emails. ONE row for the whole feature, unlike the calendar display
 * settings above which are one row per toggle — those are edited one at a time through a
 * shared modal, this is a single form saved together.
 *
 * Shape: { enabled, sendTime: 'HH:mm', includeEmployees, includeContacts }.
 * Must match GREETINGS_KEY in the backend services/greetings/greetingConfig.ts.
 */
export const GREETINGS_KEY = 'greetings';
// Saturday and Sunday had a switch each. Weekends replaced them; they are read only until Weekends is saved.
export const SHOW_SATURDAY_ON_CALENDAR='showSaturdayOnCalendar';
export const SHOW_SUNDAY_ON_CALENDAR='showSundayOnCalendar';
// One icon for every weekly off, Saturday and Sunday alike ({enabled, icon}).
export const SHOW_WEEKENDS_ON_CALENDAR='showWeekendsOnCalendar';
export const SHOW_MEETINGS_ON_CALENDAR='showMeetingsOnCalendar';
// The meeting calendar's availability scale — the colour of a half-day at each load.
// One key per step rather than one blob, so each reuses the same colour editor every
// other calendar setting already uses.
export const MEETING_HALF_FREE_COLOR='meetingHalfFreeColor';
// Colour says WHICH HALF, not how many meetings. A count-based ramp (one / two-or-more) made
// a busy morning and a busy afternoon indistinguishable, which is the one comparison this
// grid exists to make. Each row also carries the half's NAME, so "AM"/"PM" can be renamed
// without touching the code.
export const MEETING_HALF_AM='meetingHalfAm';
export const MEETING_HALF_PM='meetingHalfPm';
// What a meeting's OUTCOME looks like in the meetings table — one key per state.
// The saved colour is the row's left edge; the tint behind the row and the ink on the badge
// are both derived from it, so one picked colour cannot produce a row and a badge that
// disagree, and a dark pick cannot leave the badge unreadable.
export const MEETING_STATUS_CANCELLED='meetingStatusCancelled';
export const MEETING_STATUS_AWAITING='meetingStatusAwaiting';
export const MEETING_STATUS_NOT_APPLICABLE='meetingStatusNotApplicable';
export const MEETING_STATUS_HELD='meetingStatusHeld';
// A PAST meeting on the meetings calendar, by whether every internal attendee has logged
// time against it. Same {enabled, color} shape; the chip tint is derived from the colour.
export const MEETING_TIMESHEET_FILLED='meetingTimesheetFilled';
export const MEETING_TIMESHEET_PENDING='meetingTimesheetPending';
// Each kind of meeting, and a cancelled one, on the meetings calendar and in its legend ({color, icon}).
export const MEETING_KIND_PROJECT='meetingKindProject';
export const MEETING_KIND_GENERAL='meetingKindGeneral';
export const MEETING_KIND_SITE_VISIT='meetingKindSiteVisit';
export const MEETING_KIND_CANCELLED='meetingKindCancelled';
// Public-holiday appearance on the workspace calendar ({enabled, color}): a Badge with a dot.
// enabled defaults to TRUE when unset — holidays always showed historically.
export const SHOW_HOLIDAYS_ON_CALENDAR='showHolidaysOnCalendar';


// Leads
export const SHOW_LEADS_STATUS_CHART='showLeadsStatusChart';
export const SHOW_LEADS_BY_SERVICE_CHART='showLeadsByServiceChart';
export const SHOW_LEADS_MONTHLY_LEADS_BY_STATUS='showLeadsMonthlyLeadsByStatus';
export const SHOW_LEADS_BY_PROJECT_CATEGORY_CHART='showLeadsByProjectCategory';
export const SHOW_LEADS_BY_SOURCE_CHART='showLeadsBySourceChart';
export const SHOW_LEADS_FROM_REFERRAL_SOURCES_CHART='showLeadsFromReferralSourcesChart';
export const SHOW_LEADS_FROM_DIRECT_SOURCES_CHART='showLeadsFromDirectSourcesChart';
export const SHOW_LEADS_BY_PROJECT_SUB_CATEGORY_CHART='showLeadsByProjectSubCategory';
export const SHOW_LEADS_BY_LOCATION_CHART='showLeadsByLocationChart';
export const SHOW_TOP_LEADS='showTopLeads';
export const SHOW_LEADS_BY_COMPANY_TYPE_CHART='showLeadsByCompanyType';


// Projects
export const SHOW_PROJECTS_STATUS_CHART='showProjectsStatusChart';
export const SHOW_PROJECTS_BY_SERVICE_CHART='showProjectsByServiceChart';
export const SHOW_PROJECTS_BY_TEAM_CHART='showProjectsByTeamChart';
export const SHOW_PROJECTS_BY_LOCATION_CHART='showProjectsByLocationChart';
export const SHOW_PROJECTS_BY_PROJECT_CATEGORY_CHART='showProjectsByProjectCategory';
export const SHOW_PROJECTS_BY_PROJECT_SUB_CATEGORY_CHART='showProjectsByProjectSubCategory';
export const SHOW_PROJECTS_BY_MONTHLY_PROJECT_STATUS_CHART='showProjectsMonthlyProjectStatusChart';

// Companies
export const SHOW_COMPANIES_BY_TYPE_CHART='showCompaniesByTypeChart';
export const SHOW_COMPANIES_BY_ROLES_CHART='showCompaniesByRolesChart';
export const SHOW_COMPANIES_BY_LOCATION_CHART='showCompaniesByLocationChart';
export const SHOW_COMPANIES_BY_STATUS_CHART='showCompaniesByStatusChart';


export const PROJECT_CHART_SETTINGS_MODAL_TYPE = {
    LEAD: "lead",
    PROJECT: "project",
    COMPANY: "company"
}

// Dashboard
export const DASHBOARD_SETTINGS='dashboardSettings';