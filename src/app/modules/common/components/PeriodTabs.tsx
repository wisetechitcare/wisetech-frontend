import { Tabs, TabsList, TabsTrigger } from "@/ds/ui/tabs";

import { PERIOD_LABELS, PeriodMode } from "@/constants/common";
import { cn } from "@/ds/lib/utils";

export interface PeriodTabOption {
  label: string;
  value: string;
}

interface PeriodTabsProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options?: readonly (PeriodMode | PeriodTabOption)[];
  showCustom?: boolean;
  ariaLabel?: string;
  className?: string;
}

const STANDARD_PERIODS = [
  PeriodMode.DAILY,
  PeriodMode.WEEKLY,
  PeriodMode.MONTHLY,
  PeriodMode.YEARLY,
];

const PeriodTabs = <T extends string>({
  value,
  onChange,
  options = STANDARD_PERIODS,
  showCustom = false,
  ariaLabel = "Period selection",
  className,
}: PeriodTabsProps<T>) => {
  const tabs = (showCustom ? [...options, PeriodMode.CUSTOM] : options).map(
    (option) =>
      typeof option === "string"
        ? { label: PERIOD_LABELS[option], value: option }
        : option,
  );

  return (
    <Tabs
      value={value}
      onValueChange={(next) => {
        if (next !== null && next !== undefined) onChange(next as T);
      }}
      className={cn("max-w-full", className)}
    >
      <TabsList aria-label={ariaLabel}>
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab.value}
            value={tab.value}
            className="flex-none px-3"
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
};

export default PeriodTabs;
