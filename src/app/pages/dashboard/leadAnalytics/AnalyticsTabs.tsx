import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useMediaQuery, useTheme } from "@mui/material";
import { AppIcon } from '@app/modules/common/components/ui/AppIcon';
import { Tooltip } from "@/ds/ui/tooltip";

export interface AnalyticsTab {
  id: string;
  label: string;
  /** Bootstrap-icon class, e.g. "bi-speedometer2". */
  icon?: string;
  /** Accent colour for the active pill + underline. */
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
    <div
      role="tablist"
      style={{
        display: "flex",
        gap: 4,
        overflowX: "auto",
        // The overflow is a last resort, never a visible scrollbar: on phones the old thumb drew
        // a thick blue bar under the tabs that read as a broken underline.
        scrollbarWidth: "none",
        padding: 4,
        background: "#EEF2F7",
        borderRadius: 12,
        width: isMobile ? "100%" : undefined,
        maxWidth: "100%",
        boxSizing: "border-box",
      }}
    >
      {visibleTabs.map((t) => {
        const isActive = t.id === active?.id;
        const accent = t.accent || "#1E3A8A";
        // Phones: the same grammar as the module tab bar — every tab an icon, the selected one
        // also named. Four labelled tabs ("Services & Insights") cannot share ~300px.
        const iconOnly = isMobile && !isActive && !!t.icon;
        return (
          <Tooltip key={t.id} content={iconOnly && t.label}>
            <button
              role="tab"
              aria-selected={isActive}
              aria-label={t.label}
              onClick={() => select(t.id)}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 7,
                flex: isMobile ? (iconOnly ? "0 0 40px" : "1 1 auto") : "0 0 auto",
                minWidth: 0,
                height: 34,
                whiteSpace: "nowrap",
                border: "none",
                cursor: "pointer",
                padding: iconOnly ? 0 : "0 14px",
                borderRadius: 9,
                fontFamily: "Inter, sans-serif",
                fontWeight: 600,
                fontSize: 13,
                color: isActive ? accent : "#64748B",
                background: isActive ? "#FFFFFF" : "transparent",
                boxShadow: isActive ? "0 1px 3px rgba(15,23,42,0.10)" : "none",
                transition: "all 0.18s ease",
              }}
            >
              {t.icon && (
                <AppIcon name={t.icon} className="fs-6" color={isActive ? accent : "#94A3B8"} />
              )}
              {!iconOnly && (
                <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{t.label}</span>
              )}
            </button>
          </Tooltip>
        );
      })}
    </div>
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
