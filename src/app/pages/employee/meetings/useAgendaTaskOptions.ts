import { useMemo } from 'react';

import { buildTaskPathOptions } from '../tasks/components/TaskPathSelect';
import { usePresetTasks } from '../tasks/useTaskQueries';
import { useProjectDeliverables } from '../tasks/useProjectDeliverables';
import { getPresetSubtreeIds } from '@utils/presetTaskHierarchy';
import type { PresetTask } from '../tasks/taskDomain';

/**
 * What an agenda item (or a MoM topic) can be: the project's deliverable tasks, or every
 * preset task when the meeting has no project / the project has no deliverables yet.
 */
export function useAgendaTaskOptions(projectId: string | null) {
  const presetsQuery = usePresetTasks('PROJECT');
  const deliverables = useProjectDeliverables(projectId);
  const { deliverableTaskIds } = deliverables;
  const options = useMemo(() => {
    const presets = (presetsQuery.data?.presetTaskStatuses ?? []) as PresetTask[];
    if (!projectId || deliverableTaskIds.length === 0) return buildTaskPathOptions(presets);
    const only = new Set<string>();
    deliverableTaskIds.forEach((id) => getPresetSubtreeIds(presets, id).forEach((n) => only.add(n)));
    return buildTaskPathOptions(presets, only);
  }, [presetsQuery.data, projectId, deliverableTaskIds]);
  return { options, loading: presetsQuery.isLoading || (!!projectId && deliverables.isFetching) };
}
