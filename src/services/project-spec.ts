import type { ProjectSpec, SpecSection } from '@app/modules/project-spec/types';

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
