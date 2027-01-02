import { useState } from "react";
import { CalendarRange, ListTodo } from "lucide-react";

import PeriodFilter, {
  type PeriodRange,
} from "@app/modules/common/components/PeriodFilter";
import Button from "@/components/common/button/Button";
import { AutoGrid } from "@/ds/patterns/auto-grid";
import { ChartCard } from "@/ds/patterns/chart-card";
import { DonutChart, DonutChartVariant } from "@/ds/patterns/donut-chart";
import { EmptyState } from "@/ds/patterns/empty-state";
import { PageHeader } from "@/ds/patterns/page-header";
import { StatCard } from "@/ds/patterns/stat-card";
import { Skeleton } from "@/ds/ui/skeleton";

import { PeriodMode } from "@/constants/common";
import { apiErrorMessage } from "@utils/apiError";
import { generateFiscalYearFromGivenYear } from "@utils/file";
import { toPeriodParams } from "@utils/periodRange";
import { convertTaskDataToChartData } from "@utils/taskStatistics";
import { useTaskOverview } from "@app/pages/employee/tasks/useTaskQueries";

const PERIOD_MODES = [
  PeriodMode.WEEKLY,
  PeriodMode.MONTHLY,
  PeriodMode.YEARLY,
  PeriodMode.CUSTOM,
];

const formatTaskCount = (count: number) =>
  `${count} task${count !== 1 ? "s" : ""}`;

interface TaskOverviewProps {
  dateSettingsEnabled: boolean;
}

const TaskOverview = ({ dateSettingsEnabled }: TaskOverviewProps) => {
  const [period, setPeriod] = useState<PeriodRange | null>(null);
  const periodParams = toPeriodParams(period);
  const { data, isError, error, refetch } = useTaskOverview(periodParams);

  const statuses = convertTaskDataToChartData(data?.tasks ?? []);
  const total = statuses.reduce((sum, { value }) => sum + value, 0);

  const renderContent = () => {
    if (period && !periodParams) {
      return (
        <EmptyState
          icon={<CalendarRange />}
          title="Pick a date range"
          description="Choose a start and end date above to see the tasks created in it."
        />
      );
    }
    if (isError && !data) {
      return (
        <EmptyState
          variant="error"
          title="Couldn't load the task overview"
          description={apiErrorMessage(
            error,
            "Check your connection and try again.",
          )}
          action={<Button onClick={() => refetch()}>Retry</Button>}
        />
      );
    }
    if (!data) {
      return (
        <div
          role="status"
          aria-label="Loading task overview"
          className="space-y-4"
        >
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      );
    }
    if (!statuses.length) {
      return (
        <EmptyState
          icon={<ListTodo />}
          title="No tasks created in this period"
          description="Pick another period, or create a task from the Tasks tab."
        />
      );
    }
    return (
      <div className="space-y-4">
        <AutoGrid min={140} stretch>
          <StatCard label="Total Tasks" value={total} hoverable={false} />
          {statuses.map(({ id, label, value, color }) => (
            <StatCard
              key={id}
              label={label}
              value={value}
              tone={color}
              hoverable={false}
            />
          ))}
        </AutoGrid>
        <ChartCard title="Tasks By Status">
          <div className="mx-auto w-full max-w-3xl">
            <DonutChart
              aria-label="Tasks By Status"
              variant={DonutChartVariant.PIE}
              items={statuses.map(({ label, value, color }) => ({
                label,
                value,
                tone: color,
              }))}
              formatValue={formatTaskCount}
            />
          </div>
        </ChartCard>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks Overview"
        description={
          periodParams ? `Tasks created in ${period?.label}` : undefined
        }
        actions={
          <PeriodFilter
            onChange={setPeriod}
            initialMode={PeriodMode.WEEKLY}
            allowedModes={PERIOD_MODES}
            storageKey="taskOverviewPeriodMode"
            useFiscalYear
            clampYearToToday={dateSettingsEnabled}
            getFiscalYearRange={generateFiscalYearFromGivenYear}
          />
        }
      />
      {renderContent()}
    </div>
  );
};

export default TaskOverview;
