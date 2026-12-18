import axios from "axios";
import { invalidateRequestCache } from "./_requestCache";
import { api } from "@/lib/apiClient";
import { EMPLOYEE } from "@constants/api-endpoint";
import { ICheckInPayload, ICheckOutPayload, IValidateTokenInOut, ILeaveRequest, IReimbursementsCreate, IGrossPayDeductions, IPayment, AttendanceRequest, Attendance, ApprovedAttendanceRequest, IGrossPayConfiguration, IGrossPayConfigurationResponse, IGrossPayConfigurationHistoryResponse, IValidationResult, DynamicFieldConfig, IDeductionConfiguration, IDeductionConfigurationResponse, IDeductionConfigurationHistoryResponse, LeaveDocument } from "@models/employee";
import dayjs, { Dayjs } from "dayjs";
const API_BASE_URL = import.meta.env.VITE_APP_WISE_TECH_BACKEND;

export const fetchLeaveAllocations = async (employeeId?: string) => {
  try {
    if (!employeeId) return [];

    const data = await fetchEmployeeLeaveBalance(employeeId);
    return data;
  } catch (err) {
    console.error("fetchLeaveAllocations error:", err);
    return [];
  }
};

export const fetchAllKpiScores = async (startDate: string, endDate: string) => {
  return api.get('/api/employee/kpi/score/all', { startDate, endDate });
};

/** Filters the employee list understands server-side. All optional. */
export interface EmployeeListParams {
    isActive?: boolean;
    branchId?: string;
    companyId?: string;
    departmentId?: string;
    designationId?: string;
    payType?: string;
    search?: string;
    sort?: { id: string; desc: boolean };
}

const employeeListQuery = (p: EmployeeListParams): URLSearchParams => {
    const q = new URLSearchParams();
    if (p.isActive !== undefined) q.append('isActive', String(p.isActive));
    for (const k of ['branchId', 'companyId', 'departmentId', 'designationId', 'payType', 'search'] as const) {
        const v = p[k];
        if (v) q.append(k, v);
    }
    if (p.sort?.id) {
        q.append('sortBy', p.sort.id);
        q.append('sortOrder', p.sort.desc ? 'desc' : 'asc');
    }
    return q;
};

/**
 * Server-paginated employee list.
 *
 * Separate from {@link fetchAllEmployees} on purpose — that one has 27 callers (pickers,
 * lookups, dropdowns) that need every row, and the API only paginates when page/limit are
 * actually sent. Returns `counts` for the status tabs, derived in SQL from the same
 * filters, so they stay correct across pages.
 */
export const fetchEmployeesPage = async (page: number, limit: number, params: EmployeeListParams = {}) => {
    try {
        const q = employeeListQuery(params);
        q.append('page', String(page));
        q.append('limit', String(limit));
        const { data } = await axios.get(`${API_BASE_URL}/${EMPLOYEE.GET_ALL_EMPLOYEE}?${q.toString()}`);
        return data;
    } catch (error) {
        throw error;
    }
};

/**
 * Distinct filter-dropdown values, scoped by the same filters as the list.
 * A paginated table can no longer build these from its loaded rows.
 */
export const fetchEmployeeFacets = async (params: EmployeeListParams = {}) => {
    try {
        const q = employeeListQuery(params);
        const suffix = q.toString() ? `?${q.toString()}` : '';
        const { data } = await axios.get(`${API_BASE_URL}/${EMPLOYEE.GET_ALL_EMPLOYEE}/facets${suffix}`);
        return data;
    } catch (error) {
        throw error;
    }
};

/**
 * @param isActive filter to employed staff. OMITTING IT RETURNS EVERYONE, exited
 *                 included — the server applies no where clause at all when it is
 *                 undefined.
 * @param from,to  the window "employed" is judged against (YYYY-MM-DD). Defaults to
 *                 today server-side, which is wrong for any period-scoped screen: a board
 *                 showing 1-31 August must judge who was employed during August. Pass the
 *                 screen's real range, exactly as payroll passes its run month.
 */
export const fetchAllEmployees = async (isActive?: boolean, from?: string, to?: string) => {
    try {
        let endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ALL_EMPLOYEE}`;

        const params = new URLSearchParams();
        if (isActive !== undefined) params.set('isActive', String(isActive));
        // `startDate`/`endDate`, NOT `from`/`to`.
        //
        // The server parses this window with the shared `parseOptionalDateRange`,
        // which reads those two names — every other ranged endpoint uses them.
        // Sent as from/to it matched nothing, so the period was silently dropped
        // and "active" fell back to meaning active TODAY. That is why a
        // historical month still hid people who had since left, and why the
        // caller in admin Overview that already passed a range had no effect.
        if (from && to) { params.set('startDate', from); params.set('endDate', to); }
        if ([...params].length) endpoint += `?${params.toString()}`;

        const { data } = await axios.get(endpoint);
        return data;
    } catch (error) {
        throw error;
    }
}

export const fetchEmployeesByBranch = async (branchId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_EMPLOYEES_BY_BRANCH}?branchId=${branchId}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (error) {
        throw error;
    }
}

export const fetchAllEmployeesSelectedData = async () => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ALL_EMPLOYEE_SELECTED_DATA}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (error) {
        throw error;
    }
}

export const createTodo = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_TODOS}`;
        const { data } = await axios.post(endpoint, payload);
        return { data };
    }
    catch (error) {
        throw error;
    }
}

export const getTodo = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_TODOS}?employeeId=${employeeId}`;
        const { data } = await axios.get(endpoint);
        return { data };
    }
    catch (error) {
        throw error;
    }
}

export const updateTodo = async (employeeId: string, todoId: string, payload: { description?: string; status?: string }) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_TODOS}`;
        const response = await axios.put(endpoint, { employeeId, todoId, ...payload });
        return response.data;
    } catch (error) {
        if (axios.isAxiosError(error)) {
            console.error("Error updating todo:", error.response?.data || error.message);
        } else {
            console.error("Error updating todo:", error);
        }
        throw error;
    }
};

export const deleteTodo = async (employeeId: string, todoId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.DELETE_TODOS}`;
        const response = await axios.delete(`${endpoint}?employeeId=${employeeId}&todoId=${todoId}`);
        return response.data;
    }
    catch (error) {
        throw error;
    }
}

export const createMeetings = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_MEETINGS}`;
        const response = await axios.post(endpoint, payload);
        return response.data;
    } catch (error) {
        throw error;
    }
}

export const getMeetings = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/api/employee/meetings?employeeId=${employeeId}`;
        const response = await axios.get(endpoint);
        return response.data;
    } catch (error) {
        throw error;
    }
};

/** Who was on a meeting, who has said they attended, and whose time is in. */
export const getMeetingAttendance = async (meetingId: string, employeeId?: string) => {
    try {
        const endpoint = `${API_BASE_URL}/api/employee/meetings/attendance?meetingId=${meetingId}`
            + (employeeId ? `&employeeId=${employeeId}` : '');
        const response = await axios.get(endpoint);
        return response.data;
    } catch (error) {
        throw error;
    }
};

/** Record whether somebody attended. Returns the refreshed roster. */
export const setMeetingAttendance = async (
    meetingId: string, employeeId: string, attended: boolean, actorId: string, reason?: string,
) => {
    try {
        const endpoint = `${API_BASE_URL}/api/employee/meetings/attendance`;
        const response = await axios.put(endpoint, { meetingId, employeeId, attended, actorId, ...(reason ? { reason } : {}) });
        return response.data;
    } catch (error) {
        throw error;
    }
};

/** MY reminders on a meeting. Reminders are per person — this only ever answers for me. */
export const getMyMeetingReminders = async (meetingId: string, employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/api/employee/meetings/reminders?meetingId=${meetingId}&employeeId=${employeeId}`;
        const response = await axios.get(endpoint);
        return response.data;
    } catch (error) {
        throw error;
    }
};

/** Replace MY reminders on a meeting. An empty array turns them off. */
export const setMyMeetingReminders = async (meetingId: string, employeeId: string, minutes: number[]) => {
    try {
        const endpoint = `${API_BASE_URL}/api/employee/meetings/reminders`;
        const response = await axios.put(endpoint, { meetingId, employeeId, minutes });
        return response.data;
    } catch (error) {
        throw error;
    }
};

/** Projects this person may schedule a meeting on: their internal-team and managed ones. */
export const getMeetingProjects = async () => {
    try {
        const endpoint = `${API_BASE_URL}/api/employee/meetings/projects`;
        const response = await axios.get(endpoint);
        return response.data;
    } catch (error) {
        throw error;
    }
};

/**
 * The ids of every lead that has at least one live meeting.
 *
 * One call for a whole table: the Leads list only needs to know WHETHER a lead has a meeting,
 * and asking per row would be a request per lead. Cancelled meetings are excluded server-side —
 * a cancelled meeting is the state of having nothing booked.
 */
export const getMeetingLeadIds = async () => {
    try {
        const endpoint = `${API_BASE_URL}/api/employee/meetings/lead-ids`;
        const response = await axios.get(endpoint);
        return response.data;
    } catch (error) {
        throw error;
    }
};

/** Cancel a meeting, or restore one. A status write — the row stays in the project record. */
export const setMeetingCancelled = async (
    meetingId: string, employeeId: string, cancelled: boolean, reason?: string, scope?: string,
) => {
    try {
        const endpoint = `${API_BASE_URL}/api/employee/meetings/cancel`;
        const response = await axios.patch(endpoint, { meetingId, employeeId, cancelled, reason, scope });
        return response.data;
    } catch (error) {
        throw error;
    }
};

/** Cost + attendance analysis of a project's meetings. Cost fields come back null when the
 *  caller lacks finance.view at an aggregate scope — the counts still arrive. */
export const getProjectMeetingAnalytics = async (projectId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/api/employee/meetings/project-analytics?projectId=${projectId}`;
        const response = await axios.get(endpoint);
        return response.data;
    } catch (error) {
        throw error;
    }
};

// Meetings linked to a project (lead) — names come pre-resolved from the backend
export const getMeetingsByProject = async (projectId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/api/employee/meetings/by-project?projectId=${projectId}`;
        const response = await axios.get(endpoint);
        return response.data;
    } catch (error) {
        throw error;
    }
};

// Meetings an employee organized or participates in (full history). Meetings they were marked
// absent from are left out unless `includeAbsent` asks for them (the calendar does).
export const getMeetingsByEmployee = async (targetEmployeeId: string, { includeAbsent = false }: { includeAbsent?: boolean } = {}) => {
    try {
        const endpoint = `${API_BASE_URL}/api/employee/meetings/by-employee?targetEmployeeId=${targetEmployeeId}`
            + (includeAbsent ? '&includeAbsent=true' : '');
        const response = await axios.get(endpoint);
        return response.data;
    } catch (error) {
        throw error;
    }
};

