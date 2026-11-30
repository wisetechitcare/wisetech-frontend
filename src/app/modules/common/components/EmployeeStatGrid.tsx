import React, { useEffect, useMemo } from "react";
import dayjs from "dayjs";
import { ChevronRight } from "lucide-react";
import { AutoGrid } from "@/ds/patterns/auto-grid";
import { EmptyState } from "@/ds/patterns/empty-state";
import { PersonCell } from "@/ds/patterns/person";
import { Badge } from "@/ds/ui/badge";
import { Card, CardContent } from "@/ds/ui/card";
import type { SemanticTone } from "@app/theme/tokens";
import { formatDate, formatDateLong } from "@utils/dateFormats";
import {
  groupEmployeeStatItems,
  sortEmployeeStatGroups,
  totalOfGroups,
  formatStatTotal,
  pluralizeUnit,
  type EmployeeStatGroup,
  type EmployeeStatItem,
  type StatSortOption,
} from "./employeeStatGrouping";

/**
 * Cards inside the attendance stat dialog. Identity is Patterns/Person.
 * A date such as "2 November 2026" is shown in full; it is not clipped.
 */

export type { EmployeeStatItem, EmployeeStatGroup, StatSortOption };

export interface EmployeeStatGridProps {
  items: EmployeeStatItem[];
  minTileWidth?: number;
}

export const EmployeeStatGrid: React.FC<EmployeeStatGridProps> = ({ items, minTileWidth = 248 }) => (
  <AutoGrid min={minTileWidth} max={480} stretch>
    {items.map((item) => (
      <Card key={item.key} size="sm" variant="panel">
        <CardContent className="flex flex-col gap-2">
          <PersonCell
            layout="card"
            name={item.name}
            code={item.code}
            avatarUrl={item.avatarUrl}
            subtitle={item.designation || "No designation"}
          />
          {item.meta ? <div className="min-w-0 text-sm text-muted-foreground">{item.meta}</div> : null}
        </CardContent>
      </Card>
    ))}
  </AutoGrid>
);

export type StatDateStyle = "compact" | "long";

const dateFormatter = (style: StatDateStyle) => (style === "long" ? formatDateLong : formatDate);

function spanLabel(group: EmployeeStatGroup, style: StatDateStyle): string {
  if (!group.firstDate) return "—";
  const fmt = dateFormatter(style);
  const from = fmt(group.firstDate);
  if (!group.lastDate || group.lastDate === group.firstDate) return from;
  return `${from} → ${fmt(group.lastDate)}`;
}

const TONE_BADGE: Record<SemanticTone, "brand" | "success" | "danger" | "warning" | "blue" | "info" | "neutral"> = {
  brand: "brand",
  success: "success",
  danger: "danger",
  warning: "warning",
  indigo: "blue",
  cyan: "info",
  neutral: "neutral",
};

function CountBadge({ total, unit, tone }: { total: number; unit: string; tone: SemanticTone }) {
  return (
    <Badge variant={TONE_BADGE[tone]} className="h-auto flex-col px-2.5 py-1 leading-tight">
      <span className="text-base font-bold">{formatStatTotal(total)}</span>
      <span className="text-[10px] font-semibold tracking-wide uppercase">{pluralizeUnit(total, unit)}</span>
    </Badge>
  );
}

export interface EmployeeStatGroupViewProps {
  items: EmployeeStatItem[];
  sort?: StatSortOption;
  tone?: SemanticTone;
  unit?: string;
  openKey?: string | null;
  onOpenChange?: (group: EmployeeStatGroup | null) => void;
  dateStyle?: StatDateStyle;
  minTileWidth?: number;
}

