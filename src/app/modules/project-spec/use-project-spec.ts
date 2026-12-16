import { useCallback, useEffect, useRef, useState } from 'react';
import { isAxiosError } from 'axios';

import { toast } from '@/ds/ui/sonner';

import { getLeadById } from '@services/leads';
import { getProjectSpec, ProjectSpecResponse, saveLeadSpec, updateProjectSpec } from '@services/project-spec';
import eventBus from '@utils/EventBus';
import { EVENT_KEYS } from '@constants/eventKeys';
import { errorText } from './values';

import type { LeadSpec, SpecValue } from './types';

export interface SaveResult {
  ok: boolean;
  conflict: boolean;
}

export type SaveValues = (values: Record<string, SpecValue | null>) => Promise<SaveResult>;

export const useProjectSpec = (projectId: string) => {
  const [spec, setSpec] = useState<LeadSpec | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const revision = useRef<number>(0);

  const accept = useCallback((next: LeadSpec) => {
    revision.current = next.revisionCount;
    setSpec(next);
  }, []);

  const reload = useCallback(async (): Promise<LeadSpec | null> => {
    try {
      const next = (await getProjectSpec(projectId)).data?.spec ?? null;
      if (next) accept(next);
      return next;
    } catch {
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

  // A save is recorded in the lead's history, which moves the lead's revision; hand the page the
  // fresh lead so its other cards do not report a conflict. Passing the lead avoids its spinner.
  const refreshLead = () => setTimeout(async () => {
    try {
      const lead = (await getLeadById(projectId, { _t: Date.now() })).data.data.lead;
      eventBus.emit(EVENT_KEYS.leadUpdated, { id: projectId, lead });
    } catch {
      // Saved already; the page picks up the new revision on its next load.
    }
  }, 1500);

  const send = async (request: () => Promise<ProjectSpecResponse>): Promise<SaveResult> => {
    let message = 'Something went wrong. Please try again.';
    let isError = true;
    let conflict = false;

    try {
      const response = await request();
      message = response.message || message;
      if (!response.hasError && response.data) {
        isError = false;
        accept(response.data.spec);
        refreshLead();
      }
    } catch (error) {
      message = errorText(error, message);
      conflict = isAxiosError(error) && error.response?.status === 409;
    } finally {
      if (isError) toast.error(message);
      else toast.success(message);
    }

    return { ok: !isError, conflict };
  };

  const save: SaveValues = (values) => send(() => updateProjectSpec(projectId, values, revision.current));
  const pickTemplate = (templateId: string) => send(() => saveLeadSpec(projectId, { templateId: templateId || null }));

  return { spec, loading, reload, save, pickTemplate };
};