// Meetings where a contact is an external participant
export const getMeetingsByContact = async (contactId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/api/employee/meetings/by-contact?contactId=${contactId}`;
        const response = await axios.get(endpoint);
        return response.data;
    } catch (error) {
        throw error;
    }
};

export const updateMeeting = async (meetingId: string, employeeId: string, updateData: any, scope?: string) => {
    try {
        // `scope` (THIS | FOLLOWING | ALL) applies to a repeating meeting.
        const endpoint = `${API_BASE_URL}/api/employee/meetings?meetingId=${meetingId}&employeeId=${employeeId}${scope ? `&scope=${scope}` : ''}`;
        const response = await axios.put(endpoint, updateData);
        return response.data;
    } catch (error) {
        throw error;
    }
};

export interface MeetingDeletionImpact {
    meetingTitle: string;
    attendanceCount: number;
    agendaItemCount: number;
    timesheetCount: number;
    momLineCount: number;
    minutesCount: number;
    siteReportCount: number;
    /** What must be removed before the meeting can be deleted. Empty = it can be. */
    blockers: string[];
    /** How long a deleted meeting stays restorable. */
    archiveDays: number;
}

export const getMeetingDeletionImpact = async (meetingId: string) => {
    const endpoint = `${API_BASE_URL}/api/employee/meetings/deletion-impact?meetingId=${meetingId}`;
    const response = await axios.get(endpoint);
    return response.data?.data as MeetingDeletionImpact;
};

export interface ArchivedMeeting {
    id: string;
    title: string;
    startDate: string;
    endDate: string;
    meetingType: string;
    visitNo: number | null;
    seriesId: string | null;
    archivedAt: string;
    archiveReason: string | null;
    /** When the purge job removes it for good. */
    purgeOn: string;
}

export const getArchivedMeetings = async () => {
    const response = await axios.get(`${API_BASE_URL}/api/employee/meetings/archived`);
    return response.data;
};

export const restoreArchivedMeeting = async (meetingId: string) => {
    const response = await axios.post(`${API_BASE_URL}/api/employee/meetings/archived/${meetingId}/restore`);
    return response.data;
};

export const deleteMeeting = async (
    meetingId: string,
    employeeId: string,
    scope?: string,
    opts?: { reason?: string },
) => {
    try {
        const endpoint = `${API_BASE_URL}/api/employee/meetings?meetingId=${meetingId}&employeeId=${employeeId}${scope ? `&scope=${scope}` : ''}`;
        const response = await axios.delete(endpoint, { data: opts });
        return response.data;
    } catch (error) {
        throw error;
    }
};


export const fetchEmployeesOnLeaveToday = async (dateToday?: string) => {
    try {
        let endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ALL_LEAVES}`;
        if (dateToday) {
            endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ALL_LEAVES}?dateToday=${dateToday}`;
        }
        const { data } = await axios.get(endpoint);
        return data;
    } catch (error) {
        throw error;
    }
};

// Approved leaves overlapping [from, to] (YYYY-MM-DD), company-scoped. Returns
// { data: { leaveRecords: [{ employeeId, dateFrom, dateTo, isHalfDay, leaveType, employee }] } }.
// Powers weekly/monthly Overview On-Leave / Absent stats.
export const fetchEmployeesOnLeaveRange = async (from: string, to: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ALL_LEAVES}?from=${from}&to=${to}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (error) {
        throw error;
    }
}

export const fetchCurrentEmployeeByUserId = async (userId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_EMPLOYEE_BY_ID}?userId=${userId}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchCurrentEmployeeByEmpId = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_EMPLOYEE_BY_ID}?employeeId=${employeeId}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const sendAttendanceRequestResetLimit = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.EMAIL_ATTENDANCE_REQUEST_LIMIT_RESET}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const getAttendanceRequestLimitResetRequests = async (companyId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ATTENDANCE_REQUEST_LIMIT_RESET_REQUESTS}?companyId=${companyId}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const approveAttendanceRequestLimitReset = async (requestId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.APPROVE_ATTENDANCE_REQUEST_LIMIT_RESET}`;
        const { data } = await axios.post(endpoint, { requestId });
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const rejectAttendanceRequestLimitReset = async (requestId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.REJECT_ATTENDANCE_REQUEST_LIMIT_RESET}`;
        const { data } = await axios.post(endpoint, { requestId });
        return data;
    }
    catch (err) {
        throw err;
    }
}

/**
 * The company's configured onboarding document types — the SAME list the
 * Company → Onboarding Docs screen manages (`fetchOnboardingDocs`), read here so
 * the wizard's Upload Documents section stays a view of that configuration
 * rather than a second, drifting list.
 *
 * `companyId` is optional only as a safety net: the backend's `where` clause
 * SKIPS an undefined companyId, so omitting it returns every company's document
 * types. Always pass one when it can be resolved.
 */
export const fetchDocumentsField = async (companyId?: string) => {
    try {
        const base = `${API_BASE_URL}/${EMPLOYEE.GET_ONBOARDING_DOC_LIST}`;
        const endpoint = companyId ? `${base}?companyId=${encodeURIComponent(companyId)}` : base;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const createNewEmployee = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_EMPLOYEE}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const createBankDetails = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_BANK_DETAILS}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const createAddressDetails = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_ADDRESS_DETAILS}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const createPreviousExperienceDetails = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_PREVIOUS_EXPERIENCE}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const createEducationalDetails = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_EDUCATIONAL_DETAILS}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const createRejoinHistoryDetails = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_REJOIN_HISTORY}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const createEmergencyContacts = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_EMERGENCY_CONTACTS}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const createDocumentsDetails = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_DOCUMENTS_DETAILS}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchAttendanceDetails = async (employeeId: string, month: number, year: number) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ATTENDANCE_BY_EMP_ID}?employeeId=${employeeId}&month=${month}&year=${year}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const saveCheckIn = async (payload: ICheckInPayload) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_EMPLOYEE_ATTENDANCE}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const validateTokenInOut = async (payload: IValidateTokenInOut) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.VALIDATE_IN_OUT_TOKEN}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const saveCheckOut = async (payload: ICheckOutPayload) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.MARK_CHECKOUT_ATTENDANCE}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchWizardData = async (employeeId: string, filteredFields: boolean) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_WIZARD_DATA}?employeeId=${employeeId}&filteredFields=${filteredFields}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const updateEmployee = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_EMPLOYEE_BY_ID}?id=${id}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

// ── Check-in cutoff overrides (bulk manage modal) ────────────────────────────
export interface ICheckinDeadlineItem {
    employeeId: string;
    deadline: string; // 24h "HH:MM" (branch timezone)
}
export interface ICheckinDeadlineBulkResponse {
    overrides: ICheckinDeadlineItem[];
    companyCheckinTime: string | null;
}
/** One item for the bulk save; enabled:false clears the employee's override. */
export interface ICheckinDeadlineSaveItem {
    employeeId: string;
    enabled: boolean;
    deadline: string | null;
}

const checkinDeadlineOverridesUrl = `${API_BASE_URL}/${EMPLOYEE.CHECKIN_DEADLINE_OVERRIDES_BULK}`;

export const fetchCheckinDeadlineOverrides = async (): Promise<ICheckinDeadlineBulkResponse> => {
    const { data } = await axios.get(checkinDeadlineOverridesUrl);
    return data?.data as ICheckinDeadlineBulkResponse;
};

export const saveCheckinDeadlineOverrides = async (items: ICheckinDeadlineSaveItem[]) => {
    const { data } = await axios.put(checkinDeadlineOverridesUrl, { items });
    return data;
};

export const updateEmergencyContact = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_EMERGENCY_CONTACT_BY_ID}?id=${id}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const createEmergencyDetails = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_EMERGENCY_DETAILS}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const updateEmergencyDetails = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_EMERGENCY_DETAILS_BY_ID}?id=${id}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchEmergencyDetails = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_EMERGENCY_DETAILS}${employeeId}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const updateAddressDetails = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_ADDRESS_DETAILS_BY_ID}?id=${id}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const updateBankDetails = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_BANK_DETAILS_BY_ID}?id=${id}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const updatePreviousExpDetails = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_PREVIOUS_EXPERIENCE_BY_ID}?id=${id}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const updateEducationalDetails = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_EDUCATIONAL_DETAILS_BY_ID}?id=${id}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchQualificationMasters = async () => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_QUALIFICATION_MASTER}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const createQualificationMaster = async (payload: { name: string }) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_QUALIFICATION_MASTER}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const updateQualificationMaster = async (id: string, payload: { name: string }) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_QUALIFICATION_MASTER(id)}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const deleteQualificationMaster = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.DELETE_QUALIFICATION_MASTER(id)}`;
        const { data } = await axios.delete(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const updateRejoinHistoryDetails = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_REJOIN_HISTORY_BY_ID}?id=${id}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const deleteAllRejoinHistoryByEmployeeId = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.DELETE_ALL_REJOIN_HISTORY_BY_EMPLOYEE_ID}?employeeId=${employeeId}`;
        const { data } = await axios.delete(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const updateDocumentDetails = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_DOCUMENTS_DETAILS_BY_ID}?id=${id}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const updateOnboardingDocumentDetailsById = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_ONBOARDING_DOCUMENT_DETAILS_BY_ID}?id=${id}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const checkAttendanceMarked = async (date: any, employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CHECK_ATTENDANCE_MARKED}?date=${date}&employeeId=${employeeId}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchEmployeeProfileData = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_WIZARD_DATA}?employeeId=${employeeId}&filteredFields=true`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

/* ── Document vault ───────────────────────────────────────────────────────────
   Two reads behind the Documents module. The directory is the HR landing list;
   the vault is everything held on ONE person, joined server-side from the five
   tables that each store a file next to the data it belongs to. */

export interface DocumentsDirectoryEntry {
    id: string;
    /** Human-facing code (e.g. "WT-60"). */
    employeeCode: string | null;
    name: string;
    avatar: string | null;
    dateOfJoining: string | null;
    dateOfExit: string | null;
    /** Employment-window status, resolved server-side with the shared predicate. */
    isCurrentlyActive: boolean;
    jobProfile: string | null;
    branch: { id: string; name: string } | null;
    subOrganization: { id: string; name: string } | null;
    documentCount: number;
    lastUpdatedAt: string | null;
}

export type VaultDocumentCategory = 'photo' | 'onboarding' | 'identity' | 'signature' | 'bank' | 'education';

export interface VaultDocument {
    id: string;
    category: VaultDocumentCategory;
    title: string;
    subtitle: string | null;
    path: string;
    fileName: string | null;
    identityNumber: string | null;
    uploadedAt: string | null;
}

export interface DocumentVault {
    employee: {
        id: string;
        /** Human-facing code (e.g. "WT-60"). */
        employeeCode: string | null;
        name: string;
        email: string | null;
        avatar: string | null;
        jobProfile: string | null;
        dateOfJoining: string | null;
        dateOfExit: string | null;
        branch: { id: string; name: string } | null;
        subOrganization: { id: string; name: string } | null;
    };
    documents: VaultDocument[];
}

