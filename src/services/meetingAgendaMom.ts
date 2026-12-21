import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_APP_WISE_TECH_BACKEND;
const meetingsRoot = `${API_BASE_URL}/api/employee/meetings`;
const base = (meetingId: string) => `${meetingsRoot}/${meetingId}`;

export const getMeetingsWorkspaceSummary = async () => {
  const { data } = await axios.get(`${meetingsRoot}/workspace-summary`);
  return data;
};

export const getMeetingsAgendaHub = async () => {
  const { data } = await axios.get(`${meetingsRoot}/agenda-hub`);
  return data;
};

export const getCompanyAgendaStatuses = async () => {
  const { data } = await axios.get(`${meetingsRoot}/agenda-statuses`);
  return data;
};

export const createCompanyAgendaStatus = async (payload: {
  name: string;
  color?: string;
  sortOrder?: number;
}) => {
  const { data } = await axios.post(`${meetingsRoot}/agenda-statuses`, payload);
  return data;
};

export const updateCompanyAgendaStatus = async (
  statusId: string,
  payload: { name?: string; color?: string; sortOrder?: number; isActive?: boolean },
) => {
  const { data } = await axios.patch(`${meetingsRoot}/agenda-statuses/${statusId}`, payload);
  return data;
};

/** Restore a built-in status (OPEN / CLOSED / INFORMATION) to its default name and colour. */
export const resetCompanyAgendaStatus = async (statusId: string) => {
  const { data } = await axios.post(`${meetingsRoot}/agenda-statuses/${statusId}/reset`);
  return data;
};

/** Restore a built-in purpose ("Other (please specify)") to its default name. */
export const resetCompanyMeetingPurpose = async (purposeId: string) => {
  const { data } = await axios.post(`${meetingsRoot}/purposes/${purposeId}/reset`);
  return data;
};

export const deleteCompanyAgendaStatus = async (statusId: string) => {
  const { data } = await axios.delete(`${meetingsRoot}/agenda-statuses/${statusId}`);
  return data;
};

/** Meetings and site visits each have their own purpose list. */
export type PurposeKind = 'MEETING' | 'SITE_VISIT';

export const getCompanyMeetingPurposes = async () => {
  const { data } = await axios.get(`${meetingsRoot}/purposes`);
  return data;
};

export const createCompanyMeetingPurpose = async (payload: {
  name: string;
  kind?: PurposeKind;
  sortOrder?: number;
  requiresOther?: boolean;
}) => {
  const { data } = await axios.post(`${meetingsRoot}/purposes`, payload);
  return data;
};

export const updateCompanyMeetingPurpose = async (
  purposeId: string,
  payload: { name?: string; sortOrder?: number; isActive?: boolean; requiresOther?: boolean },
) => {
  const { data } = await axios.patch(`${meetingsRoot}/purposes/${purposeId}`, payload);
  return data;
};

export const deleteCompanyMeetingPurpose = async (purposeId: string) => {
  const { data } = await axios.delete(`${meetingsRoot}/purposes/${purposeId}`);
  return data;
};

/** The services a site visit report covers (company list; its code keys the report's fields). */
export interface SiteVisitService {
  code: string;
  name: string;
}

export const getCompanySiteServices = async () => {
  const { data } = await axios.get(`${meetingsRoot}/site-services`);
  return data;
};

export const createCompanySiteService = async (payload: { name: string }) => {
  const { data } = await axios.post(`${meetingsRoot}/site-services`, payload);
  return data;
};

export const updateCompanySiteService = async (serviceId: string, payload: { name?: string; isActive?: boolean }) => {
  const { data } = await axios.patch(`${meetingsRoot}/site-services/${serviceId}`, payload);
  return data;
};

export const deleteCompanySiteService = async (serviceId: string) => {
  const { data } = await axios.delete(`${meetingsRoot}/site-services/${serviceId}`);
  return data;
};

export interface MomRegisterRow {
  id: string;
  meetingId: string;
  meetingTitle: string;
  meetingDate: string;
  /** The meeting's place among the project's live meetings, oldest = 1. */
  momNo: number;
  purpose: string | null;
  description: string;
  note: string | null;
  assignee: string | null;
  status: string;
  /** Name and colour from Meetings → Configure → Agenda statuses. */
  statusLabel: string;
  statusColor: string | null;
  openDate: string;
  closeDate: string | null;
}

