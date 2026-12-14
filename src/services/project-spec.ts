import type { ProjectSpec, SpecSection, SpecTemplate, SpecTemplateInput } from '@app/modules/project-spec/types';

import { api } from '@/lib/apiClient';
import { LEAD_PROJECT_COMPANY } from '@constants/api-endpoint';

export interface ProjectSpecResponse {
  hasError: boolean;
  message?: string;
  data?: { spec: ProjectSpec };
}

const url = (projectId: string) => LEAD_PROJECT_COMPANY.PROJECT_SPEC.replace(':projectId', projectId);

export const getProjectSpec = (projectId: string) => api.get<ProjectSpecResponse>(url(projectId));

export const updateProjectSpec = (
  projectId: string,
  section: SpecSection,
  data: Record<string, unknown>,
  expectedRevisionCount: number,
) => api.patch<ProjectSpecResponse>(url(projectId), { section, data, expectedRevisionCount });

export const getSpecTemplates = () => api.get<{ data?: { templates: SpecTemplate[] } }>(LEAD_PROJECT_COMPANY.SPEC_TEMPLATES);

export const saveSpecTemplate = (input: SpecTemplateInput, id?: string) => {
  if (!id) return api.post<ProjectSpecResponse>(LEAD_PROJECT_COMPANY.SPEC_TEMPLATES, input);
  return api.put<ProjectSpecResponse>(LEAD_PROJECT_COMPANY.SPEC_TEMPLATE.replace(':id', id), input);
};

export const deleteSpecTemplate = (id: string) =>
  api.delete<ProjectSpecResponse>(LEAD_PROJECT_COMPANY.SPEC_TEMPLATE.replace(':id', id));

export const setLeadSpecTemplate = (leadId: string, templateId: string | null) =>
  api.put<ProjectSpecResponse>(LEAD_PROJECT_COMPANY.LEAD_SPEC_TEMPLATE.replace(':leadId', leadId), { templateId });
