import { useCallback, useEffect, useRef, useState } from 'react';
import { isAxiosError } from 'axios';

import { toast } from '@/ds/ui/sonner';

import { getLeadById } from '@services/leads';
import { getProjectSpec, updateProjectSpec } from '@services/project-spec';
import eventBus from '@utils/EventBus';
import { EVENT_KEYS } from '@constants/eventKeys';

import type { FieldErrors, ProjectSpec, SpecSection } from './types';

export interface SaveResult {
  ok: boolean;
  conflict: boolean;
  message: string;
  fieldErrors: FieldErrors;
}

export type SaveSection = (section: SpecSection, data: Record<string, unknown>) => Promise<SaveResult>;

interface ApiFailure {
  detail?: string;
  message?: string;
  validationError?: Array<{ field?: string; errors: string[] }>;
}

/** `data.floors[0].count` → `floors.0.count`, the key the form reads. */
const fieldErrorsOf = (failure: ApiFailure | undefined): FieldErrors =>
  Object.fromEntries((failure?.validationError ?? []).map((v) => [
    String(v.field ?? '').replace(/^data\./, '').replace(/\[(\d+)\]/g, '.$1'),
    v.errors.join(' ').replace(/^data\.\S+ /, ''),
  ]));

export const useProjectSpec = (projectId: string) => {
  const [spec, setSpec] = useState<ProjectSpec | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [failed, setFailed] = useState<boolean>(false);
  const revision = useRef<number>(0);

  const accept = useCallback((next: ProjectSpec) => {
    revision.current = next.revisionCount;
    setSpec(next);
  }, []);

  const reload = useCallback(async (): Promise<ProjectSpec | null> => {
    try {
      const next = (await getProjectSpec(projectId)).data?.spec ?? null;
      if (next) accept(next);
      setFailed(!next);
      return next;
    } catch {
      setFailed(true);
      return null;
    } finally {
      setLoading(false);
    }
  }, [projectId, accept]);

  useEffect(() => {
    setSpec(null);
    setLoading(true);
    reload();
  }, [reload]);

  // The save is recorded in the lead's history, which moves the lead's revision; hand the page the
  // fresh lead so its other cards do not report a conflict. Passing the lead avoids its spinner.
  const refreshLead = () => setTimeout(async () => {
    try {
      const lead = (await getLeadById(projectId, { _t: Date.now() })).data.data.lead;
      eventBus.emit(EVENT_KEYS.leadUpdated, { id: projectId, lead });
    } catch {
      // The sheet is saved; the page picks up the new revision on its next load.
    }
  }, 1500);

  const save: SaveSection = async (section, data) => {
    let message = 'Something went wrong. Please try again.';
    let isError = true;
    let conflict = false;
    let fieldErrors: FieldErrors = {};

    try {
      const response = await updateProjectSpec(projectId, section, data, revision.current);
      message = response.message || message;
      if (!response.hasError && response.data) {
        isError = false;
        accept(response.data.spec);
        refreshLead();
      }
    } catch (error) {
      if (isAxiosError<ApiFailure>(error)) {
        message = error.response?.data?.detail || error.response?.data?.message || message;
        conflict = error.response?.status === 409;
        fieldErrors = fieldErrorsOf(error.response?.data);
      }
    } finally {
      if (isError) toast.error(message);
      else toast.success(message);
    }

    return { ok: !isError, conflict, message, fieldErrors };
  };

  return { spec, loading, failed, reload, save };
};
