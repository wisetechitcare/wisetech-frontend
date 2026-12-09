import axios from "axios";
import { LEAD_PROJECT_COMPANY } from "@constants/api-endpoint";
import { cachedRequest, invalidateRequestCache } from "./_requestCache";
const API_BASE_URL = import.meta.env.VITE_APP_WISE_TECH_BACKEND;

// Static reference lists change rarely — cache 5 min (also dedupes concurrent calls).
const LOOKUP_TTL = 5 * 60_000;


export const getPorjectById = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_BY_ID.replace(":id", id)}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}
// Get All Project Categories
export const getAllProjectCategories = async () => {
    try {
        return await cachedRequest('projectCategories', async () => {
            const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_ALL_PROJECT_CATEGORIES}`;
            const { data } = await axios.get(endpoint);
            return data;
        }, LOOKUP_TTL);
    } catch (err) {
        throw err;
    }
}

// Get Project Category By Id
export const getProjectCategoryById = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_CATEGORY_BY_ID}?id=${id}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}

// Create Project Category
export const createProjectCategory = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.CREATE_PROJECT_CATEGORY}`;
        const { data } = await axios.post(endpoint, payload);
        invalidateRequestCache('projectCategories');
        return data;
    } catch (err) {
        throw err;
    }
}

// Update Project Category
export const updateProjectCategory = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.UPDATE_PROJECT_CATEGORY.replace(":id", id)}`;
        const { data } = await axios.put(endpoint, payload);
        invalidateRequestCache('projectCategories');
        return data;
    } catch (err) {
        throw err;
    }
}

// Delete Project Category
export const deleteProjectCategory = async (id: string, targetId?: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.DELETE_PROJECT_CATEGORY.replace(":id", id)}`;
        const { data } = await axios.delete(endpoint, { data: targetId ? { targetId } : {} });
        // Deleting a category can cascade to its subcategories, so refresh both lists.
        invalidateRequestCache('projectCategories');
        invalidateRequestCache('projectSubcategories');
        return data;
    } catch (err) {
        throw err;
    }
}

// Get All Project Subcategories
export const getAllProjectSubcategories = async () => {
    try {
        return await cachedRequest('projectSubcategories', async () => {
            const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_ALL_PROJECT_SUBCATEGORIES}`;
            const { data } = await axios.get(endpoint);
            return data;
        }, LOOKUP_TTL);
    } catch (err) {
        throw err;
    }
}

// Get Project Subcategory By Id
export const getProjectSubcategoryById = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_SUBCATEGORY_BY_ID}?id=${id}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}

// Create Project Subcategory
export const createProjectSubcategory = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.CREATE_PROJECT_SUBCATEGORY}`;
        const { data } = await axios.post(endpoint, payload);
        invalidateRequestCache('projectSubcategories');
        return data;
    } catch (err) {
        throw err;
    }
}

// Update Project Subcategory
export const updateProjectSubcategory = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.UPDATE_PROJECT_SUBCATEGORY.replace(":id", id)}`;
        const { data } = await axios.put(endpoint, payload);
        invalidateRequestCache('projectSubcategories');
        return data;
    } catch (err) {
        throw err;
    }
}

// Delete Project Subcategory
export const deleteProjectSubcategory = async (id: string, targetId?: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.DELETE_PROJECT_SUBCATEGORY.replace(":id", id)}`;
        const { data } = await axios.delete(endpoint, { data: targetId ? { targetId } : {} });
        invalidateRequestCache('projectSubcategories');
        return data;
    } catch (err) {
        throw err;
    }
}