export const EmployeeStatGroupView: React.FC<EmployeeStatGroupViewProps> = ({
  items,
  sort = "count-desc",
  tone = "brand",
  unit = "day",
  openKey = null,
  onOpenChange,
  dateStyle = "long",
  minTileWidth = 248,
}) => {
  const groups = useMemo(
    () => sortEmployeeStatGroups(groupEmployeeStatItems(items), sort),
    [items, sort],
  );
  const open = groups.find((g) => g.key === openKey) ?? null;

  useEffect(() => {
    if (openKey && !open) onOpenChange?.(null);
  }, [openKey, open, onOpenChange]);

  if (open) {
    return <EmployeeStatOccurrenceList group={open} tone={tone} unit={unit} dateStyle={dateStyle} />;
  }

  const totalDays = totalOfGroups(groups);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-semibold">
          {groups.length} {groups.length === 1 ? "employee" : "employees"} · {formatStatTotal(totalDays)} {pluralizeUnit(totalDays, unit)}
        </span>
        <span className="hidden text-muted-foreground sm:inline">Select an employee to see each day</span>
      </div>
      <AutoGrid min={minTileWidth} max={480} stretch>
        {groups.map((group) => {
          const label = `${group.name}, ${formatStatTotal(group.total)} ${pluralizeUnit(group.total, unit)}. View each day`;
          const soleMeta = group.items.length === 1 ? group.items[0].meta : null;
          return (
            <Card
              key={group.key}
              size="sm"
              variant="panel"
              interactive
              role="button"
              tabIndex={0}
              aria-label={label}
              onClick={() => onOpenChange?.(group)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenChange?.(group);
                }
              }}
            >
              <CardContent className="flex flex-col gap-2">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <PersonCell
                      layout="card"
                      name={group.name}
                      code={group.code}
                      avatarUrl={group.avatarUrl}
                      subtitle={group.designation || "No designation"}
                    />
                  </div>
                  <CountBadge total={group.total} unit={unit} tone={tone} />
                </div>
                {soleMeta ? <div className="min-w-0 text-sm text-muted-foreground">{soleMeta}</div> : null}
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-2">
                  <span className="text-sm text-foreground">{spanLabel(group, dateStyle)}</span>
                  <span className="inline-flex shrink-0 items-center gap-0.5 text-sm font-semibold text-primary">
                    Details
                    <ChevronRight aria-hidden className="size-4" />
                  </span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </AutoGrid>
    </div>
  );
};

export interface EmployeeStatOccurrenceListProps {
  group: EmployeeStatGroup;
  tone?: SemanticTone;
  unit?: string;
  dateStyle?: StatDateStyle;
}

export const EmployeeStatOccurrenceList: React.FC<EmployeeStatOccurrenceListProps> = ({
  group,
  tone = "brand",
  unit = "day",
  dateStyle = "long",
}) => (
  <div className="flex min-w-0 flex-col gap-3">
    <Card size="sm" variant="panel">
      <CardContent className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <PersonCell
            layout="card"
            name={group.name}
            code={group.code}
            avatarUrl={group.avatarUrl}
            subtitle={group.designation || "No designation"}
          />
        </div>
        <CountBadge total={group.total} unit={unit} tone={tone} />
      </CardContent>
    </Card>
    <AutoGrid min={232} max={360} stretch>
      {group.items.map((item) => {
        const day = item.date ? dayjs(item.date) : null;
        return (
          <Card key={item.key} size="sm" variant="panel">
            <CardContent className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">
                  {item.date ? dateFormatter(dateStyle)(item.date) : "—"}
                </span>
                {day?.isValid() && <Badge variant="brand">{day.format("dddd")}</Badge>}
              </div>
              {item.meta ? <div className="min-w-0 text-sm text-muted-foreground">{item.meta}</div> : null}
            </CardContent>
          </Card>
        );
      })}
    </AutoGrid>
  </div>
);

export interface StatEmptyStateProps {
  searchQuery?: string;
  emptyMessage?: string;
}

export const StatEmptyState: React.FC<StatEmptyStateProps> = ({ searchQuery, emptyMessage }) => {
  const q = (searchQuery ?? "").trim();
  return (
    <EmptyState
      size="sm"
      variant={q ? "no-match" : "empty"}
      title={q ? "No matches found" : "Nothing to show here"}
      description={
        q
          ? `No employee matches "${q}".`
          : emptyMessage || "No employees fall into this category for the selected period."
      }
    />
  );
};

export default EmployeeStatGrid;
