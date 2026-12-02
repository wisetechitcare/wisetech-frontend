import React from "react";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";
import { StatCard } from "@/ds/patterns/stat-card";
import type { Tone } from "@/ds/lib/tone";
import { cn } from "@/ds/lib/utils";
import { Skeleton } from "@/ds/ui/skeleton";
import { Spinner } from "@/ds/ui/spinner";

export interface BillingStatsCardProps {
  label: string;
  value: React.ReactNode;
  /** A keenicon / registry name, or a node — pass `<CurrencySymbol />` for a money tile. */
  icon: React.ReactNode;
  tone?: Tone;
  /** Small muted line under the value — a period, a comparison, a hint. */
  hint?: string;
  loading?: boolean;
  onClick?: () => void;
  /** The tile is the filter currently applied: outlined in its own colour. */
  active?: boolean;
}

const resolveIcon = (icon: React.ReactNode) =>
  typeof icon === "string" ? <DynamicIcon name={icon} className="size-5" /> : icon;

export const BillingStatsCard: React.FC<BillingStatsCardProps> = ({
  label, value, icon, tone = "blue", hint, loading, onClick, active,
}) => (
  <StatCard
    label={label}
    value={loading ? <Skeleton className="inline-block h-7 w-[90px]" /> : value}
    icon={resolveIcon(icon)}
    tone={tone}
    size="sm"
    hint={hint}
    interactive={!!onClick}
    role={onClick ? "button" : undefined}
    tabIndex={onClick ? 0 : undefined}
    aria-pressed={onClick ? !!active : undefined}
    data-checked={active || undefined}
    onClick={onClick}
    onKeyDown={onClick ? (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onClick();
      }
    } : undefined}
    className={cn("h-full", onClick && "cursor-pointer")}
  />
);

/** Row skeletons keep the page's shape while loading, so content does not jump when it arrives. */
export const BillingLoadingState: React.FC<{ rows?: number; variant?: "spinner" | "rows" }> = ({
  rows = 4, variant = "rows",
}) => {
  if (variant === "spinner") {
    // Spinner is sized by `size-*` and takes the text colour; size-7 is the old CircularProgress 28px.
    return <div className="flex flex-col items-center py-12"><Spinner className="size-7" /></div>;
  }
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-[62px] rounded-xl" />
      ))}
    </div>
  );
};