// Get All Project Services
export const getAllProjectServices = async () => {
    try {
        return await cachedRequest('projectServices', async () => {
            const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_ALL_PROJECT_SERVICES}`;
            const { data } = await axios.get(endpoint);
            return data;
        }, LOOKUP_TTL);
    } catch (err) {
        throw err;
    }
}

// Get Project Service By Id
export const getProjectServiceById = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_SERVICE_BY_ID}?id=${id}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}

// Create Project Service
export const createProjectService = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.CREATE_PROJECT_SERVICE}`;
        const { data } = await axios.post(endpoint, payload);
        invalidateRequestCache('projectServices');
        return data;
    } catch (err) {
        throw err;
    }
}

// Update Project Service
export const updateProjectService = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.UPDATE_PROJECT_SERVICE.replace(":id", id)}`;
        const { data } = await axios.put(endpoint, payload);
        invalidateRequestCache('projectServices');
        return data;
    } catch (err) {
        throw err;
    }
}

// Delete Project Service
export const deleteProjectService = async (id: string, targetId?: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.DELETE_PROJECT_SERVICE.replace(":id", id)}`;
        const payload = targetId ? { targetId } : {};
        const { data } = await axios.delete(endpoint, { data: payload });
        invalidateRequestCache('projectServices');
        return data;
    } catch (err) {
        throw err;
    }
}

// Get All Project Statuses
export const getAllProjectStatuses = async () => {
    try {
        return await cachedRequest('projectStatuses', async () => {
            const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_ALL_PROJECT_STATUSES}`;
            const { data } = await axios.get(endpoint);
            return data;
        }, LOOKUP_TTL);
    } catch (err) {
        throw err;
    }
}

// Get Project Status By Id
export const getProjectStatusById = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_STATUS_BY_ID}?id=${id}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}


// Create Project Status
export const createProjectStatus = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.CREATE_PROJECT_STATUS}`;
        const { data } = await axios.post(endpoint, payload);
        invalidateRequestCache('projectStatuses');
        return data;
    } catch (err) {
        throw err;
    }
}

// Update Project Status
export const updateProjectStatus = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.UPDATE_PROJECT_STATUS.replace(":id", id)}`;
        const { data } = await axios.put(endpoint, payload);
        invalidateRequestCache('projectStatuses');
        return data;
    } catch (err) {
        throw err;
    }
}

// Delete Project Status
export const deleteProjectStatus = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.DELETE_PROJECT_STATUS.replace(":id", id)}`;
        const { data } = await axios.delete(endpoint);
        invalidateRequestCache('projectStatuses');
        return data;
    } catch (err) {
        throw err;
    }
}

// Get Project status count
export const getProjectStatusCount = async (startDate: string, endDate: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_COUNT_BY_STATUS}`;
        const { data } = await axios.get(endpoint, {
            params: {
                startDate,
                endDate
            }
        });
        return data;
    } catch (err) {
        throw err;
    }
}


// Get Project team
export const getProjectTeamCount = async (startDate: string, endDate: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_COUNT_BY_TEAM}`;
        const { data } = await axios.get(endpoint, {
            params: {
                startDate,
                endDate
            }
        });
        return data;
    } catch (err) {
        throw err;
    }
}

// Projects grouped by EXTERNAL TEAM. groupBy = 'companyType' | 'company' | 'contact'.
// Returns { projectCountByExternalTeam: [{ id, name, color, projectsCount }] } incl. NA.
export const getProjectExternalTeamCount = async (
    startDate: string,
    endDate: string,
    groupBy: "companyType" | "company" | "contact"
) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_COUNT_BY_EXTERNAL_TEAM}`;
        const { data } = await axios.get(endpoint, {
            params: { startDate, endDate, groupBy },
        });
        return data;
    } catch (err) {
        throw err;
    }
};

// Get Project category count
export const getProjectCategoryCount = async (startDate: string, endDate: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_COUNT_BY_CATEGORY}`;
        const { data } = await axios.get(endpoint, {
            params: {
                startDate,
                endDate
            }
        });
        return data;
    } catch (err) {
        throw err;
    }
}

// Get all project services count
export const getProjectServiceCount = async (startDate: string, endDate: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_COUNT_BY_SERVICES}`;
        const { data } = await axios.get(endpoint, {
            params: {
                startDate,
                endDate
            }
        });
        return data;
    } catch (err) {
        throw err;
    }
}

// Get project subcategory count
export const getProjectSubcategoryCount = async (startDate: string, endDate: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_COUNT_BY_SUBCATEGORY}`;
        const { data } = await axios.get(endpoint, {
            params: {
                startDate,
                endDate
            }
        });
        return data;
    } catch (err) {
        throw err;
    }
}