export const fetchDocumentsDirectory = async (params: {
    subOrganizationId?: string;
    branchId?: string;
    search?: string;
    /** 'active' (still employed) or 'inactive' (has left). Omit for everyone. */
    status?: 'active' | 'inactive';
} = {}) => {
    try {
        const query = new URLSearchParams();
        if (params.subOrganizationId) query.set('subOrganizationId', params.subOrganizationId);
        if (params.branchId) query.set('branchId', params.branchId);
        if (params.search) query.set('search', params.search);
        if (params.status) query.set('status', params.status);

        const suffix = query.toString() ? `?${query}` : '';
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_DOCUMENTS_DIRECTORY}${suffix}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
};

/**
 * `employeeId` may be the literal "me", which the backend resolves to the caller.
 * That is what the employee's OWN Documents screen uses — it never sends an id, so
 * it can never be pointed at somebody else.
 */
export const fetchDocumentVault = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_DOCUMENT_VAULT}/${employeeId}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
};

/* ── Employee ID card ─────────────────────────────────────────────────────────
   The print-ready card for one employee, every field sourced from the onboarding
   record. The photo and org logo arrive as base64 `data:` URIs rather than S3 URLs
   — the card is rasterised to PNG through a <canvas> for the download, and a
   cross-origin image would taint that canvas and make `toBlob()` throw. */
export interface EmployeeIdCardDetails {
    id: string;
    fullName: string;
    employeeCode: string | null;
    designation: string | null;
    department: string | null;
    branch: string | null;
    /** ISO `YYYY-MM-DD`. Format for display with `formatDate` at the render site. */
    dateOfJoining: string | null;
    /** As stored, WITHOUT its country code — merge with `formatPhoneWithCode`. */
    phone: string | null;
    /** Country dial code, e.g. "91". Renders as a `+91` prefix, not a suffix. */
    phoneCountryCode: string | null;
    email: string | null;
    /** Stored token, e.g. "AB_POS" — map with `formatBloodGroup` before display. */
    bloodGroup: string | null;
    emergencyContactName: string | null;
    emergencyContactNumber: string | null;
    photo: string | null;
    isActive: boolean;
}

export interface EmployeeIdCardOrganization {
    name: string | null;
    logo: string | null;
    /**
     * The logo's intrinsic dimensions, read server-side from its header. The card
     * needs them to size the logo box itself: SVG's own auto-fitting aligns a raster
     * logo and an SVG logo differently, so two sub-organizations whose marks are in
     * different formats would not share a left edge. Null when unreadable — the card
     * then falls back to letting the browser fit it.
     */
    logoWidth: number | null;
    logoHeight: number | null;
}

export interface EmployeeIdCardPayload {
    employee: EmployeeIdCardDetails;
    organization: EmployeeIdCardOrganization;
}

/**
 * `employeeId` may be the literal "me", which the backend resolves to the caller —
 * that is how an employee pulls their own card without a cross-employee permission.
 */
export const fetchEmployeeIdCard = async (employeeId: string): Promise<EmployeeIdCardPayload> => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_EMPLOYEE_ID_CARD}/${employeeId}`;
        const { data } = await axios.get(endpoint);
        return data.data as EmployeeIdCardPayload;
    } catch (err) {
        throw err;
    }
};

/* ── Birthday card ────────────────────────────────────────────────────────────
   One payload for both audiences. `kind` is 'employee' or 'contact'; the id is the
   USER's for an employee (the calendar's birthday events are built from the users
   list, where the date of birth lives) and the contact's own for a contact.

   Photo and logo arrive as base64 `data:` URIs for the same reason the ID card's do —
   the card is rasterised to PNG through a <canvas>, and a cross-origin S3 image would
   taint it and make `toBlob()` throw. */
export type BirthdayCardKind = 'employee' | 'contact';

export interface BirthdayCardPerson {
    id: string;
    name: string;
    /** Base64 `data:` URI, or null — the card falls back to an initials monogram. */
    photo: string | null;
    /**
     * ISO `YYYY-MM-DD`, or null when none is on file. Only contacts can be null: the
     * column is optional for them and NOT NULL for employees. A null drops the age
     * line and the card greets them by name alone.
     */
    dateOfBirth: string | null;
    /** Designation for an employee, "Role · Company" for a contact. */
    subtitle: string | null;
}

export interface BirthdayCardPayload {
    person: BirthdayCardPerson;
    /** Same shape the ID card uses — the sub-organization's mark, or the group's. */
    organization: EmployeeIdCardOrganization;
}

export const fetchBirthdayCard = async (kind: BirthdayCardKind, id: string): Promise<BirthdayCardPayload> => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_BIRTHDAY_CARD}/${kind}/${encodeURIComponent(id)}`;
        const { data } = await axios.get(endpoint);
        return data.data as BirthdayCardPayload;
    } catch (err) {
        throw err;
    }
};

export type BirthdayCardOrientation = 'portrait' | 'landscape';

/**
 * The card as a finished PNG, drawn by the server.
 *
 * Fetched as a blob rather than pointed at with an `<img src>` because the API is behind
 * a bearer token and an image element sends no Authorization header.
 *
 * `scale` 1 is the artboard's own size — 1080 x 1350 portrait — and is what the preview
 * and the greeting email use. `scale` 2 is for a download, which gets zoomed into.
 */
export const fetchBirthdayCardImage = async (
    kind: BirthdayCardKind,
    id: string,
    orientation: BirthdayCardOrientation = 'portrait',
    scale: 1 | 2 = 1,
): Promise<Blob> => {
    const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_BIRTHDAY_CARD}/${kind}/${encodeURIComponent(id)}/image`;
    const { data } = await axios.get(endpoint, {
        params: { orientation, scale },
        responseType: 'blob',
    });
    return data as Blob;
};

/**
 * Send the birthday card to yourself, to see the real email before anyone else does.
 *
 * Resolves to the address it was sent to, which is not always the one the caller expects:
 * the job prefers a company address over a personal one.
 */
export const sendBirthdayCardTest = async (): Promise<string> => {
    const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_BIRTHDAY_CARD}/test-send`;
    const { data } = await axios.post(endpoint);
    return data?.data?.sentTo as string;
};

/** One recorded pass of the greeting job. */
export interface GreetingRun {
    id: string;
    ranAt: string;
    trigger: 'cron' | 'manual';
    /**
     * How many people the job looked at before matching birthdays.
     *
     * The number that matters most when something is wrong. Zero considered means the
     * roster query matched nobody, which looks identical to a quiet day from every other
     * column.
     */
    considered: number;
    matched: number;
    sent: number;
    skipped: number;
    failed: number;
    error: string | null;
}

export const fetchGreetingRuns = async (): Promise<GreetingRun[]> => {
    const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_BIRTHDAY_CARD}/runs`;
    const { data } = await axios.get(endpoint);
    return (data?.data?.runs ?? []) as GreetingRun[];
};

/**
 * Run the job now, without waiting for the configured time.
 *
 * Skips the clock only. The feature switch, the birthday match and the once-a-year claim
 * all still apply, so this cannot send anyone a second card.
 */
export const runGreetingsNow = async (): Promise<Omit<GreetingRun, 'id' | 'ranAt' | 'error'>> => {
    const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_BIRTHDAY_CARD}/run-now`;
    const { data } = await axios.post(endpoint);
    return data?.data?.result;
};

/**
 * Every document for one employee as a single zip.
 *
 * The archive is built on the SERVER — zipping in the browser would mean fetching
 * each file from S3 with JavaScript, which needs a CORS grant per origin and fails
 * outright on any object that is not public. Comes back as a blob so the caller can
 * hand it straight to a download.
 */
/**
 * One document's bytes, served from our own origin as an attachment.
 *
 * Not a direct S3 link: the browser IGNORES `<a download>` on a cross-origin URL and
 * navigates to the file instead, so a PDF opened in a tab rather than saving. The API
 * resolves the key from the employee's own vault and sets Content-Disposition.
 */
export const downloadDocumentFile = async (employeeId: string, documentId: string): Promise<Blob> => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_DOCUMENT_FILE}/${employeeId}/file/${encodeURIComponent(documentId)}`;
        const { data } = await axios.get(endpoint, { responseType: 'blob' });
        return data as Blob;
    } catch (err) {
        throw err;
    }
};

export const downloadDocumentArchive = async (employeeId: string): Promise<Blob> => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_DOCUMENT_ARCHIVE}/${employeeId}/archive`;
        const { data } = await axios.get(endpoint, { responseType: 'blob' });
        return data as Blob;
    } catch (err) {
        throw err;
    }
};

export const fetchEmployeeDocuments = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_DOCUMENTS_DETAILS}?employeeId=${employeeId}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const createEmployeeLeaveRequest = async (payload: ILeaveRequest) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_EMPLOYEE_LEAVE_REQUEST}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export type { LeaveDocument };

/** Approval-chain row for the employee's leave workflow (resolved to a name on the client). */
export interface ApprovalChainLevel {
    level: number;
    approverId: string;
    isActive: boolean;
    approverName?: string;
    approverRole?: string;
    /** The approver's own photo URL (null = none; SmartAvatar shows initials). */
    approverAvatar?: string | null;
}

/**
 * Upload one or more leave attachments (multipart). Returns persisted document metadata
 * ({ key, name, size, contentType, url }) to attach to the leave-request payload.
 */