/** Every MoM line across a project's meetings. */
export const getProjectMomRegister = async (projectId: string): Promise<MomRegisterRow[]> => {
  const { data } = await axios.get(`${meetingsRoot}/project-mom-register`, { params: { projectId } });
  return data?.rows ?? [];
};

/** One site visit of a project, with its report — the project Meetings tab's Site Visits table. */
export interface ProjectSiteVisitRow {
  meetingId: string;
  title: string;
  visitNo: number | null;
  date: string;
  purpose: string | null;
  /** The report typed in the app; `revision`/`publishedVersionId` are null until it is first saved. */
  report: { documentId: string; revision: number | null; publishedVersionId: string | null } | null;
  /** Uploaded photos/scans of the paper copy. */
  scanCount: number;
}

export const getProjectSiteVisits = async (projectId: string): Promise<ProjectSiteVisitRow[]> => {
  const { data } = await axios.get(`${meetingsRoot}/project-site-visits`, { params: { projectId } });
  return data?.rows ?? [];
};

export const getMeetingDetail = async (meetingId: string) => {
  const { data } = await axios.get(`${base(meetingId)}/detail`);
  return data;
};

export const updateMeetingPurpose = async (
  meetingId: string,
  payload: { purposeCodes?: string[]; purposeOtherText?: string | null },
) => {
  const { data } = await axios.patch(`${base(meetingId)}/purpose`, payload);
  return data;
};

export const getAgendaItems = async (meetingId: string) => {
  const { data } = await axios.get(`${base(meetingId)}/agenda-items`);
  return data;
};

export const createAgendaItem = async (meetingId: string, payload: Record<string, unknown>) => {
  const { data } = await axios.post(`${base(meetingId)}/agenda-items`, payload);
  return data;
};

export const createAgendaItemsBulk = async (
  meetingId: string,
  items: Record<string, unknown>[],
) => {
  const { data } = await axios.post(`${base(meetingId)}/agenda-items/bulk`, { items });
  return data;
};

export const updateAgendaItem = async (
  meetingId: string,
  itemId: string,
  payload: Record<string, unknown>,
) => {
  const { data } = await axios.patch(`${base(meetingId)}/agenda-items/${itemId}`, payload);
  return data;
};

export const deleteAgendaItem = async (meetingId: string, itemId: string) => {
  const { data } = await axios.delete(`${base(meetingId)}/agenda-items/${itemId}`);
  return data;
};

/** Exactly these items end up in the MoM; every other agenda item is taken out. */
export const convertAgendaToMom = async (meetingId: string, itemIds: string[]) => {
  const { data } = await axios.post(`${base(meetingId)}/agenda-items/convert-to-mom`, { itemIds });
  return data;
};

/** Turn MoM lines into tasks for their assignees; omit `itemIds` for every ready line. */
export const assignMomTasks = async (meetingId: string, itemIds?: string[]) => {
  const { data } = await axios.post(`${base(meetingId)}/agenda-items/assign-tasks`, itemIds ? { itemIds } : {});
  return data;
};

export const getMeetingMinutes = async (meetingId: string) => {
  const { data } = await axios.get(`${base(meetingId)}/minutes`);
  return data;
};

export interface MeetingRecords {
  meeting: any;
  permissions: any;
  items: any[];
  minutes: any | null;
  purposeOptions: Array<{ code: string; label: string; requiresOther?: boolean }>;
}

/** A meeting's detail, agenda and minutes in one load — the Agenda page and the calendar's ⋯ menu share it. */
export const getMeetingRecords = async (meetingId: string): Promise<MeetingRecords> => {
  const [d, agenda, mom] = await Promise.all([
    getMeetingDetail(meetingId),
    getAgendaItems(meetingId),
    getMeetingMinutes(meetingId).catch(() => ({ minutes: null })),
  ]);
  return {
    meeting: d.data?.meeting,
    permissions: d.data?.permissions,
    items: agenda.items || [],
    minutes: mom?.minutes ?? null,
    purposeOptions: d.purposeOptions || [],
  };
};