// Get project status count yearly
export const getProjectStatusCountYearly = async (year: string, endDate: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_COUNT_BY_STATUS_YEARLY}`;
        const { data } = await axios.get(endpoint, {
            params: {
                year,
                endDate
            }
        });
        return data;
    } catch (err) {
        throw err;
    }
}

// Get project location count
export const getProjectLocationCount = async (startDate: string, endDate: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_COUNT_BY_LOCATION}`;
        const { data } = await axios.get(endpoint, {
            params: {
                startDate,
                endDate
            }
        });
        return data;
    } catch (err) {
        throw err;
    }
}

// Get All Projects with optional field selection
export const getAllProjects = async (fields?: string[]) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_ALL_PROJECTS}`;
        const { data } = await axios.get(endpoint, {
            params: {
                ...(fields?.length ? { fields: fields.join(',') } : {}),
            },
        });
        return data;
    } catch (err) {
        throw err;
    }
}

// Slim project picker list for the reimbursement form. Unlike getAllProjects
// (RBAC-gated by projects.view.team, so regular employees get 403), this is
// readable by ANY authenticated employee and returns only the fields the
// reimbursement modal needs. Same response shape as getAllProjects
// ({ data: { projects: [...] } }) so existing parsing keeps working.
/**
 * The expense form's project + File Location company options (slim, family-scoped by the server). Cached for the
 * default minute and shared in flight: the drafts inbox, its name lookups and the form all read it on one page.
 * Projects are created from many lead screens, so this expires rather than being invalidated per write.
 */
export const getReimbursementProjectOptions = async (): Promise<{
    data?: { projects?: any[]; companies?: { id: string; companyName: string; companyTypeId: string | null }[]; truncated?: boolean };
}> => {
    try {
        return await cachedRequest('reimbursementProjectOptions', async () => {
            const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_REIMBURSEMENT_PROJECT_OPTIONS}`;
            const { data } = await axios.get(endpoint);
            return data;
        });
    } catch (err) {
        throw err;
    }
}

export interface ReimbursementProjectRow {
    id: string;
    title: string | null;
    projectPrefix: string | null;
    fileLocationCompanyType: string | null;
    fileLocationCompany: string | null;
    status: { id: string; name: string } | null;
}

export interface ReimbursementCompanyRow {
    id: string;
    companyName: string;
    companyTypeId: string | null;
}

export interface ReimbursementOptionFacets {
    companyTypeIds: string[];
    statusIds: string[];
}

export interface ReimbursementProjectQuery {
    q?: string;
    companyId?: string;
    companyTypeId?: string;
    statusId?: string;
    /** Resolve exactly these projects — a saved selection. */
    ids?: string[];
    limit?: number;
}

const compact = (params: Record<string, unknown>) =>
    Object.fromEntries(
        Object.entries(params)
            .map(([k, v]) => [k, Array.isArray(v) ? v.join(',') : v])
            .filter(([, v]) => v !== undefined && v !== null && v !== ''),
    );

/**
 * One page of projects matching what the user typed (typeahead). Replaces downloading every project: the server
 * returns at most `limit` slim rows, org-family scoped, readable by any employee. `signal` lets the caller drop a
 * request that a newer keystroke has made stale.
 */
export const searchReimbursementProjects = async (
    query: ReimbursementProjectQuery,
    signal?: AbortSignal,
): Promise<{ projects: ReimbursementProjectRow[]; hasMore: boolean }> => {
    const { data } = await axios.get(`${API_BASE_URL}/${LEAD_PROJECT_COMPANY.SEARCH_REIMBURSEMENT_PROJECTS}`, {
        params: compact({ ...query }),
        signal,
    });
    return { projects: data?.data?.projects ?? [], hasMore: !!data?.data?.hasMore };
};