export const uploadLeaveDocuments = async (files: File[], ownerEmployeeId?: string): Promise<LeaveDocument[]> => {
    if (!files || files.length === 0) return [];
    const form = new FormData();
    files.forEach((f) => form.append('files', f, f.name));
    const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPLOAD_LEAVE_DOCUMENTS}`;
    // The files are stored in the leave OWNER's folder, which is the only folder the leave accepts.
    // Admin / HR editing someone else's leave must name them, or the attachments are dropped.
    const { data } = await axios.post(endpoint, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        ...(ownerEmployeeId ? { params: { employeeId: ownerEmployeeId } } : {}),
    });
    return data?.data?.documents ?? [];
};

/**
 * Fetch the current employee's multi-level leave approval chain (self-readable endpoint).
 * Returns rows ordered by level; approver names are resolved on the client.
 */
export const fetchLeaveApprovalChain = async (): Promise<ApprovalChainLevel[]> => {
    const endpoint = `${API_BASE_URL}/${EMPLOYEE.LEAVE_APPROVAL_CHAIN}`;
    const { data } = await axios.get(endpoint);
    const rows = (data?.data ?? data ?? []) as any[];
    return (Array.isArray(rows) ? rows : [])
        .filter((r) => r.isActive !== false && r.approverId)
        .sort((a, b) => Number(a.level) - Number(b.level))
        .map((r) => ({ level: Number(r.level), approverId: String(r.approverId), isActive: r.isActive !== false }));
};

/** One level of the live approval timeline after submit. */
export interface LeaveApprovalStatusLevel {
    level: number;
    approverId: string;
    approverName?: string;
    status: 'pending' | 'approved' | 'rejected' | string;
    actedAt?: string | null;
    comments?: string;
}

/** Live approval status for a submitted leave request (the workflow instance timeline). */
export interface LeaveApprovalStatus {
    instanceId: string;
    currentLevel: number;
    totalLevels: number;
    status: 'pending' | 'approved' | 'rejected' | string;
    levels: LeaveApprovalStatusLevel[];
}

/**
 * Fetch the LIVE approval status (timeline) for a submitted leave request.
 * `requestId` is the LeaveTracker id (manual path) or the requestGroupId (auto-allocated).
 * Returns null when no workflow instance exists (no chain configured) — caller falls back
 * to the static chain preview.
 */
export const fetchLeaveApprovalStatus = async (requestId: string): Promise<LeaveApprovalStatus | null> => {
    if (!requestId) return null;
    const endpoint = `${API_BASE_URL}/${EMPLOYEE.LEAVE_APPROVAL_STATUS}/${requestId}`;
    const { data } = await axios.get(endpoint);
    return (data?.data ?? null) as LeaveApprovalStatus | null;
};

export const updateEmployeeRequestById = async (id: string, payload: Omit<ILeaveRequest, 'employeeId' | 'status'>) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_EMPLOYEE_LEAVE_REQUEST}?id=${id}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

/** Withdraw (own) or revoke (Admin / HR) a leave request. `reason` is kept on its audit trail and
 *  sent to the employee when someone else cancels it. */
export const deleteLeaveRequestById = async (leaveRequestId: string, reason?: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.DELETE_EMPLOYEE_LEAVE_REQUEST}/${leaveRequestId}`;
        const { data } = await axios.delete(endpoint, reason ? { data: { reason } } : undefined);
        return data;
    }
    catch (err) {
        throw err;
    }
}

/** Delete ONE segment of a grouped leave (the rest of the group survives). Per-segment action. */
export const deleteLeaveSegment = async (segmentId: string) => {
    const endpoint = `${API_BASE_URL}/${EMPLOYEE.DELETE_EMPLOYEE_LEAVE_REQUEST}/${segmentId}?scope=segment`;
    const { data } = await axios.delete(endpoint);
    return data;
}

/** Approver decides ONE segment of a grouped leave independently (bifurcation). */
export const decideLeaveSegment = async (segmentId: string, decision: 'approved' | 'rejected') => {
    const endpoint = `${API_BASE_URL}/${EMPLOYEE.LEAVE_SEGMENT_DECISION.replace(':segmentId', segmentId)}`;
    const { data } = await axios.put(endpoint, { decision });
    return data;
}


export const createLeaveOption = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_LEAVE_OPTION}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}


export const updateLeaveOptionById = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_LEAVE_OPTION_BY_ID}?id=${id}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchEmployeeLeaveBalance = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.LEAVE_BALANCE}?employeeId=${employeeId}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchEmployeeLeaves = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.LEAVES}?employeeId=${employeeId}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

/** The employee's leave history GROUPED by requestGroupId — one request per group with a
 * segment breakdown + lifecycle flags (canEdit/canDelete). Backend is the single source of the
 * segment/total aggregation (shared with the approvals detail). */
export interface GroupedLeaveSegment {
    id: string;
    leaveType: string | null;
    isPaid: boolean;
    days: number;
    dateFrom: string | null;
    dateTo: string | null;
    status: number;
    isHalfDay: boolean;
    halfDaySession: string | null;
}
export interface GroupedLeaveRequest {
    groupId: string;
    isGroup: boolean;
    status: number;
    dateFrom: string | null;
    dateTo: string | null;
    totalDays: number;
    paidDays: number;
    unpaidDays: number;
    subType: string | null;
    reason: string | null;
    isHalfDay: boolean;
    halfDaySession: string | null;
    segments: GroupedLeaveSegment[];
    createdAt: string;
    approvedByName: string;
    rejectedByName: string;
    actedAt: string | null;
    hasApprovalInstance: boolean;
    canEdit: boolean;
    canDelete: boolean;
}
export const fetchEmployeeLeavesGrouped = async (employeeId: string): Promise<{ groups: GroupedLeaveRequest[] }> => {
    const endpoint = `${API_BASE_URL}/${EMPLOYEE.GROUPED_LEAVES}?employeeId=${employeeId}`;
    const { data } = await axios.get(endpoint);
    return data.data;
}

/**
 * Fetches complete leave track for a specific employee
 * Includes all leave records, balances, and comprehensive statistics
 * @param employeeId - The ID of the employee
 * @returns Complete leave track with all details
 */
export const fetchCompleteLeaveTrack = async (employeeId: string) => {
    try {
        // Fetch all leave-related data in parallel
        const [leavesResponse, balanceResponse] = await Promise.all([
            fetchEmployeeLeaves(employeeId),
            fetchEmployeeLeaveBalance(employeeId)
        ]);

        const leaves = leavesResponse?.data?.leaves || [];
        const leavesSummary = balanceResponse?.data?.leavesSummary || {};

        // Group leaves by status
        const pendingLeaves = leaves.filter((leave: any) => leave.status === 0);
        const approvedLeaves = leaves.filter((leave: any) => leave.status === 1);
        const rejectedLeaves = leaves.filter((leave: any) => leave.status === 2);

        // Group leaves by type
        const leavesByType = leaves.reduce((acc: any, leave: any) => {
            const leaveType = leave.leaveOptions?.leaveType || 'Unknown';
            if (!acc[leaveType]) {
                acc[leaveType] = {
                    all: [],
                    pending: [],
                    approved: [],
                    rejected: []
                };
            }
            acc[leaveType].all.push(leave);
            if (leave.status === 0) acc[leaveType].pending.push(leave);
            if (leave.status === 1) acc[leaveType].approved.push(leave);
            if (leave.status === 2) acc[leaveType].rejected.push(leave);
            return acc;
        }, {});

        // Calculate statistics
        const statistics = {
            total: leaves.length,
            pending: pendingLeaves.length,
            approved: approvedLeaves.length,
            rejected: rejectedLeaves.length,
            byType: Object.keys(leavesByType).map(type => ({
                leaveType: type,
                total: leavesByType[type].all.length,
                pending: leavesByType[type].pending.length,
                approved: leavesByType[type].approved.length,
                rejected: leavesByType[type].rejected.length
            }))
        };

        // Calculate total days taken (only approved leaves)
        const calculateLeaveDays = (leave: any) => {
            if (!leave.dateFrom || !leave.dateTo) return 0;
            const start = new Date(leave.dateFrom);
            const end = new Date(leave.dateTo);
            let dayCount = 0;
            for (let date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
                const dayOfWeek = date.getDay();
                if (dayOfWeek !== 0 && dayOfWeek !== 6) dayCount++;
            }
            // Half-day leaves cost 0.5 of a working day.
            if (leave.isHalfDay && dayCount > 0) return 0.5;
            return dayCount;
        };

        const totalDaysTaken = approvedLeaves.reduce((sum: number, leave: any) => {
            return sum + calculateLeaveDays(leave);
        }, 0);

        const totalPendingDays = pendingLeaves.reduce((sum: number, leave: any) => {
            return sum + calculateLeaveDays(leave);
        }, 0);

        const completeLeaveTrack = {
            employeeId,
            fetchedAt: new Date().toISOString(),
            summary: {
                totalLeaves: leaves.length,
                totalDaysTaken: totalDaysTaken,
                totalPendingDays: totalPendingDays,
                pendingRequests: pendingLeaves.length,
                approvedRequests: approvedLeaves.length,
                rejectedRequests: rejectedLeaves.length
            },
            balances: leavesSummary,
            leaves: {
                all: leaves,
                pending: pendingLeaves,
                approved: approvedLeaves,
                rejected: rejectedLeaves,
                byType: leavesByType
            },
            statistics
        };

        return {
            hasError: false,
            data: completeLeaveTrack
        };
    } catch (err) {
        console.error('❌ [CompleteLeaveTrack] Error fetching complete leave track:', err);
        return {
            hasError: true,
            error: err,
            data: null
        };
    }
};

export const fetchAllEmployeesAttendance = async (date: number, month: number, year: number) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ALL_ATTENDANCE}?date=${date}&month=${month}&year=${year}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

// Company-wide attendance for an inclusive [from, to] IST day range (YYYY-MM-DD).
// Powers the weekly/monthly Overview stats — same endpoint, range params.
export const fetchAllEmployeesAttendanceRange = async (from: string, to: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ALL_ATTENDANCE}?from=${from}&to=${to}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

/**
 * Non-working days per employee over a week/month, each from their OWN branch work
 * calendar (weekly off + holidays + alternate off-Saturdays). The admin Overview's Absent
 * walk consumes this so a no-punch day is judged by the right branch — the browser cannot,
 * because it only has the viewing admin's single branch calendar.
 *
 * Returns `{ scopes: { "companyId|branchId": string[] }, employeeScopes: { empId: scopeKey } }`.
 */
