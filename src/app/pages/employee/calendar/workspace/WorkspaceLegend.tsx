import { AppearanceBadge } from "@/components/calendar/AppearanceBadge";
import { EventLegend, type EventLegendEntry } from "@/components/common/calendar/EventLegend";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";

import {
  PersonAudience,
  type PersonDateKind,
  WORKSPACE_LEGEND,
  WORKSPACE_LEGEND_KEYS,
  WorkspaceEventType,
  type WorkspaceLegendGroup,
} from "@/lib/constants/calendar/workspace-event-type";
import type { WorkspaceEventConfig } from "@/lib/utils/calendar/workspace-events";

/** Whether an event's `filterKey` falls under a legend pick: "weekend" covers "weekend:saturday" and "weekend:sunday". */
export const matchesLegendKey = (filterKey: string, pick: string | null) =>
  !pick || filterKey === pick || filterKey.startsWith(`${pick}:`);

const entriesOf = (group: WorkspaceLegendGroup, config: WorkspaceEventConfig): EventLegendEntry<string>[] => {
  const entry = (value: string, label: string, content: EventLegendEntry<string>["content"]) => [{ value, label, content }];
  switch (group.key) {
    case WorkspaceEventType.MEETING:
      return config.meetings.enabled
        ? entry(group.key, group.label, <AppearanceBadge color={config.meetings.color} icon={config.meetings.icon} label={group.label} />)
        : [];
    case WorkspaceEventType.HOLIDAY:
      return config.holidays.enabled
        ? entry(group.key, group.label, <AppearanceBadge color={config.holidays.color} label={group.label} />)
        : [];
    case WorkspaceEventType.WEEKEND:
      return config.weekends.enabled
        ? entry(group.key, group.label, <><DynamicIcon name={config.weekends.icon} aria-hidden className="size-4 text-muted-foreground" />{group.label}</>)
        : [];
    default:
      return group.children.flatMap((child) => {
        const audience = child.key.split(":")[1] as PersonAudience;
        const look = config.people[group.key as PersonDateKind][audience];
        const label = audience === PersonAudience.ACTIVE ? group.label : `${group.label} · ${child.label}`;
        return look.enabled ? entry(child.key, label, <AppearanceBadge color={look.color} icon={look.icon} label={label} />) : [];
      });
  }
};

interface WorkspaceLegendProps {
  config: WorkspaceEventConfig;
  /** Switched off in "Show on Calendar": an entry with nothing left to show leaves the legend. */
  hiddenCats: Set<string>;
  value: string | null;
  onValueChange: (pick: string | null) => void;
}

/** Calendar → Configure's looks as the calendar's key, and a quick filter like the Meetings calendar's. */
export function WorkspaceLegend({ config, hiddenCats, value, onValueChange }: WorkspaceLegendProps) {
  const entries = WORKSPACE_LEGEND.flatMap((group) => entriesOf(group, config)).filter((entry) =>
    [...WORKSPACE_LEGEND_KEYS].some((key) => matchesLegendKey(key, entry.value) && !hiddenCats.has(key)),
  );
  return <EventLegend entries={entries} value={value} onValueChange={onValueChange} />;
}