/** One page of the File Location companies of the caller's projects, by name and/or company type. */
export const searchReimbursementCompanies = async (
    query: { q?: string; companyTypeId?: string; ids?: string[]; limit?: number },
    signal?: AbortSignal,
): Promise<{ companies: ReimbursementCompanyRow[]; hasMore: boolean }> => {
    const { data } = await axios.get(`${API_BASE_URL}/${LEAD_PROJECT_COMPANY.SEARCH_REIMBURSEMENT_COMPANIES}`, {
        params: compact({ ...query }),
        signal,
    });
    return { companies: data?.data?.companies ?? [], hasMore: !!data?.data?.hasMore };
};

/** Which company types / statuses the dropdowns may offer, optionally narrowed to a type or company. */
export const getReimbursementOptionFacets = async (
    scope: { companyId?: string; companyTypeId?: string },
    signal?: AbortSignal,
): Promise<ReimbursementOptionFacets> => {
    const { data } = await axios.get(`${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_REIMBURSEMENT_OPTION_FACETS}`, {
        params: compact({ ...scope }),
        signal,
    });
    return { companyTypeIds: data?.data?.companyTypeIds ?? [], statusIds: data?.data?.statusIds ?? [] };
};

// Every project that has coordinates (no pagination) — used by the map only.
export const getProjectMapPoints = async () => {
    try {
        // TTL 0 = share the in-flight request only (a double mount fired it twice), never stale.
        return await cachedRequest('projectMapPoints', async () => {
            const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_MAP_POINTS}`;
            const { data } = await axios.get(endpoint);
            return data;
        }, 0);
    } catch (err) {
        throw err;
    }
}

export const getAllProjectCountForPrefix = async () => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_COUNT_FOR_PREFIX}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}

// Get All Teams
export const getAllTeams = async (page: number = 1, limit: number = 5) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_ALL_TEAMS}`;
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
}
//CREATE TEAM
export const createTeam = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.CREATE_TEAM}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    } catch (err) {
        console.log("create team error", err);
        throw err;
    }
}

// CREATE TEAM WITH MEMBERS
export const createTeamWithMembers = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.CREATE_TEAM_WITH_MEMBERS}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    } catch (err) {
        console.log("create team with members error", err);
        throw err;
    }
}
export const updateTeam = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.UPDATE_TEAM_BY_ID.replace(":id", id)}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    } catch (err) {
        console.log("update team error", err);
        throw err;
    }
}
export const deleteTeam = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.DELETE_TEAM_BY_ID.replace(":id", id)}`;
        const { data } = await axios.delete(endpoint);
        return data;
    } catch (err) {
        console.log("delete team error", err);
        throw err;
    }
}

export const getAllTeamsMember = async () => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_ALL_TEAMS_MEMBERS}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        console.log("teams error", err);
        throw err;
    }
}

export const deleteMember = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.DELETE_MEMBER.replace(":id", id)}`;
        const { data } = await axios.delete(endpoint);
        return data;
    } catch (err) {
        console.log("teams error", err);
        throw err;
    }
}

// Delete Team


export const updateMemberRole = async (id: string, role: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.UPDATE_MEMBER_ROLE.replace(":id", id)}`;
        const { data } = await axios.put(endpoint, { role });
        return data;
    } catch (err) {
        console.log("update member role error", err);
        throw err;
    }
}

export const createMultipleTeamMembers = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.CREATE_MULTIPLE_TEAMS_MEMBERS}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    } catch (err) {
        console.log("create multiple team members error", err);
        throw err;
    }
}

// Move an employee to another team (one team per employee). Keeps the Teams page
// and the employee's onboarding team assignment in sync. Pass teamId=null to detach.
export const moveEmployeeTeam = async (employeeId: string, teamId: string | null) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.MOVE_TEAM_MEMBER}`;
        const { data } = await axios.put(endpoint, { employeeId, teamId });
        return data;
    } catch (err) {
        console.log("move employee team error", err);
        throw err;
    }
}