export const fetchAttendanceRangeCalendar = async (from: string, to: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ATTENDANCE_RANGE_CALENDAR}?from=${from}&to=${to}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchEmpAttendanceStatistics = async (employeeId: string, startDate: string, endDate: string, page?: number, limit?: number) => {
    try {
        let endpoint = `${API_BASE_URL}/${EMPLOYEE.EMPLOYEE_ATTENDANCE_STATISTICS}?employeeId=${employeeId}&startDate=${startDate}&endDate=${endDate}`;

        if (page !== undefined && limit !== undefined) {
            endpoint += `&page=${page}&limit=${limit}`;
        }

        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchAttendanceClassification = async (employeeId: string, startDate: string, endDate: string) => {
    const { data } = await axios.get(`${API_BASE_URL}/${EMPLOYEE.EMPLOYEE_ATTENDANCE_CLASSIFICATION}`, {
        params: { employeeId, startDate, endDate },
    });
    return data as {
        data: {
            totalWorkingDays: number;
            earlyCheckins: number;
            lateCheckins: number;
            earlyCheckouts: number;
            lateCheckouts: number;
            missingCheckouts: number;
            lateCheckinDates?: string[];
            earlyCheckinDates?: string[];
        };
    };
};

/** One employee's classification counts — same shape the single-employee endpoint returns. */
export interface AttendanceClassification {
    totalWorkingDays: number;
    earlyCheckins: number;
    lateCheckins: number;
    earlyCheckouts: number;
    lateCheckouts: number;
    missingCheckouts: number;
    lateCheckinDates?: string[];
    earlyCheckinDates?: string[];
}

/**
 * Classification counts for many employees in ONE request.
 *
 * The server runs the same `countLateCheckins` engine per employee — lateness has a
 * single definition in this product (it honours per-employee check-in deadline
 * overrides), so this never recomputes it in the browser. Employees the server could not
 * classify are simply absent from the map; render them as "—" rather than 0, which would
 * read as "never late".
 *
 * POST because the id list is unbounded and would exceed URL length limits as a query
 * string. The server caps the batch size.
 */
export const fetchAttendanceClassificationBatch = async (
    employeeIds: string[],
    startDate: string,
    endDate: string,
) => {
    const { data } = await axios.post(
        `${API_BASE_URL}/${EMPLOYEE.EMPLOYEE_ATTENDANCE_CLASSIFICATION_BATCH}`,
        { employeeIds, startDate, endDate },
    );
    return data as { data: { classifications: Record<string, AttendanceClassification> } };
};

export const fetchEmpAttendanceAllTimeRecords = async (employeeId: string, observedIn: string, companyId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.EMPLOYEE_ATTENDANCE_RECORDS}?employeeId=${employeeId}&observedIn=${observedIn}&companyId=${companyId}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

/**
 * @param range Optional business-day window (ISO `YYYY-MM-DD`), from `toPeriodParams()`.
 *   Filtering happens in SQL as an interval overlap, so a leave that began before the
 *   window and is still running inside it is included. Omit for all time.
 */
export const fetchLeaveRequest = async (
    employeeId?: string,
    status?: number,
    page?: number,
    limit?: number,
    range?: { startDate: string; endDate: string },
    /** Exclude employees explicitly flagged inactive. Filtered in SQL — see the API's
     *  `activeEmployeeRelationFilter`. Off by default so existing callers are unchanged. */
    activeOnly?: boolean,
    /** Sort the WHOLE result set in SQL. Required for a paginated table: without it the
     *  browser only reorders the page it happens to be holding. Unknown columns are
     *  ignored server-side (whitelist in utils/sortParams). */
    sort?: { id: string; desc: boolean },
    /** Free-text search over the WHOLE result set in SQL, for the same reason as `sort`:
     *  a paginated table filtering in the browser only ever matches the page it holds, so
     *  searching a long queue returns "no results" for rows that exist on page 2.
     *  Columns searched are fixed server-side (see EMPLOYEE_SEARCH_PATHS). */
    search?: string,
    /** Team filter: narrow to this exact set of employee IDs. Server-side for the same
     *  reason as sort/search — a client-side IN-filter on a paginated page would only
     *  match the rows on that page, leaving every other page unfiltered. */
    employeeIds?: string[] | null,
) => {
    try {
        let endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_EMPLOYEE_LEAVE_REQUEST}`;
        const params = new URLSearchParams();
        if (employeeId) params.append('employeeId', employeeId);
        if (status !== undefined) params.append('status', status.toString());
        if (page !== undefined) params.append('page', page.toString());
        if (limit !== undefined) params.append('limit', limit.toString());
        if (sort?.id) {
            params.append('sortBy', sort.id);
            params.append('sortOrder', sort.desc ? 'desc' : 'asc');
        }
        // Both or neither — the API rejects a half-specified window on purpose.
        if (range?.startDate && range?.endDate) {
            params.append('startDate', range.startDate);
            params.append('endDate', range.endDate);
        }
        if (activeOnly) params.append('activeOnly', 'true');
        // Trimmed, and omitted when empty: a blank `search=` would be a filter the API has
        // to decide to ignore, rather than one that was never requested.
        if (search?.trim()) params.append('search', search.trim());
        if (employeeIds?.length) params.append('employeeIds', employeeIds.join(','));

        if (params.toString()) {
            endpoint += `?${params.toString()}`;
        }

        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

/** HR/admin: all company-wide pending leaves with approval pipeline stage info. */
export const fetchTeamLeaveApprovals = async () => {
    const { data } = await axios.get(`${API_BASE_URL}/${EMPLOYEE.TEAM_LEAVE_REQUESTS}`);
    return data;
};

/** Personal approver queue: leaves where the current user is the active approver. */
export const fetchMyLeaveApprovals = async () => {
    const { data } = await axios.get(`${API_BASE_URL}/${EMPLOYEE.MY_LEAVE_APPROVALS}`);
    return data;
};

export const updateLeaveStatus = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.LEAVE_ACTION}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchReimbursementsForEmployee = async (employeeId: string, startDate: string, endDate: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_REIMBURSEMENT}${`?startDate=${startDate}`}${`&endDate=${endDate}`}${`&employeeId=${employeeId}`}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchAllReimbursementsForEmployee = async (employeeId?: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_REIMBURSEMENT}${`?employeeId=${employeeId}`}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchAllReimbursementsForAllEmployees = async () => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_REIMBURSEMENT}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchReimbursementsForAllEmployees = async (startDate: string, endDate: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_REIMBURSEMENT}${`?startDate=${startDate}`}${`&endDate=${endDate}`}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const createEmployeeReimbursement = async (reimbursement: IReimbursementsCreate) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_REIMBURSEMENT}`;
        const { data } = await axios.post(endpoint, { ...reimbursement });
        return data;
    }
    catch (err) {
        throw err;
    }
}

export async function updateReimbursementById(id: string, value: object) {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_REIMBURSEMENT_BY_ID}?id=${id}`;
        const { data } = await axios.put(endpoint, { ...value });
        return data;
    } catch (error) {
        throw error;
    }
}

export const deleteEmployeeReimbursement = async (reimbursementId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.DELETE_REIMBURSEMENT}${`?id=${reimbursementId}`}`;
        const { data } = await axios.delete(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}

export const fetchReimbursementsByProjectId = async (projectId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_REIMBURSEMENTS_BY_PROJECT_ID}/${projectId}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}

// ─── Pending draft reimbursements ────────────────────────────────────────────

export const createPendingReimbursementDraft = async (data: any) => {
    const { data: res } = await axios.post(`${API_BASE_URL}/${EMPLOYEE.CREATE_PENDING_DRAFT}`, data);
    return res;
};

export const fetchPendingReimbursementDrafts = async (employeeId: string) => {
    const { data } = await axios.get(`${API_BASE_URL}/${EMPLOYEE.GET_PENDING_DRAFTS}?employeeId=${employeeId}`);
    return data;
};

export const updatePendingReimbursementDraft = async (id: string, data: any) => {
    const { data: res } = await axios.put(`${API_BASE_URL}/${EMPLOYEE.UPDATE_PENDING_DRAFT}/${id}`, data);
    return res;
};

export const deletePendingReimbursementDraft = async (id: string) => {
    const { data } = await axios.delete(`${API_BASE_URL}/${EMPLOYEE.DELETE_PENDING_DRAFT}/${id}`);
    return data;
};

/**
 * Deletes several drafts in ONE request (the inbox's "Delete selected") — one auth check per owner and one
 * delete on the server, instead of N round trips. Resolves to how many were deleted and how many were gone.
 */
export const deletePendingReimbursementDrafts = async (ids: string[]) => {
    const { data } = await axios.post(`${API_BASE_URL}/${EMPLOYEE.DELETE_PENDING_DRAFTS}`, { ids });
    return data as { data?: { deleted: number; notFound: number; ids: string[] } };
};

export interface SubmittedReimbursementBatch {
    batchId: string;
    submissionId: string;
    approvalInstanceId: string;
    totalRequests: number;
    totalAmount: string;
    /** Expense month the batch holds, `YYYY-MM`. */
    month: string;
}

/**
 * Send drafts for approval — one batch per expense month. `month` (`YYYY-MM`) sends only that month's drafts;
 * omitted, every draft. `data.batches` lists each batch created (older servers return only the first, top-level).
 */
export const submitReimbursementBatch = async (
    employeeId: string,
    month?: string,
): Promise<{ data?: { batches?: SubmittedReimbursementBatch[]; batchId?: string; submissionId?: string; approvalInstanceId?: string } }> => {
    const { data } = await axios.post(`${API_BASE_URL}/${EMPLOYEE.SUBMIT_REIMBURSEMENT_BATCH}`, { employeeId, ...(month ? { month } : {}) });
    return data;
};

export const fetchReimbursementBatches = async (opts?: {
    for?: 'payment' | 'inbox';
    owing?: boolean;
    startDate?: string;
    endDate?: string;
    dateBasis?: 'expense' | 'submission';
}) => {
    const { data } = await axios.get(`${API_BASE_URL}/${EMPLOYEE.GET_REIMBURSEMENT_BATCHES}`, {
        params: {
            ...(opts?.for ? { for: opts.for } : {}),
            ...(opts?.owing ? { owing: '1' } : {}),
            ...(opts?.startDate ? { startDate: opts.startDate } : {}),
            ...(opts?.endDate ? { endDate: opts.endDate } : {}),
            ...(opts?.dateBasis ? { dateBasis: opts.dateBasis } : {}),
        },
    });
    return data;
};

/** O(1) badge count for the Payment tab — not a full batch dump. */
export const fetchReimbursementPaymentQueueCount = async () => {
    const { data } = await axios.get(
        `${API_BASE_URL}/${EMPLOYEE.GET_REIMBURSEMENT_PAYMENT_QUEUE_COUNT}`,
    );
    return data;
};

export const fetchReimbursementBatchById = async (batchId: string, approverOnly = false) => {
    const { data } = await axios.get(`${API_BASE_URL}/${EMPLOYEE.GET_REIMBURSEMENT_BATCH}/${batchId}`, {
        params: approverOnly ? { scope: 'approver' } : undefined,
    });
    return data;
};

export const processBatchRequestAction = async (
    batchId: string,
    requestId: string,
    action: 'approve' | 'reject' | 'request-info',
    comments?: string,
    /** Only meaningful for 'request-info' — files the question under a query category. */
    category?: string,
) => {
    const { data } = await axios.put(
        `${API_BASE_URL}/${EMPLOYEE.PROCESS_BATCH_REQUEST}/${batchId}/requests/${requestId}`,
        { action, comments, category },
    );
    return data;
};

// ─────────────────────────────────────────────────────────────────────────────

export const fetchGrossPayDeductions = async (employeeId: string, month?: string, year?: string) => {
    try {
        if (!employeeId) {
            throw new Error('Employee ID is required');
        }
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GROSS_PAY_DEDUCTIONS}?employeeId=${employeeId}&month=${month}&year=${year}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const createUpdateGrossPayDeductions = async (grossPayDeductions: IGrossPayDeductions) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GROSS_PAY_DEDUCTIONS}`;
        const { data } = await axios.post(endpoint, grossPayDeductions);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchAllPayments = async (employeeId: string, month?: string, year?: string) => {
    try {
        if (!employeeId) {
            throw new Error('Employee ID is required');
        }
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.SALARY}?employeeId=${employeeId}&month=${month}&year=${year}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchAllSalaryByFiscalYear = async (employeeId: string, companyId: string, startYear: string, endYear: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_SALARY_BY_FISCAL_YEAR}?employeeId=${employeeId}&companyId=${companyId}&startYear=${startYear}&endYear=${endYear}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
};

export const fetchAllSalaryDataForDateRangeYearly = async (employeeId: string, startYear: string, endYear: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_SALARY_DATA_FOR_DATE_RANGE_YEARLY}?employeeId=${employeeId}&startDate=${startYear}&endDate=${endYear}`;
        const { data } = await axios.get(endpoint);
        return data;

    }
    catch (err) {
        throw err;
    }
}

