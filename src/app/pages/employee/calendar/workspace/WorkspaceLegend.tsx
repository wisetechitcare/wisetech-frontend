import { AppearanceBadge } from "@/components/calendar/AppearanceBadge";
import { LegendFilter, type LegendFilterEntry } from "@/components/common/calendar/LegendFilter";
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

/** Whether an event's `filterKey` falls under any legend pick, or nothing is picked: "weekend" covers "weekend:saturday" and "weekend:sunday". */
export const matchesLegendKey = (filterKey: string, picks: string[]) =>
  picks.length === 0 || picks.some((pick) => filterKey === pick || filterKey.startsWith(`${pick}:`));

const entriesOf = (group: WorkspaceLegendGroup, config: WorkspaceEventConfig): LegendFilterEntry<string>[] => {
  const entry = (value: string, content: LegendFilterEntry<string>["content"]) => [{ value, content }];
  switch (group.key) {
    case WorkspaceEventType.MEETING:
      return config.meetings.enabled
        ? entry(group.key, <AppearanceBadge color={config.meetings.color} icon={config.meetings.icon} label={group.label} />)
        : [];
    case WorkspaceEventType.HOLIDAY:
      return config.holidays.enabled
        ? entry(group.key, <AppearanceBadge color={config.holidays.color} icon={config.holidays.icon} label={group.label} />)
        : [];
    case WorkspaceEventType.WEEKEND:
      return config.weekends.enabled
        ? entry(group.key, <span className="flex items-center gap-1.5 px-1.5 text-xs font-normal"><DynamicIcon name={config.weekends.icon} aria-hidden className="size-4 text-muted-foreground" />{group.label}</span>)
        : [];
    default:
      return group.children.flatMap((child) => {
        const audience = child.key.split(":")[1] as PersonAudience;
        const look = config.people[group.key as PersonDateKind][audience];
        const label = audience === PersonAudience.ACTIVE ? group.label : `${group.label} · ${child.label}`;
        return look.enabled ? entry(child.key, <AppearanceBadge color={look.color} icon={look.icon} label={label} />) : [];
      });
  }
};

interface WorkspaceLegendProps {
  config: WorkspaceEventConfig;
  /** Switched off in "Show on Calendar": an entry with nothing left to show leaves the legend. */
  hiddenCats: Set<string>;
  value: string[];
  onValueChange: (picks: string[]) => void;
}

/** Calendar → Configure's looks as the calendar's key, and a quick filter like the Meetings calendar's. */
export function WorkspaceLegend({ config, hiddenCats, value, onValueChange }: WorkspaceLegendProps) {
  const entries = WORKSPACE_LEGEND.flatMap((group) => entriesOf(group, config)).filter((entry) =>
    [...WORKSPACE_LEGEND_KEYS].some((key) => matchesLegendKey(key, [entry.value]) && !hiddenCats.has(key)),
  );
  return <LegendFilter label="Show only" entries={entries} value={value} onValueChange={onValueChange} />;
}