// One-time backfill so employees onboarded before the sync appear on the Teams page.
export const backfillTeamMemberships = async () => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.BACKFILL_TEAM_MEMBERSHIPS}`;
        const { data } = await axios.post(endpoint, {});
        return data;
    } catch (err) {
        console.log("backfill team memberships error", err);
        throw err;
    }
}

// Get All stakeholders services
export const getAllStakeholders = async () => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_ALL_STAKEHOLDER_SERVICES}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}

// Create stakeholder service
export const createStakeholder = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.CREATE_STAKEHOLDER_SERVICE}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
}

// Update stakeholder service
export const updateStakeholderService = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.UPDATE_STAKEHOLDER_SERVICE.replace(":id", id)}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
}

// Delete stakeholder service
export const deleteStakeholderService = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.DELETE_STAKEHOLDER_SERVICE.replace(":id", id)}`;
        const { data } = await axios.delete(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}

// Get projects by company id
export const getProjectsByCompanyId = async (
    id: string,
    options?: { includeProjectId?: string; ongoingStatusIds?: string[] }
) => {
    try {
        const params = new URLSearchParams();
        if (options?.includeProjectId) {
            params.set("includeProjectId", options.includeProjectId);
        }
        if (options?.ongoingStatusIds?.length) {
            params.set("ongoingStatusIds", options.ongoingStatusIds.join(","));
        }
        const query = params.toString() ? `?${params.toString()}` : "";
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECTS_BY_COMPANY_ID.replace(":companyId", id)}${query}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}

// Get projects an employee is involved in (assignee / PM / team / internal member)
export const getProjectsByEmployeeId = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECTS_BY_EMPLOYEE_ID.replace(":employeeId", id)}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}

export type AssignTarget = { employeeId: string } | { contactId: string };

export interface AssignableProject {
    id: string;
    title: string;
    projectNumber: string | null;
    status: { name: string; color: string | null } | null;
    teamName: string | null;
    alreadyAdded: boolean;
    /** null = project has no execution team (or the target is a contact). */
    inTeam: boolean | null;
}

// Every project, flagged for the "Add to projects" dialog
export const getAssignableProjects = async (target: AssignTarget): Promise<AssignableProject[]> => {
    const { data } = await axios.get(`${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_ASSIGNABLE_PROJECTS}`, { params: target });
    return data?.data?.projects ?? [];
}

/**
 * Ids per request. The API allows 500 (`assignProjectsSchema`); 80 matches one
 * server transaction, so each call returns quickly and the dialog can move the
 * progress bar instead of waiting on one long post.
 */
const ASSIGN_PROJECTS_BATCH = 80;

export type AssignProgress = {
    /** Projects the server accepted. */
    saved: number;
    /** Projects whose request has finished (saved or reported failed). */
    finished: number;
    total: number;
    /** Ids accepted so far. A copy — the caller can keep it after the next batch mutates the buffer. */
    savedIds: string[];
    /** Ids in the request that is in flight. Empty once saving has stopped on an error. */
    activeIds: string[];
};

const assignErrorText = (err: unknown): string => {
    const data = (err as { response?: { data?: { message?: string; detail?: string; validationError?: { errors?: string[] }[] } } })?.response?.data;
    const field = data?.validationError?.flatMap((v) => v.errors ?? []).find(Boolean);
    return field || data?.detail || data?.message || 'Could not update';
};

