import type { CSSProperties } from "react";

import { toneStyle } from "@/ds/lib/tone";

export const DAY_OFF_TEXT = "text-tone-strong dark:text-(--tone-ink)";
export const DAY_OFF_CIRCLE = "border border-tone-strong/60 bg-tone-strong/10 dark:border-(--tone-ink)/50 dark:bg-tone-strong/40";

/** Sets the colours `DAY_OFF_TEXT` and `DAY_OFF_CIRCLE` use. `color` is any CSS colour. */
export const dayOffStyle = (color: string) =>
  ({ ...toneStyle(color), "--tone-ink": `oklch(from ${color} 0.8 0.11 h)` }) as CSSProperties;
