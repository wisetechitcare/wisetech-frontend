import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useMediaQuery, useTheme } from "@mui/material";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";
import { Tabs, TabsList, TabsTrigger } from "@/ds/ui/tabs";
import { Tooltip } from "@/ds/ui/tooltip";

import { cn } from "@/lib/utils";

export interface AnalyticsTab {
  id: string;
  label: string;
  /** Bootstrap-icon class, e.g. "bi-speedometer2". */
  icon?: string;
  /** Text and icon colour while the tab is active. */
  accent?: string;
  /** Rendered only when the tab is active. */
  content: React.ReactNode;
}

interface Props {
  tabs: AnalyticsTab[];
  /** Persist the active tab across remounts (per period view). */
  storageKey?: string;
  /** DOM id to portal the tab bar into (e.g. the period-filter row). Falls back
   *  to rendering the bar inline if the element isn't found. */
  portalTargetId?: string;
}

const selectedColors = (accent: string) =>
  ({ "--primary": "var(--card)", "--primary-foreground": accent }) as React.CSSProperties;

/**
 * Polished segmented tab shell for the Lead Overview. Groups the many analytics
 * sections into a handful of focused tabs so only one group renders at a time —
 * far less scroll, same charts. Sticky bar keeps the tabs reachable while the
 * active panel scrolls.
 */
const AnalyticsTabs: React.FC<Props> = ({
  tabs,
  storageKey,
  portalTargetId = "leadOverviewTabSlot",
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const visibleTabs = useMemo(() => tabs.filter((t) => !!t.content), [tabs]);

  const initial = (() => {
    if (storageKey) {
      const saved = typeof window !== "undefined" ? window.localStorage.getItem(storageKey) : null;
      if (saved && visibleTabs.some((t) => t.id === saved)) return saved;
    }
    return visibleTabs[0]?.id;
  })();

  const [activeId, setActiveId] = useState<string | undefined>(initial);

  // Resolve the portal slot in the period-filter row (falls back to inline).
  const [slotEl, setSlotEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setSlotEl(document.getElementById(portalTargetId));
  }, [portalTargetId]);

  // Guard: if the active tab vanished (settings toggled it off), fall back.
  const active = visibleTabs.find((t) => t.id === activeId) || visibleTabs[0];

  if (visibleTabs.length === 0) return null;

  const select = (id: string) => {
    setActiveId(id);
    if (storageKey) {
      try {
        window.localStorage.setItem(storageKey, id);
      } catch {
        /* ignore quota / privacy-mode errors */
      }
    }
  };

  const tabBar = (
    <Tabs value={active?.id} onValueChange={select} className="min-w-0 max-sm:w-full">
      <TabsList aria-label="Overview sections" className="max-sm:w-full">
        {visibleTabs.map((t) => {
          const isActive = t.id === active?.id;
          // Phones: the same grammar as the module tab bar — every tab an icon, the selected one
          // also named. Four labelled tabs ("Services & Insights") cannot share ~300px.
          const iconOnly = isMobile && !isActive && !!t.icon;
          return (
            <Tooltip key={t.id} content={iconOnly && t.label}>
              <TabsTrigger
                value={t.id}
                aria-label={t.label}
                className={cn(isMobile && (iconOnly ? "flex-none px-3" : "min-w-0"))}
                style={isActive && t.accent ? selectedColors(t.accent) : undefined}
              >
                {t.icon && <DynamicIcon name={t.icon} className="size-4" aria-hidden />}
                {!iconOnly && <span className="truncate">{t.label}</span>}
              </TabsTrigger>
            </Tooltip>
          );
        })}
      </TabsList>
    </Tabs>
  );

  return (
    <div>
      {/* Tab bar lives in the period-filter row (portal); inline fallback otherwise. */}
      {slotEl ? createPortal(tabBar, slotEl) : <div style={{ marginBottom: 20 }}>{tabBar}</div>}

      {/* ── Active panel ───────────────────────────────────────────────── */}
      <div role="tabpanel" style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        {active?.content}
      </div>
    </div>
  );
};

export default AnalyticsTabs;