// Add an employee / contact to many projects at once.
// Posted in batches so a large selection is not one request the gateway can drop,
// and so `onProgress` can tick after each batch.
export const assignToProjects = async (
    target: AssignTarget,
    leadIds: string[],
    startDate: string,
    onProgress?: (progress: AssignProgress) => void,
) => {
    const added: string[] = [];
    const failed: { id: string; message: string }[] = [];
    const total = leadIds.length;
    for (let i = 0; i < leadIds.length; i += ASSIGN_PROJECTS_BATCH) {
        const batch = leadIds.slice(i, i + ASSIGN_PROJECTS_BATCH);
        onProgress?.({ saved: added.length, finished: added.length + failed.length, total, savedIds: added.slice(), activeIds: batch.slice() });
        try {
            const { data } = await axios.post(`${API_BASE_URL}/${LEAD_PROJECT_COMPANY.ASSIGN_PROJECTS}`, { ...target, leadIds: batch, startDate });
            const page = data?.data as { added?: string[]; failed?: { id: string; message: string }[] } | undefined;
            if (page?.added?.length) added.push(...page.added);
            if (page?.failed?.length) failed.push(...page.failed);
            onProgress?.({ saved: added.length, finished: added.length + failed.length, total, savedIds: added.slice(), activeIds: [] });
        } catch (err) {
            // Nothing saved yet: let the dialog show the request error as it always has.
            if (added.length === 0 && failed.length === 0) throw err;
            const message = assignErrorText(err);
            batch.forEach((id) => failed.push({ id, message }));
            onProgress?.({ saved: added.length, finished: added.length + failed.length, total, savedIds: added.slice(), activeIds: [] });
            break;
        }
    }
    return { added, failed };
}

export interface ManagedProject {
    leadId: string;
    title: string;
    projectNumber: string | null;
    isPrimary: boolean;
    /** Employees who could take over: the project's active team, minus the leaver. */
    candidateIds: string[];
}

// Projects an employee currently manages, for the exit handover dialog
export const getManagedProjects = async (employeeId: string): Promise<ManagedProject[]> => {
    const { data } = await axios.get(`${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_MANAGED_PROJECTS.replace(":employeeId", employeeId)}`);
    return data?.data?.projects ?? [];
}

// Get rating by company id
export const getRatingByCompanyId = async (id: string) => {
    if (!id || id === "undefined" || id === "null") return { data: { companyRating: [] } };
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_RATING_BY_COMPANY_ID.replace(":companyId", id)}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}

// Get all project data for overview by id
export const getAllProjectDataForOverviewById = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_ALL_PROJECT_DATA_FOR_OVERVIEW_BY_ID.replace(":id", id)}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}

// Get Project by id
export const getProjectById = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_BY_ID.replace(":id", id)}`;
        const { data } = await axios.get(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}


// Update Project by id
export const updateProjectById = async (id: string, payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.UPDATE_PROJECT.replace(":id", id)}`;
        const { data } = await axios.put(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
}

// Create Project
export const createProject = async (payload: any) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.CREATE_PROJECT}`;
        const { data } = await axios.post(endpoint, payload);
        return data;
    } catch (err) {
        throw err;
    }
}

// Delete Project by id
export const deleteProjectById = async (id: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.DELETE_PROJECT.replace(":id", id)}`;
        const { data } = await axios.delete(endpoint);
        return data;
    } catch (err) {
        throw err;
    }
}

// Get Project count by company type
export const getProjectCountByCompanyType = async (startDate: string, endDate: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_COUNT_BY_COMPANY_TYPE}`;
        const { data } = await axios.get(endpoint, {
            params: {
                startDate,
                endDate
            }
        });
        return data;
    } catch (err) {
        throw err;
    }
}

// Get Project count by company type yearly
export const getProjectCountByCompanyTypeYearly = async (startDate: string, endDate: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${LEAD_PROJECT_COMPANY.GET_PROJECT_COUNT_BY_COMPANY_TYPE_YEARLY}`;
        const { data } = await axios.get(endpoint, {
            params: {
                startDate,
                endDate
            }
        });
        return data;
    } catch (err) {
        throw err;
    }
}

export const exportProjectDocx = async (projectId: string, editedData: any) => {
    try {
        const endpoint = `${API_BASE_URL}/api/projects/export/docx`;
        const { data } = await axios.post(endpoint, {
            project_id: projectId,
            edited_data: editedData
        }, { responseType: 'blob' });
        return data;
    } catch (err) {
        throw err;
    }
}

export const exportProjectPdf = async (projectId: string, editedData: any) => {
    try {
        const endpoint = `${API_BASE_URL}/api/projects/export/pdf`;
        const { data } = await axios.post(endpoint, {
            project_id: projectId,
            edited_data: editedData
        }, { responseType: 'blob' });
        return data;
    } catch (err) {
        throw err;
    }
}