export const fetchAllEmployeeSalaryAllTimeDateRage = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_SALARY_DATA_FOR_DATE_RANGE_ALL_TIME}?employeeId=${employeeId}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}
// GET_SALARAY_RECORDS_BASED_ON_DATE_RANGE
export const fetchSalaryRecordsBasedOnDateRange = async (startDate: string, endDate: string, status: 'active' | 'inactive' | 'all' = 'active') => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_SALARAY_RECORDS_BASED_ON_DATE_RANGE}?startDate=${startDate}&endDate=${endDate}&status=${status}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchAllEmployeeTotalSalaryOfYear = async (companyId: string, startYear: string, endYear: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_Total_salary_By_Year}?companyId=${companyId}&startYear=${startYear}&endYear=${endYear}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchAllEmployeeMonthlySalary = async (companyId: string, year: number, month: number) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_TOTAL_MONTHLY_SALARY}?companyId=${companyId}&startYear=${year}&endYear=${month}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const createNewPayment = async (payment: IPayment) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.SALARY}`;
        const { data } = await axios.post(endpoint, payment);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const updatePaymentById = async (paymentId: string, payload: IPayment) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.SALARY}?id=${paymentId}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const recordGovernmentPayment = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/api/company/salary/government-payment`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
}

export const getPaymentHistory = async (salaryId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/api/company/salary/payments/${salaryId}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}

/**
 * @param range Optional business-day window (ISO `YYYY-MM-DD`), from `toPeriodParams()`.
 *   Matched against `checkIn ?? checkOut`, so checkout-only regularizations (NULL
 *   check-in) are included. Omit for all time.
 */
export const getAllAttendanceRequestByCompanyId = async (
    companyId: string,
    page: number = 1,
    limit: number = 20,
    range?: { startDate: string; endDate: string },
    /** Exclude employees explicitly flagged inactive. Filtered in SQL. Off by default. */
    activeOnly?: boolean,
    /** Sort the WHOLE result set in SQL — see fetchLeaveRequest. */
    sort?: { id: string; desc: boolean },
    /** Search the WHOLE result set in SQL — see fetchLeaveRequest. */
    search?: string,
) => {
    try {
        const params = new URLSearchParams({ companyId, page: String(page), limit: String(limit) });
        // Both or neither — the API rejects a half-specified window on purpose.
        if (range?.startDate && range?.endDate) {
            params.append('startDate', range.startDate);
            params.append('endDate', range.endDate);
        }
        if (activeOnly) params.append('activeOnly', 'true');
        if (sort?.id) {
            params.append('sortBy', sort.id);
            params.append('sortOrder', sort.desc ? 'desc' : 'asc');
        }
        if (search?.trim()) params.append('search', search.trim());
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ALL_ATTENDANCE_REQUEST}?${params.toString()}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const getPendingAttendanceRequests = async (companyId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_PENDING_ATTENDANCE_REQUESTS}?companyId=${companyId}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const getAttendanceRequest = async (employeeId: string, startDate: string, endDate: string, page?: number, limit?: number) => {
    try {
        let endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ATTENDANCE_REQUEST}?employeeId=${employeeId}&startDate=${startDate}&endDate=${endDate}`;

        if (page !== undefined && limit !== undefined) {
            endpoint += `&page=${page}&limit=${limit}`;
        }

        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const createUpdateAttendanceRequest = async (attendanceRequest: AttendanceRequest, isAdminUpdate?: boolean) => {
    try {
        let endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_ATTENDANCE_REQUEST}`;
        if (isAdminUpdate) {
            endpoint += `?isAdminUpdate=${true}`;
        }
        const { data } = await axios.post(endpoint, attendanceRequest);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const deleteAttendanceRequestById = async (attendanceId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.DELETE_ATTENDANCE_REQUEST}${attendanceId}`;
        const { data } = await axios.delete(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const approveAttendanceRequest = async (attendance: ApprovedAttendanceRequest) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.APPROVE_ATTENDANCE_REQUEST}`;
        const { data } = await axios.post(endpoint, attendance);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const rejectAttendanceRequest = async (id: string, rejectById?: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.REJECT_ATTENDANCE_REQUEST}?id=${id}`;
        const { data } = await axios.put(endpoint, { rejectById });
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const getAllAttendanceRequestById = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ALL_ATTENDANCE_DETAILS_BY_ID}?employeeId=${employeeId}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchEmployeeMediaByUserId = async (userId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_MEDIA_BY_USER_ID}?userId=${userId}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchNotificationsByEmployeeId = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_NOTIFICATIONS}?employeeId=${employeeId}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
};

export const fetchNotificationsAllByEmployeeId = async (
    employeeId: string,
    page: number = 1,
    limit: number = 10
) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ALL_NOTIFICATIONS}?employeeId=${employeeId}&page=${page}&limit=${limit}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
};

export const markAllAsRead = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.MARK_ALL_AS_READ}`;
        await axios.put(endpoint, { employeeId });
    } catch (err) {
        throw err;
    }
};

export const updateNotificationStatus = async (
    employeeId: string,
    notificationId: string,
    isRead: boolean
) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_NOTIFICATION}`;
        const { data } = await axios.put(endpoint, { employeeId, notificationId, isRead });
        return data;
    } catch (err) {
        throw err;
    }
};


export const updateEmployeeRolesById = async (employeeId: string, roles: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_EMPLOYEE_ROLES.replace(":id", employeeId)}`;
        const { data } = await axios.put(endpoint, roles);
        invalidateRequestCache('roles'); // the roles list carries each role's members
        return data;
    } catch (err) {
        throw err;
    }
}

export const fetchApprovalWorkflowConfigs = async (employeeId: string, workflowType?: string) => {
    try {
        let endpoint = `${API_BASE_URL}/api/approvals/config/${employeeId}`;
        if (workflowType) {
            endpoint += `?workflowType=${encodeURIComponent(workflowType)}`;
        }
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}

export const saveApprovalWorkflowChain = async (
    employeeId: string,
    // The backend stores workflowType as a free-form string and handles every type
    // generically, so this list is the set the settings UI currently exposes — extend it
    // when a new module is added to ApprovalSettings' MODULES.
    workflowType: 'attendance' | 'leave' | 'reimbursement',
    levels: Array<{ level: number; approverId?: string | null }>,
) => {
    try {
        const endpoint = `${API_BASE_URL}/api/approvals/config/${employeeId}/${workflowType}`;
        const { data } = await axios.put(endpoint, { levels });
        return data;
    } catch (err) {
        throw err;
    }
}

export const deleteApprovalWorkflowConfig = async (configId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/api/approvals/config/${configId}`;
        const { data } = await axios.delete(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}

export const fetchPendingApprovals = async () => {
    const endpoint = `${API_BASE_URL}/api/approvals/pending`;
    const { data } = await axios.get(endpoint);
    return data;
}

/**
 * Decide several of ONE employee's pending requests in one call.
 *
 * The API rejects a payload spanning multiple employees — that constraint is what keeps
 * the requester's inbox to a single summary email and bounds a mistake to one person.
 * Returns a per-item outcome: some instances legitimately fail (already decided, no longer
 * your step), and the caller must show which.
 */
export const bulkDecideApprovals = async (
    instanceIds: string[],
    action: 'approve' | 'reject',
    comments?: string,
) => {
    try {
        const { data } = await axios.post(`${API_BASE_URL}/api/approvals/bulk`, { instanceIds, action, comments });
        return data;
    } catch (error) {
        throw error;
    }
};

export const processApprovalAction = async (instanceId: string, action: 'approve' | 'reject', comments?: string) => {
    const endpoint = `${API_BASE_URL}/api/approvals/instance/${instanceId}/process`;
    const { data } = await axios.post(endpoint, { action, comments });
    return data;
}

export const fetchApprovalTimeline = async (instanceId: string) => {
    const endpoint = `${API_BASE_URL}/api/approvals/instance/${instanceId}/timeline`;
    const { data } = await axios.get(endpoint);
    return data;
}

export const fetchApprovalStatus = async (instanceId: string) => {
    const endpoint = `${API_BASE_URL}/api/approvals/instance/${instanceId}/status`;
    const { data } = await axios.get(endpoint);
    return data;
}

export const fetchApprovalAudit = async (instanceId: string) => {
    const endpoint = `${API_BASE_URL}/api/approvals/instance/${instanceId}/audit`;
    const { data } = await axios.get(endpoint);
    return data;
}

export const fetchApprovalInstanceByRequest = async (requestModel: string, requestId: string) => {
    const endpoint = `${API_BASE_URL}/api/approvals/request/${requestModel}/${requestId}`;
    const { data } = await axios.get(endpoint);
    return data;
}

export const fetchMyApprovees = async () => {
    const { data } = await axios.get(`${API_BASE_URL}/api/approvals/my-approvees`);
    return data;
}

// Download reimbursement bill PDF for a batch (returns a Blob).
// Uses the shared axios instance so the auth interceptor attaches the Bearer token.
export const downloadReimbursementBillPdf = async (batchId: string): Promise<Blob> => {
    const endpoint = `${API_BASE_URL}/api/reimbursements/${batchId}/download-bill`;
    const { data } = await axios.get(endpoint, { responseType: 'blob' });
    return data;
}

// Download a consolidated reimbursement bill PDF for an employee over a period.
// from/to are ISO dates (YYYY-MM-DD); omit for an all-time bill.
export const downloadEmployeePeriodBillPdf = async (
    employeeId: string,
    params?: { from?: string; to?: string; label?: string },
): Promise<Blob> => {
    const endpoint = `${API_BASE_URL}/api/reimbursements/employee/${employeeId}/download-bill`;
    const { data } = await axios.get(endpoint, {
        params: {
            ...(params?.from ? { from: params.from } : {}),
            ...(params?.to ? { to: params.to } : {}),
            ...(params?.label ? { label: params.label } : {}),
        },
        responseType: 'blob',
    });
    return data;
}

export const fetchAllApprovalInstances = async (tab: 'pending' | 'awaiting' | 'completed') => {
    const { data } = await axios.get(`${API_BASE_URL}/api/approvals/all-instances?tab=${tab}`);
    return data;
}

export const fetchDelegations = async () => {
    const { data } = await axios.get(`${API_BASE_URL}/api/approvals/delegations`);
    return data;
}

export const createApprovalDelegation = async (payload: {
    originalApproverId: string;
    delegateToId: string;
    startDate: string;
    endDate: string;
    reason?: string;
}) => {
    const { data } = await axios.post(`${API_BASE_URL}/api/approvals/delegations`, payload);
    return data;
}

export const cancelApprovalDelegation = async (id: string) => {
    const { data } = await axios.patch(`${API_BASE_URL}/api/approvals/delegations/${id}/cancel`);
    return data;
}

export const sendSalarySlipToEmployee = async (details: { path: string, employeeId: string, salaryData?: any }) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.EMAIL_SALARY_SLIP}`;
        const { data } = await axios.post(endpoint, details);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const sendContractBillToEmployee = async (details: { path: string, employeeId: string }) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.EMAIL_CONTRACT_BILL}`;
        const { data } = await axios.post(endpoint, details);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchEmployeeLoans = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_LOAN_BY_EMPLOYEE_ID}?id=${id}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const createEmployeeLoan = async (loanData: { loanAmount: number, loanType: string, deductionMonth?: string, numberOfMonths?: number, loanReason: string }) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_LOAN}`;
        const { data } = await axios.post(endpoint, loanData);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const getInstallementsById = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_INSTALLMENT_BY_LOAN_ID}?id=${id}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        console.error("err:: ", err);
        throw err;
    }
}

