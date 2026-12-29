// Define all valid events and their payload(optional) types for event emitter
export type AppEventMap = {
    userRaisedRequestSubmitted: { formId: string }; 
    weekendColor: { color: string }; 
    reimbursementRecords: { records: any };
    reimbursementChanged: { action: string; employeeId?: string };
    holidayUpdated: { id: string };
    holidayDeleted: { id: string };
    leadStatusCreated: { id: string };
    leadStatusUpdated: { id: string };
    leadStatusDeleted: { id: string };
    leadReferralTypeCreated: { id: string };
    leadReferralTypeUpdated: { id: string };
    leadReferralTypeDeleted: { id: string };
    leadDirectSourceCreated: { id: string };
    leadDirectSourceUpdated: { id: string };
    leadDirectSourceDeleted: { id: string };
    leadCancellationReasonCreated: { id: string };
    leadCancellationReasonUpdated: { id: string };
    leadPoStatusCreated: { id: string };
    leadPoStatusUpdated: { id: string };
    leadPoStatusDeleted: { id?: string };

    paymentPlanCreated: { id: string };
    paymentPlanUpdated: { id: string };
    paymentPlanDeleted: { id: string };

    meetingScheduleCreated: { id: string };
    meetingScheduleUpdated: { id: string };
    meetingScheduleDeleted: { id: string };

    projectCategoryCreated: { id: string };
    projectCategoryUpdated: { id: string };
    projectCategoryDeleted: { id: string };
    projectSubcategoryCreated: { id: string };
    projectSubcategoryUpdated: { id: string };
    projectSubcategoryDeleted: { id: string };
    projectServiceCreated: { id: string };
    projectServiceUpdated: { id: string };
    projectServiceDeleted: { id: string };
    projectStatusCreated: { id: string };
    projectStatusUpdated: { id: string };
    projectStatusDeleted: { id: string };
    companyTypeCreated: { id: string };
    companyTypeUpdated: { id: string };
    companyTypeDeleted: { id: string };
    contactRoleTypeCreated: { id: string };
    contactRoleTypeUpdated: { id: string };
    contactRoleTypeDeleted: { id: string };
    contactStatusCreated: { id: string };
    contactStatusUpdated: { id: string };
    contactStatusDeleted: { id: string };
    subServiceCreated: { id: string };
    companyCreated: { id: string };
    companyServiceCreated: { id: string };
    companyServiceUpdated: { id: string };
    companyServiceDeleted: { id: string };
    branchCreated: { id: string };
    clientContactUpdated: { id: string };
    ratingFactorCreated: { id: string };
    ratingFactorUpdated: { id: string };
    ratingFactorDeleted: { id: string };
    stakeholderCreated: { id: string };
    stakeholderUpdated: { id: string };
    stakeholderDeleted: { id: string };
    meetingUpdated: { id: string };
    meetingDeleted: { id: string };

    leadCreated: { id: string };
    // `lead` rides along when the saver already has the server's fresh copy, so the
    // detail page can skip a refetch. Optional — emitters that only know the id still work.
    leadUpdated: { id: string; lead?: any };
    leadDeleted: { id: string };

    projectCreated: { id: string };
    projectUpdated: { id: string };
    projectDeleted: { id: string };

    taskStatusCreated: { id: string };
    taskStatusUpdated: { id: string };
    // taskStatusDeleted: { id: string };
    taskPriorityCreated: { id: string };
    taskPriorityUpdated: { id: string };
    // taskPriorityDeleted: { id: string };
    presetTaskCreated: { id: string };
    presetTaskUpdated: { id: string };
    presetTaskDeleted: { id: string };
    taskStageCreated: { id: string };
    taskStageUpdated: { id: string };
    taskStageDeleted: { id: string };
    
    timesheetDeleted: { id: string };
    closeChartDialogModal: Record<string, never>;
    chartSettingsUpdated: Record<string, never>;

    NewTimeLogFromCreated: { id?: string };
    organizationProfileUpdated: Record<string, never>;
    leaveManagementRequestCreated: { requestId: string };
    leaveManagementRequestUpdated: { requestId: string };
    leaveRequestCreated: { leaveId: string };
    leaveRequestUpdated: { leaveId: string };
    /** An approval instance was decided or cancelled — approvals queues and badges refetch. */
    approvalUpdated: { instanceId?: string };
    /** The Inbox page reloaded, usually after the user acted on something in it. */
    inboxChanged: Record<string, never>;
    /** An admin changed what the signed-in person may see. */
    accessChanged: Record<string, never>;
    addonLeavesAllowanceUpdated: Record<string, never>;
    leaveOptionsUpdated: Record<string, never>;
    organizationConfigCreated: { type: string };
    organizationConfigUpdated: { id: string };
    employeeConfigCreated: { type: string };
    employeeConfigUpdated: { id: string };
    attendanceRequestCreated: { id: string; employeeId?: string };
    attendanceRequestUpdated: { id: string };
    attendanceRequestApproved: { id: string };
    attendanceRequestRejected: { id: string };
    faqCreated: { id: string };
    faqUpdated: { id: string };
    faqDeleted: { id: string };
    dashboardSettingsUpdated: { sections: any[] };
    biometricDeviceUpdated: { branchIds?: string[] };
    attendanceUpdated: { date?: string; employeeId?: string; branchIds?: string[]; source?: string };
    /** A recruitment pipeline change (application created/moved/archived/restored). */
    recruitmentUpdated: { action: string; applicationId?: string; requisitionId?: string };
  };

  export type AppEventKey = keyof AppEventMap;
  
  export const EVENT_KEYS = {
    userRaisedRequestSubmitted: 'userRaisedRequestSubmitted',
    weekendColor: 'weekendColor',
    reimbursementRecords: 'reimbursementRecords',
    reimbursementChanged: 'reimbursementChanged',
    holidayUpdated: 'holidayUpdated',
    holidayDeleted: 'holidayDeleted',
    leadStatusCreated: 'leadStatusCreated',
    leadStatusUpdated: 'leadStatusUpdated',
    leadStatusDeleted: 'leadStatusDeleted',
    leadReferralTypeCreated: 'leadReferralTypeCreated',
    leadReferralTypeUpdated: 'leadReferralTypeUpdated',
    leadReferralTypeDeleted: 'leadReferralTypeDeleted',
    leadDirectSourceCreated: 'leadDirectSourceCreated',
    leadDirectSourceUpdated: 'leadDirectSourceUpdated',
    leadDirectSourceDeleted: 'leadDirectSourceDeleted',
    leadCancellationReasonCreated: 'leadCancellationReasonCreated',
    leadCancellationReasonUpdated: 'leadCancellationReasonUpdated',
    leadPoStatusCreated: 'leadPoStatusCreated',
    leadPoStatusUpdated: 'leadPoStatusUpdated',
    leadPoStatusDeleted: 'leadPoStatusDeleted',

    paymentPlanCreated: 'paymentPlanCreated',
    paymentPlanUpdated: 'paymentPlanUpdated',
    paymentPlanDeleted: 'paymentPlanDeleted',

    meetingScheduleCreated: 'meetingScheduleCreated',
    meetingScheduleUpdated: 'meetingScheduleUpdated',
    meetingScheduleDeleted: 'meetingScheduleDeleted',

    projectCategoryCreated: 'projectCategoryCreated',
    projectCategoryUpdated: 'projectCategoryUpdated',
    projectCategoryDeleted: 'projectCategoryDeleted',
    projectSubcategoryCreated: 'projectSubcategoryCreated',
    projectSubcategoryUpdated: 'projectSubcategoryUpdated',
    projectSubcategoryDeleted: 'projectSubcategoryDeleted',
    projectServiceCreated: 'projectServiceCreated',
    projectServiceUpdated: 'projectServiceUpdated',
    projectServiceDeleted: 'projectServiceDeleted',
    projectStatusCreated: 'projectStatusCreated',
    projectStatusUpdated: 'projectStatusUpdated',
    projectStatusDeleted: 'projectStatusDeleted',
    companyTypeCreated: 'companyTypeCreated',
    companyTypeUpdated: 'companyTypeUpdated',
    companyTypeDeleted: 'companyTypeDeleted',
    contactRoleTypeCreated: 'contactRoleTypeCreated',
    contactRoleTypeUpdated: 'contactRoleTypeUpdated',
    contactRoleTypeDeleted: 'contactRoleTypeDeleted',
    contactStatusCreated: 'contactStatusCreated',
    contactStatusUpdated: 'contactStatusUpdated',
    contactStatusDeleted: 'contactStatusDeleted',
    subServiceCreated: 'subServiceCreated',
    companyCreated: 'companyCreated',
    companyServiceCreated: 'companyServiceCreated',
    companyServiceUpdated: 'companyServiceUpdated',
    companyServiceDeleted: 'companyServiceDeleted',
    branchCreated: 'branchCreated',
    clientContactUpdated: 'clientContactUpdated',
    ratingFactorCreated: 'ratingFactorCreated',
    ratingFactorUpdated: 'ratingFactorUpdated',
    ratingFactorDeleted: 'ratingFactorDeleted',
    stakeholderCreated: 'stakeholderCreated',
    stakeholderUpdated: 'stakeholderUpdated',
    stakeholderDeleted: 'stakeholderDeleted',
    meetingUpdated: 'meetingUpdated',
    meetingDeleted: 'meetingDeleted',

    leadCreated: 'leadCreated',
    leadUpdated: 'leadUpdated',
    leadDeleted: 'leadDeleted',

    projectCreated: 'projectCreated',
    projectUpdated: 'projectUpdated',
    projectDeleted: 'projectDeleted',

    taskStatusCreated: 'taskStatusCreated',
    taskStatusUpdated: 'taskStatusUpdated',
    // taskStatusDeleted: 'taskStatusDeleted',
    taskPriorityCreated: 'taskPriorityCreated',
    taskPriorityUpdated: 'taskPriorityUpdated',

    // taskPriorityDeleted: 'taskPriorityDeleted',
    presetTaskCreated: 'presetTaskCreated',
    presetTaskUpdated: 'presetTaskUpdated',
    presetTaskDeleted: 'presetTaskDeleted',
    taskStageCreated: 'taskStageCreated',
    taskStageUpdated: 'taskStageUpdated',
    taskStageDeleted: 'taskStageDeleted',
    timesheetDeleted: 'timesheetDeleted',
    closeChartDialogModal: 'closeChartDialogModal',
    chartSettingsUpdated: 'chartSettingsUpdated',

    NewTimeLogFromCreated: 'NewTimeLogFromCreated',
    organizationProfileUpdated: 'organizationProfileUpdated',
    leaveManagementRequestCreated: 'leaveManagementRequestCreated',
    leaveManagementRequestUpdated: 'leaveManagementRequestUpdated',
    leaveRequestCreated: 'leaveRequestCreated',
    leaveRequestUpdated: 'leaveRequestUpdated',
    approvalUpdated: 'approvalUpdated',
    inboxChanged: 'inboxChanged',
    accessChanged: 'accessChanged',
    addonLeavesAllowanceUpdated: 'addonLeavesAllowanceUpdated',
    leaveOptionsUpdated: 'leaveOptionsUpdated',
    organizationConfigCreated: 'organizationConfigCreated',
    organizationConfigUpdated: 'organizationConfigUpdated',
    employeeConfigCreated: 'employeeConfigCreated',
    employeeConfigUpdated: 'employeeConfigUpdated',
    attendanceRequestCreated: 'attendanceRequestCreated',
    attendanceRequestUpdated: 'attendanceRequestUpdated',
    attendanceRequestApproved: 'attendanceRequestApproved',
    attendanceRequestRejected: 'attendanceRequestRejected',
    faqCreated: 'faqCreated',
    faqUpdated: 'faqUpdated',
    faqDeleted: 'faqDeleted',
    dashboardSettingsUpdated: 'dashboardSettingsUpdated',
    biometricDeviceUpdated: 'biometricDeviceUpdated',
    attendanceUpdated: 'attendanceUpdated',
    recruitmentUpdated: 'recruitmentUpdated',

  } as const satisfies Record<AppEventKey, AppEventKey>;