/** A day or month of a target chart. */
export interface LeadProgressStep {
  label: string;
  value: number;
  count: number;
  /** Any lead activity. The actual line stops after the last active step, and the forecast takes over. */
  isActive: boolean;
  /** The target line at this step. */
  target: number;
}

export interface LeadProgressPoint {
  label: string;
  /** The value so far, or null once the data ends. */
  actual: number | null;
  /** The leads so far. */
  count: number;
  target: number;
  forecast: number | null;
  /** What each remaining step must bring to reach the goal. */
  requiredPace: number;
  /** The value so far minus the goal. */
  gap: number;
}

const round2 = (value: number) => Number(value.toFixed(2));

/**
 * The running total towards a goal. The forecast grows by the average of the running totals so far, starting from
 * the last active step.
 */
export const buildLeadProgress = (steps: LeadProgressStep[], goal: number): LeadProgressPoint[] => {
  const lastActive = steps.map(({ isActive }) => isActive).lastIndexOf(true);

  let value = 0;
  let count = 0;
  const totals = steps.map((step) => ({ value: (value += step.value), count: (count += step.count) }));

  const activeTotals = totals.slice(0, lastActive + 1);
  const average = activeTotals.reduce((sum, total) => sum + total.value, 0) / (activeTotals.length || 1);
  const current = totals[lastActive]?.value ?? 0;

  return steps.map(({ label, target }, index) => {
    const total = totals[index];
    const actual = index <= lastActive ? total.value : null;
    const projected = index >= lastActive ? current + average * (index - lastActive) : 0;
    return {
      label,
      actual,
      count: total.count,
      target,
      forecast: projected > 0 ? round2(projected) : null,
      requiredPace: round2(Math.max(0, (goal - (actual ?? projected)) / (steps.length - index))),
      gap: round2(total.value - goal),
    };
  });
};