export const fetchLoanById = async (loanId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_LOAN_BY_ID}?id=${loanId}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        console.error("err:: ", err);
        throw err;
    }
}

export const deleteLoanById = async (loanId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.DELETE_LOAN_BY_ID}?id=${loanId}`;
        const { data } = await axios.delete(endpoint);
        return data;
    }
    catch (err) {
        console.error("err:: ", err);
        throw err;
    }
}

export const updateEmployeeLoanById = async (loanId: string, loanData: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_LOAN_BY_ID}?id=${loanId}`;
        const { data } = await axios.put(endpoint, loanData);
        return data;
    }
    catch (err) {
        console.error("err:: ", err);
        throw err;
    }
}

export const skipLoanInstallment = async (installmentId: string, note: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.SKIP_LOAN_INSTALLMENT_BY_ID}?id=${installmentId}`;
        const { data } = await axios.put(endpoint, { note });
        return data;
    }
    catch (err) {
        console.error("err:: ", err);
        throw err;
    }
}

export const customPaidLoanInstallment = async (installmentId: string, paidAmount: string, note: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CUSTOM_PAID_LOAN_INSTALLMENT_BY_ID}?id=${installmentId}`;
        const { data } = await axios.put(endpoint, { paidAmount, note });
        return data;
    } catch (err) {
        console.error("err:: ", err);
        throw err;
    }
}

export const fetchEmployeeMonthlyInstallments = async (startDate: string, endDate: string, employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_MONTHLY_INSTALLMENT_BY_EMPLOYEE_ID}?startDate=${startDate}&endDate=${endDate}&employeeId=${employeeId}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        console.error("err:: ", err);
        throw err;
    }
}
export const updateLoanById = async ({ id, ...payload }: { id: string;[key: string]: any }) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_LOAN_BY_ID}?id=${id}`;
        const { data } = await axios.put(endpoint, payload); // Send the body here
        return data;
    } catch (err) {
        throw err;
    }
};

export const updateLoanIntallmentById = async ({ id, ...payload }: { id: string;[key: string]: any }) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_LOAN_INSTALLMENT_BY_ID}?id=${id}`;
        const { data } = await axios.put(endpoint, payload); // Send the body here
        return data;
    } catch (err) {
        throw err;
    }
};

export const approveLoanById = async (loanId: string, approvedById: string, approvedAt: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.APPROVE_LOAN_BY_ID}?id=${loanId}`;
        const { data } = await axios.put(endpoint, { approvedById, approvedAt });
        return data;
    } catch (err) {
        throw err;
    }
};


export const fetchEmpKpiStatisticsForDay = async (
    employeeId: string,
    date: string
) => {
    return fetchEmpKpiStatisticsForPeriod(employeeId, date, date);
};


export const fetchEmpKpiStatisticsForPeriod = async (employeeId: string, startDate: string, endDate: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_KPI_SCORES_FOR_PERIOD}?employeeId=${employeeId}&startDate=${startDate}&endDate=${endDate}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchEmpKpiScoresAllTime = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_KPI_SCORES_ALL_TIME}?employeeId=${employeeId}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (error) {
        throw error;
    }
};


export const getAllKpiFactors = async (includeInactive = false) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ALL_KPI_FACTORS}`;
        const { data } = await axios.get(endpoint, {
            params: includeInactive ? { includeInactive: 'true' } : undefined,
        });
        return data;
    } catch (error) {
        throw error;
    }
}

export const createKpiFactor = async (payload: {
    name: string;
    moduleId: string;
    calculationFrom: string;
    weightage: number;
    unit: string;
    type: string;
    isActive?: boolean;
}) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_KPI_FACTOR}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    } catch (error) {
        throw error;
    }
}

export const updateKpiFactors = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_KPI_FACTOR}?id=${id}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    } catch (error) {
        throw error;
    }
}

export const getAllKpiModules = async () => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ALL_KPI_MODULES}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (error) {
        throw error;
    }
}


export const fetchAllStarEmployeeByStartAndEndDate = async (
  startDate?: string,
  endDate?: string
) => {
  try {
    const params: any = {};
    if (startDate && endDate) {
      params.startDate = startDate;
      params.endDate = endDate;
    }

    const data = await api.get('/api/employee/kpi/star-employees-all', params);

    return data;
  } catch (err) {
    console.error("❌ Star Employees API Error:", err);
    throw err;
  }
};

export const getAllKPIModules = getAllKpiModules;

export const createKpiScore = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_KPI_SCORE}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
}

export const fetchStarEmployeesByFactorId = async (factorId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.FETCH_ALL_STAR_EMPLOYEES_BY_FACTOR_ID}?factorId=${factorId}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        console.error("Error fetching star employees by factor:", err);
        throw err;
    }
}

export const approveMultipleReimbursements = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.APPROVE_MULTIPLE_REIMBURSEMENTS}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
}

export const fetchUnpaidApprovedReimbursements = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_UNPAID_APPROVED_REIMBURSEMENTS}?employeeId=${employeeId}`;
        const { data } = await axios.get(endpoint);
        return data?.data?.reimbursements ?? [];
    } catch (err) {
        throw err;
    }
}

export const createReimbursementPayment = async (payload: {
    employeeId: string;
    batchId?: string;
    amountPaid: number;
    paymentDate: string;
    paymentMethod: string;
    transactionId?: string;
    remarks?: string;
    reimbursementIds: string[];
}) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_REIMBURSEMENT_PAYMENT}`;
        const { data } = await axios.post(endpoint, payload);
        return data?.data?.payment;
    } catch (err) {
        throw err;
    }
}

export const fetchReimbursementOrgPayments = async (startDate?: string, endDate?: string) => {
    const { data } = await axios.get(`${API_BASE_URL}/${EMPLOYEE.GET_REIMBURSEMENT_PAYMENTS}`, {
        params: {
            ...(startDate ? { startDate } : {}),
            ...(endDate ? { endDate } : {}),
        },
    });
    return data?.data?.payments ?? data?.payments ?? [];
};

export const fetchReimbursementPayments = async (employeeId: string, startDate?: string, endDate?: string) => {
    try {
        let endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_REIMBURSEMENT_PAYMENTS}?employeeId=${employeeId}`;
        if (startDate) endpoint += `&startDate=${startDate}`;
        if (endDate) endpoint += `&endDate=${endDate}`;
        const { data } = await axios.get(endpoint);
        return data?.data?.payments ?? [];
    } catch (err) {
        throw err;
    }
}

export const deleteReimbursementPaymentById = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.DELETE_REIMBURSEMENT_PAYMENT}/${id}`;
        const { data } = await axios.delete(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}

export const updateReimbursementPaymentById = async (id: string, payload: {
    amountPaid?: number;
    paymentDate?: string;
    paymentMethod?: string;
    transactionId?: string;
    remarks?: string;
}) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_REIMBURSEMENT_PAYMENT}/${id}`;
        const { data } = await axios.patch(endpoint, payload);
        return data?.data?.payment;
    } catch (err) {
        throw err;
    }
}

export const getAllEmployeeWithMonthDailyHourlySalary = async (id?: string, date?: string) => {
    try {
        let endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ALL_EMPLOYEE_WITH_MONTH_DAILY_HOURLY_SALARY}`;

        if (id) {
            endpoint += `/${id}`;
        }

        const params = new URLSearchParams();
        if (date) {
            params.append("date", date);
        }

        const url = params.toString() ? `${endpoint}?${params.toString()}` : endpoint;

        const { data } = await axios.get(url);
        return data;
    } catch (err) {
        throw err;
    }
};

// Enhanced team management functions for Add Team Member functionality
export const getAllTeamsMember = async (page: number = 1, search: string = '') => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ALL_TEAMS_MEMBER}?page=${page}&search=${encodeURIComponent(search)}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
};

export const createTeamMember = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_TEAM_MEMBER}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
};

export const updateTeamMember = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_TEAM_MEMBER}?id=${id}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
};

export const deleteTeamMember = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.DELETE_TEAM_MEMBER}?id=${id}`;
        const { data } = await axios.delete(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
};

export const getTeamMemberById = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_TEAM_MEMBER_BY_ID}?id=${id}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
};

// Enhanced employee level management API functions
export const getAllEmployeeLevels = async (page: number = 1, limit: number = 5) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ALL_EMPLOYEE_LEVELS}`;
        const { data } = await axios.get(endpoint, {
            params: {
                page,
                limit
            }
        });
        return data;
    } catch (err) {
        throw err;
    }
};

export const getEmployeeLevelById = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_EMPLOYEE_LEVEL_BY_ID.replace(':id', id)}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
};

export const createEmployeeLevel = async (payload: { name: string; order: number; isActive?: boolean }) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_EMPLOYEE_LEVEL}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
};

export const updateEmployeeLevel = async (id: string, payload: { name?: string; order?: number; isActive?: boolean }) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_EMPLOYEE_LEVEL.replace(':id', id)}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
};

export const deleteEmployeeLevel = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.DELETE_EMPLOYEE_LEVEL.replace(':id', id)}`;
        const { data } = await axios.delete(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
};

export const assignEmployeeToLevel = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.ASSIGN_EMPLOYEE_TO_LEVEL}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
};

export const removeEmployeeFromLevel = async (levelId: string, employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.REMOVE_EMPLOYEE_FROM_LEVEL}?levelId=${levelId}&employeeId=${employeeId}`;
        const { data } = await axios.delete(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
};


// Enhanced services/employee.ts with team management and level functionality

// Employee Members management functions
export const getAllEmployeeMembers = async () => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ALL_EMPLOYEE_MEMBERS}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
};

export const getEmployeeMemberById = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_EMPLOYEE_MEMBER_BY_ID.replace(':id', id)}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
};

export const createEmployeeMember = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_EMPLOYEE_MEMBER}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
};

export const createMultipleEmployeeMembers = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_MULTIPLE_EMPLOYEE_MEMBERS}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
};

export const updateEmployeeMember = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_EMPLOYEE_MEMBER.replace(':id', id)}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
};

