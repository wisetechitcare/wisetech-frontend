import type { CSSProperties } from "react";

import { Badge } from "@/ds/ui/badge";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";

import { cn } from "@/lib/utils";

interface AppearanceBadgeProps {
  color?: string;
  /** A saved icon; without one the Badge starts with a dot. */
  icon?: string;
  label: string;
  isStruck?: boolean;
}

/** A configured look as a calendar's legend and its Configure preview show it. */
export function AppearanceBadge({ color, icon, label, isStruck = false }: AppearanceBadgeProps) {
  return (
    <Badge variant="custom" dot={!icon} style={{ "--tone": color } as CSSProperties} className="max-w-full">
      {icon && <DynamicIcon name={icon} aria-hidden />}
      <span className={cn("truncate", isStruck && "line-through")}>{label}</span>
    </Badge>
  );
}