export const createMeetingMinutesDraft = async (meetingId: string) => {
  const { data } = await axios.post(`${base(meetingId)}/minutes/draft`);
  return data;
};

/** Freeze the current MoM as history and open the next revision (R00 → R01). */
export const reviseMeetingMinutes = async (meetingId: string) => {
  const { data } = await axios.post(`${base(meetingId)}/minutes/revise`);
  return data;
};

export const finalizeMeetingMinutes = async (meetingId: string) => {
  const { data } = await axios.post(`${base(meetingId)}/minutes/finalize`);
  return data;
};

export const getMeetingMinutesHistory = async (meetingId: string) => {
  const { data } = await axios.get(`${base(meetingId)}/minutes/history`);
  return data;
};

export const updateMeetingMinutesDraft = async (
  meetingId: string,
  payload: Record<string, unknown>,
) => {
  const { data } = await axios.patch(`${base(meetingId)}/minutes`, payload);
  return data;
};

const messageFromBlobError = async (err: any): Promise<string | null> => {
  const blob = err?.response?.data;
  if (!(blob instanceof Blob)) return null;
  try {
    const parsed = JSON.parse(await blob.text());
    return parsed?.message || null;
  } catch {
    return null;
  }
};

export const downloadMeetingMinutesPdf = async (meetingId: string) => {
  try {
    const response = await axios.get(`${base(meetingId)}/minutes/pdf`, {
      responseType: 'blob',
    });
    const contentType = String(response.headers?.['content-type'] || '');
    if (contentType.includes('application/json')) {
      const text = await (response.data as Blob).text();
      let message = 'Could not download PDF';
      try {
        message = JSON.parse(text)?.message || message;
      } catch {
        /* keep default */
      }
      throw new Error(message);
    }
    return response;
  } catch (err: any) {
    const message = await messageFromBlobError(err);
    if (message) {
      const wrapped = new Error(message);
      (wrapped as any).response = { data: { message } };
      throw wrapped;
    }
    throw err;
  }
};

// ── Site Visit Report ──────────────────────────────────────────────────────────
// The report itself is a document-engine document (kind SITE_VISIT_REPORT, @services/documents);
// these carry the visit's lookup and the handwritten scans kept beside it.

/** A photo/scan of the handwritten paper report. documentId/versionId pair it with the typed report (OCR training). */
export interface SiteReportScan {
  url: string;
  fileName: string;
  mime?: string | null;
  documentId?: string | null;
  versionId?: string | null;
  templateVersion?: number | null;
  /** In the report: start a new page, even when the photo would fit in the room left on the current one. */
  newPage?: boolean;
}

/** Someone the report can list; `field` is the document's Yes/No switch for them. */
export interface SiteReportAttendee {
  field: string;
  name: string;
  side: 'INTERNAL' | 'EXTERNAL';
}

export interface SiteReportInfo {
  document: {
    id: string; status: string; documentNumber: string; currentVersionId: string | null;
    /** The newest PUBLISHED version — downloadable even while an edit is open. */
    publishedVersionId: string | null; publishedRevision: number | null;
  } | null;
  /** This project's Nth site visit — what people call the report by. */
  visitNo: number | null;
  scans: SiteReportScan[];
  canEdit: boolean;
  /** The company's active services, A–Z: the report's "Services covered" switches. */
  services: SiteVisitService[];
  attendees: SiteReportAttendee[];
}

export const getSiteReport = async (meetingId: string): Promise<SiteReportInfo> => {
  const { data } = await axios.get(`${base(meetingId)}/site-report`);
  return data?.data;
};

/** Deletes the visit's typed report for good — every revision and its PDFs. Uploaded scans stay. */
export const deleteSiteReport = async (meetingId: string): Promise<void> => {
  await axios.delete(`${base(meetingId)}/site-report`);
};

export const saveSiteReportScans = async (meetingId: string, scans: SiteReportScan[]): Promise<SiteReportScan[]> => {
  const { data } = await axios.put(`${base(meetingId)}/site-report/scans`, { scans });
  return data?.data ?? [];
};