export const deleteEmployeeMember = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.DELETE_EMPLOYEE_MEMBER.replace(':id', id)}`;
        const { data } = await axios.delete(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
};

// Leave Management API functions
export const createLeaveManagement = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.CREATE_LEAVE_MANAGEMENT}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
};

export const getLeaveManagementById = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_LEAVE_MANAGEMENT_BY_ID}?id=${id}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
};

export const getAllLeaveManagements = async (employeeId?: string) => {
    try {
        let endpoint = `${API_BASE_URL}/${EMPLOYEE.GET_ALL_LEAVE_MANAGEMENTS}`;
        if (employeeId) {
            endpoint += `?employeeId=${employeeId}`;
        }
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
};

export const updateLeaveManagement = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.UPDATE_LEAVE_MANAGEMENT}?id=${id}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
};

export const revokeLeaveManagement = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.REVOKE_LEAVE_MANAGEMENT}?id=${id}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
};

export const deleteLeaveManagement = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.DELETE_LEAVE_MANAGEMENT.replace(':id', id)}`;
        const { data } = await axios.delete(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
};

// Gross Pay Configuration Functions
export const fetchGrossPayConfiguration = async (employeeId: string, month: string, year: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GROSS_PAY_CONFIG_BY_ID.replace(':employeeId', employeeId)}?month=${month}&year=${year}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const createUpdateGrossPayConfiguration = async (grossPayConfig: IGrossPayConfiguration) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GROSS_PAY_CONFIG}`;
        const { data } = await axios.post(endpoint, grossPayConfig);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const deleteGrossPayConfiguration = async (employeeId: string, month: string, year: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GROSS_PAY_CONFIG_BY_ID.replace(':employeeId', employeeId)}?month=${month}&year=${year}`;
        const { data } = await axios.delete(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const fetchGrossPayConfigurationHistory = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.GROSS_PAY_CONFIG_HISTORY.replace(':employeeId', employeeId)}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}

export const validateGrossPayConfigurationJson = (configJson: Record<string, DynamicFieldConfig>): IValidationResult => {
    if (!configJson || typeof configJson !== 'object') {
        return { isValid: false, error: 'Configuration must be an object' };
    }

    if (Object.keys(configJson).length === 0) {
        return { isValid: false, error: 'Configuration cannot be empty' };
    }

    const fieldNames: string[] = [];

    for (const [key, value] of Object.entries(configJson)) {
        // Skip metadata fields
        if (key === '_fieldOrder') {
            continue;
        }

        // Check for required properties
        if (!value.name || typeof value.name !== 'string') {
            return { isValid: false, error: `Field ${key} must have a valid name` };
        }

        if (value.value === undefined || value.value === null) {
            return { isValid: false, error: `Field ${key} must have a value` };
        }

        if (typeof value.value !== 'number' || isNaN(value.value)) {
            return { isValid: false, error: `Field ${key} value must be a valid number` };
        }

        if (value.value < 0) {
            return { isValid: false, error: `Field ${key} value cannot be negative` };
        }

        if (!value.type || (value.type !== 'number' && value.type !== 'percentage')) {
            return { isValid: false, error: `Field ${key} type must be 'number' or 'percentage'` };
        }

        // Check for duplicate field names (case-insensitive)
        const normalizedName = value.name.toLowerCase().trim();
        if (fieldNames.includes(normalizedName)) {
            return { isValid: false, error: `Duplicate field name found: ${value.name}` };
        }
        fieldNames.push(normalizedName);
    }

    return { isValid: true };
}

// ================================================================================
// DEDUCTION CONFIGURATION FUNCTIONS
// ================================================================================

/**
 * Fetch employee-specific deduction configuration for a specific month and year
 * @param employeeId Employee ID
 * @param month Month (1-12)
 * @param year Year
 * @returns Deduction configuration response
 */
export const fetchDeductionConfiguration = async (employeeId: string, month: string, year: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.DEDUCTION_CONFIG_BY_ID.replace(':employeeId', employeeId)}?month=${month}&year=${year}`;
        const { data } = await axios.get(endpoint);
        return {
            hasError: false,
            data: {
                ...data.data,
                configuration: data.data.configuration
            }
        };
    } catch (error) {
        return {
            hasError: true,
            error: error
        };
    }
}

/**
 * Create or update employee deduction configuration
 * @param deductionConfig Deduction configuration object
 * @returns API response
 */
export const createUpdateDeductionConfiguration = async (deductionConfig: IDeductionConfiguration) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.DEDUCTION_CONFIG}`;
        const { data } = await axios.post(endpoint, deductionConfig);
        return data;
    } catch (error: any) {
        console.error('❌ Error saving deduction configuration:', error);
        if (error.response?.data?.message) {
            throw new Error(error.response.data.message);
        }
        throw new Error('Failed to save deduction configuration');
    }
}

/**
 * Delete employee deduction configuration for a specific month and year
 * @param employeeId Employee ID
 * @param month Month (1-12)
 * @param year Year
 * @returns API response
 */
export const deleteDeductionConfiguration = async (employeeId: string, month: string, year: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.DEDUCTION_CONFIG_BY_ID.replace(':employeeId', employeeId)}?month=${month}&year=${year}`;
        const { data } = await axios.delete(endpoint);
        return data;
    } catch (error: any) {
        console.error('❌ Error deleting deduction configuration:', error);
        if (error.response?.data?.message) {
            throw new Error(error.response.data.message);
        }
        throw new Error('Failed to delete deduction configuration');
    }
}

/**
 * Fetch employee deduction configuration history
 * @param employeeId Employee ID
 * @returns History response
 */
export const fetchDeductionConfigurationHistory = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.DEDUCTION_CONFIG_HISTORY.replace(':employeeId', employeeId)}`;
        const { data } = await axios.get(endpoint);
        return {
            hasError: false,
            data
        };
    } catch (error) {
        console.error('❌ Error fetching deduction configuration history:', error);
        return {
            hasError: true,
            error: error
        };
    }
}

/**
 * Validate deduction configuration JSON structure
 * @param configJson Configuration JSON object
 * @returns Validation result
 */
export const validateDeductionConfigurationJson = (configJson: Record<string, DynamicFieldConfig>): IValidationResult => {
    if (!configJson || typeof configJson !== 'object') {
        return { isValid: false, error: 'Configuration must be a valid object' };
    }

    // Skip validation for _fieldOrder metadata
    const fieldsToValidate = Object.entries(configJson).filter(([key]) => key !== '_fieldOrder');

    if (fieldsToValidate.length === 0) {
        return { isValid: false, error: 'Configuration must have at least one field' };
    }

    const fieldNames: string[] = [];

    for (const [key, value] of fieldsToValidate) {
        // Validate field structure
        if (!value || typeof value !== 'object') {
            return { isValid: false, error: `Field "${key}" must be a valid object` };
        }

        // Required properties
        if (!value.name || typeof value.name !== 'string') {
            return { isValid: false, error: `Field "${key}" must have a valid name` };
        }

        if (typeof value.value !== 'number' || !Number.isFinite(value.value)) {
            return { isValid: false, error: `Field "${key}" must have a valid numeric value` };
        }

        if (!value.type || !['percentage', 'number'].includes(value.type)) {
            return { isValid: false, error: `Field "${key}" must have a valid type (percentage or number)` };
        }

        // Check for duplicate field names (case-insensitive)
        const normalizedName = value.name.toLowerCase().trim();
        if (fieldNames.includes(normalizedName)) {
            return { isValid: false, error: `Duplicate field name found: ${value.name}` };
        }
        fieldNames.push(normalizedName);
    }
    return { isValid: true };
}

export type KpiLeaderboardEntry = {
    employeeId: string;
    totalScore: number;
    percentage: number;
    rank: number;
    maxTotal: number;
    totalTimeHours?: number;
    totalOvertimeHours?: number;
    totalRegularHours?: number;
};

export const fetchKpiLeaderboardOverall = async (startDate: string, endDate: string): Promise<KpiLeaderboardEntry[]> => {
    try {
        const response = await axios.get(`${API_BASE_URL}/api/employee/leaderboard`, {
            params: { startDate, endDate },
        });

        const body = response.data;

        if (Array.isArray(body)) {
            return body;
        }

        if (body && Array.isArray(body.data)) {
            return body.data;
        }

        console.warn(" Unexpected leaderboard response shape:", body);
        return [];
    } catch (error) {
        console.error("Leaderboard API error:", error);
        throw error;
    }
};

export const saveEmployeeAccessSettings = async (
    employeeId: string,
    userId: string,
    employeePayload: any,
    roleId: string | null,
    isAdmin: boolean,
    oldRoleId?: string | null,
    oldIsAdmin?: boolean
) => {
    // Step 1: Update employee fields (PUT /api/employee)
    const employeeRes = await updateEmployee(employeeId, employeePayload);

    // Step 2: If role changed: PUT /api/employee/:id/roles
    if (roleId && roleId !== oldRoleId) {
        await updateEmployeeRolesById(employeeId, { roleIds: [roleId] });
    }

    // `users.isAdmin` is not written here: it follows the role (Admin / Super Admin) on the server.

    return employeeRes;
};


/**
 * Ex-employees who still hold paid leave nobody converted.
 *
 * Conversion is employee-initiated and fiscalYearRollover only iterates ACTIVE employees, so a
 * leaver's balance is never rolled forward, encashed or expired — it sits stranded until someone
 * asks. This is the list that surfaces them for an Admin/HR settlement. Admin/HR only, and scoped
 * server-side to the caller's tenant family.
 */
export interface UnsettledLeaver {
    employeeId: string;
    employeeName: string;
    employeeCode: string | null;
    branchId: string | null;
    dateOfExit: string;
    daysSinceExit: number;
    balanceByType: Record<string, number>;
    totalDays: number;
    /** Past the configured settlement window. Still listed — flagged, never hidden. */
    windowClosed: boolean;
    hasOpenConversion: boolean;
}

export const fetchUnsettledLeavers = async (params?: { branchId?: string; lookbackDays?: number }) => {
    const { data } = await axios.get(`${API_BASE_URL}/${EMPLOYEE.GET_UNSETTLED_LEAVERS}`, { params });
    return data as {
        data: {
            leavers: UnsettledLeaver[];
            total: number;
            totalDays: number;
            /** False until leaveConversion.onBehalf.enabled is turned on in the leave policy. */
            onBehalfEnabled: boolean;
            settlementWindowDays: number;
        };
    };
};

/**
 * The employee attendance calendar for one month — days already resolved by
 * the server (status + modifiers, late verdicts, leave fractions, holidays).
 *
 * Replaces the five-call fan-out the Overview used to run per month
 * (attendance + leaves + holidays + company overview + requests) and the
 * client-side rule engine that combined them.
 */
export const fetchAttendanceCalendar = async (employeeId: string, month: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${EMPLOYEE.EMPLOYEE_ATTENDANCE_CALENDAR}?employeeId=${employeeId}&month=${month}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}
