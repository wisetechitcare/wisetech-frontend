import { Slider } from '@/ds/ui/slider';
import { Tooltip } from '@/ds/ui/tooltip';
import { rebalance, toPercentages, type WeightMap } from '@utils/weightBalancer';

export interface WeightSliderField {
  key: string;
  label: string;
  hint?: string;
}

export interface WeightSliderListProps {
  fields: ReadonlyArray<WeightSliderField>;
  /** Current weights (any non-negative units). Displayed and edited as percentages summing to 100. */
  weights: WeightMap;
  onChange: (next: WeightMap) => void;
  disabled?: boolean;
  /** Intro line above the sliders. */
  hint?: string;
}

/**
 * Percentages that always total 100 — shared by recruitment rule-score settings and
 * scorecard criteria (weightBalancer SSOT).
 */
export function WeightSliderList({
  fields,
  weights,
  onChange,
  disabled = false,
  hint = 'Percentages that total 100. Drag a slider — the others rebalance.',
}: WeightSliderListProps) {
  const percents = toPercentages(
    Object.fromEntries(fields.map((f) => [f.key, Number(weights[f.key]) || 0])),
  );

  return (
    <div className="flex flex-col gap-3">
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {fields.map(({ key, label, hint: fieldHint }) => (
        <div key={key} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            {fieldHint ? (
              <Tooltip content={fieldHint}>
                <span className="font-medium">{label}</span>
              </Tooltip>
            ) : (
              <span className="font-medium">{label}</span>
            )}
            <span className="font-bold tabular-nums">{percents[key] ?? 0}%</span>
          </div>
          <Slider
            aria-label={label}
            value={[percents[key] ?? 0]}
            onValueChange={(value) => onChange(rebalance(percents, key, Array.isArray(value) ? value[0] : value))}
            min={0}
            max={100}
            step={1}
            disabled={disabled || fields.length < 2}
          />
        </div>
      ))}
    </div>
  );
}
