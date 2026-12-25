import { ChartCard } from "@/ds/patterns/chart-card";
import { DonutChart, DonutChartVariant } from "@/ds/patterns/donut-chart";

import type { TaskChartData } from "@utils/taskStatistics";

interface TaskCustomChartProps {
  data: TaskChartData[];
  title: string;
}

const formatTaskCount = (count: number) => `${count} task${count !== 1 ? "s" : ""}`;

const TaskCustomChart = ({ data, title }: TaskCustomChartProps) => (
  <ChartCard title={title} className="h-full">
    <DonutChart
      aria-label={title}
      variant={DonutChartVariant.PIE}
      items={data.map(({ label, value, color }) => ({ label, value, tone: color }))}
      formatValue={formatTaskCount}
    />
  </ChartCard>
);

export default TaskCustomChart;
