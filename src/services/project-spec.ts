import type { LeadSpec, SpecTemplate, SpecTemplateInput, SpecValue } from '@app/modules/project-spec/types';

import { api } from '@/lib/apiClient';
import { LEAD_PROJECT_COMPANY } from '@constants/api-endpoint';

export interface ProjectSpecResponse {
  hasError: boolean;
  message?: string;
  data?: { spec: LeadSpec };
}

type Values = Record<string, SpecValue | null>;

const projectUrl = (projectId: string) => LEAD_PROJECT_COMPANY.PROJECT_SPEC.replace(':projectId', projectId);
const leadUrl = (leadId: string) => LEAD_PROJECT_COMPANY.LEAD_SPEC_TEMPLATE.replace(':leadId', leadId);
const templateUrl = (id: string) => LEAD_PROJECT_COMPANY.SPEC_TEMPLATE.replace(':id', id);

export const getProjectSpec = (projectId: string) => api.get<ProjectSpecResponse>(projectUrl(projectId));

export const updateProjectSpec = (projectId: string, values: Values, expectedRevisionCount: number) =>
  api.patch<ProjectSpecResponse>(projectUrl(projectId), { values, expectedRevisionCount });

export const getLeadSpec = (leadId: string) => api.get<ProjectSpecResponse>(leadUrl(leadId));

export const saveLeadSpec = (leadId: string, body: { templateId: string | null; values?: Values }) =>
  api.put<ProjectSpecResponse>(leadUrl(leadId), body);

export const getSpecTemplates = () => api.get<{ data?: { templates: SpecTemplate[] } }>(LEAD_PROJECT_COMPANY.SPEC_TEMPLATES);

export const saveSpecTemplate = (input: SpecTemplateInput, id?: string) => {
  if (!id) return api.post<ProjectSpecResponse>(LEAD_PROJECT_COMPANY.SPEC_TEMPLATES, input);
  return api.put<ProjectSpecResponse>(templateUrl(id), input);
};

export const deleteSpecTemplate = (id: string) => api.delete<ProjectSpecResponse>(templateUrl(id));
