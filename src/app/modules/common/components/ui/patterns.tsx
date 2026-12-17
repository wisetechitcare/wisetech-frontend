import { IconSlot, type IconComponent } from "@/ds/ui/dynamic-icon";
import { Tooltip } from "@/ds/ui/tooltip";
/**
 * Shared UI pattern atoms — **app-wide** primitives for the glassmorphism design system.
 *
 * Single source of truth for the small building blocks that were being copy-pasted across modals
 * (settings, leave, approvals, admin, …). Import from the kit barrel anywhere in the app:
 *
 *   import { IconBox, StatusBadge, StatTile, Eyebrow, SectionHead, TRIO } from '@app/modules/common/components/ui';
 *
 * All are presentation-only, framework-consistent (MUI `sx` + the glass kit), and mobile-aware.
 * Reuse these instead of re-declaring them in any feature.
 */
import React from "react";
import { Box, Typography, useTheme } from "@mui/material";
import { alpha, type SxProps, type Theme } from "@mui/material/styles";
import { KTIcon } from "@metronic/helpers";
import { GlassSurface } from "./glass";
import { toTitleCase, titleCaseNode, HEADING_CASE_SX } from "./text";
import { ICON_BOX_CLASS, TILE_LABEL_CLASS } from "./classNames";

/** Accent tone: foreground / fill / border — drives IconBox, StatusBadge, StatTile, and keylines. */
export type Trio = { c: string; bg: string; bd: string };

/** Resolve a tone's fill/border for the active mode. Light uses the designed pastels; dark derives
 * translucent tints from the tone color so tiles/pills read correctly on a dark surface instead of
 * appearing as near-white blocks. The foreground (icon/text) keeps the vivid tone color in both. */
export function toneSurface(trio: Trio, dark: boolean) {
  return dark
    ? { bg: alpha(trio.c, 0.22), bd: alpha(trio.c, 0.44), fg: trio.c }
    : { bg: trio.bg, bd: trio.bd, fg: trio.c };
}

/** The shared accent palette (mirrors the Sandwich Leave benchmark). Semantics: green=success/active,
 * rose=danger/derived, amber=warning, blue=info, slate=neutral/inactive, purple=category. */
export const TRIO: Record<
  "blue" | "green" | "purple" | "amber" | "rose" | "cyan" | "slate",
  Trio
> = {
  blue: { c: "#2563eb", bg: "#eff6ff", bd: "#dbeafe" },
  green: { c: "#16a34a", bg: "#f0fdf4", bd: "#dcfce7" },
  purple: { c: "#7c3aed", bg: "#f5f3ff", bd: "#ede9fe" },
  amber: { c: "#d97706", bg: "#fffbeb", bd: "#fde68a" },
  rose: { c: "#e11d48", bg: "#fff1f2", bd: "#fecdd3" },
  cyan: { c: "#0891b2", bg: "#ecfeff", bd: "#cffafe" },
  slate: { c: "#64748b", bg: "#f8fafc", bd: "#e2e8f0" },
};

/**
 * Dropdown option colours, for a menu Paper or an Autocomplete listbox.
 *
 * MUI's default selected state is `action.selected` — an ~8% neutral wash that, behind
 * unchanged body text, is nearly invisible on a white menu. The chosen row here states itself
 * in the accent both behind AND in the ink, and hover reads as a rounded pill rather than a
 * full-bleed band, which is what every other surface in this app does.
 *
 *   <TextField select SelectProps={{ MenuProps: { PaperProps: { sx: menuOptionSx } } }} />
 *   <Autocomplete slotProps={{ listbox: { sx: menuOptionSx } }} />
 */
export const menuOptionSx = (theme: Theme) => {
  const dark = theme.palette.mode === "dark";
  const c = theme.palette.primary.main;
  return {
    "& .MuiMenuItem-root, & .MuiAutocomplete-option": {
      borderRadius: "8px",
      marginLeft: "4px",
      marginRight: "4px",
      marginTop: "2px",
      marginBottom: "2px",
      "&:hover, &.Mui-focused, &.Mui-focusVisible": {
        backgroundColor: alpha(c, dark ? 0.2 : 0.08),
      },
      '&.Mui-selected, &[aria-selected="true"]': {
        backgroundColor: alpha(c, dark ? 0.34 : 0.13),
        color: dark ? theme.palette.primary.light : theme.palette.primary.dark,
        fontWeight: 600,
        "&:hover, &.Mui-focused": {
          backgroundColor: alpha(c, dark ? 0.42 : 0.18),
        },
      },
    },
  };
};

/** Card hover physics (shared) — matches the aside menu's `.menu-link` transition exactly. */
export const EASE_200 = "all 200ms cubic-bezier(0.4, 0, 0.2, 1)";

/**
 * Re-exported, not declared here. The Tailwind twin stamps the same classes and imports no
 * MUI, so the strings live in a dependency-free module both kits can reach — see
 * `./classNames`. Two declarations would drift and the hover selector would silently stop
 * matching in one kit.
 */
export { ICON_BOX_CLASS, TILE_LABEL_CLASS };

/**
 * The app's hover language for a tinted tile, in one place.
 *
 * Taken from the aside menu, which is the surface everyone sees most and therefore the one
 * that sets the expectation: on hover the SURFACE warms toward the accent, the border picks
 * up the tone, the GLYPH lifts a pixel and its tint deepens, and the quiet caption sharpens.
 * The card itself does not move — `.menu-link:hover` lifts its icon, not its chip, and two
 * different lift behaviours on one screen read as a bug rather than a style.
 *
 * There was already a second version of this in `ConfigSettingsRow` (left accent rail, icon
 * `scale(1.06)`, hand-held `useState` hover). That one predates the MUI standard, paints
 * `#fff` directly and so is wrong in dark mode; it is left alone here rather than rewritten,
 * but nothing new should copy it. This is the one to reach for.
 *
 * The wash is a `backgroundImage` gradient rather than a `backgroundColor`, because that is
 * how `glassSx` applies its own tone wash: it layers over the surface's tint instead of
 * replacing it, so it still reads correctly when the app is switched to the opaque Material
 * appearance.
 */
export function hoverTileSx(trio: Trio, dark: boolean): SxProps<Theme> {
  const t = toneSurface(trio, dark);
  const wash = alpha(trio.c, dark ? 0.14 : 0.05);
  return {
    transition: EASE_200,
    boxShadow: SHADOW_REST,
    "&:hover": {
      borderColor: t.bd,
      boxShadow: SHADOW_HOVER,
      backgroundImage: `linear-gradient(0deg, ${wash}, ${wash})`,
      [`& .${ICON_BOX_CLASS}`]: {
        transform: "translateY(-1px)",
        backgroundColor: alpha(trio.c, dark ? 0.34 : 0.16),
        borderColor: alpha(trio.c, dark ? 0.6 : 0.32),
      },
      [`& .${TILE_LABEL_CLASS}`]: { color: "text.primary" },
    },
  };
}
export const SHADOW_REST =
  "0 1px 2px rgba(15,23,42,0.04), 0 8px 16px rgba(15,23,42,0.035)";
export const SHADOW_HOVER =
  "0 2px 4px rgba(15,23,42,0.04), 0 14px 22px rgba(15,23,42,0.055)";

/**
 * Tinted leading glyph tile. `fs` is a Metronic icon-font size class (fs-1..fs-5).
 *
 * A string `icon` is a KTIcon name, which is the usual case. Anything else is rendered as
 * given — for the glyphs the icon font simply does not have. A currency symbol is the one
 * that forced this: the font ships a `dollar` icon and nothing else, so every money tile in
 * the app showed a `$` regardless of what the branch actually bills in. Pass
 * `<CurrencySymbol />` (see `hooks/useCurrency`) and the tile states the real currency.
 */
export function IconBox({
  icon,
  trio,
  size = 40,
  fs = "fs-2",
  className,
}: {
  icon: React.ReactNode;
  trio: Trio;
  size?: number;
  fs?: string;
  className?: string;
}) {
  const t = toneSurface(trio, useTheme().palette.mode === "dark");
  return (
    <Box
      // The class is what lets a hovering parent animate this glyph — see `hoverTileSx`.
      className={className ? `${ICON_BOX_CLASS} ${className}` : ICON_BOX_CLASS}
      sx={{
        width: size,
        height: size,
        borderRadius: "11px",
        display: "grid",
        placeItems: "center",
        bgcolor: t.bg,
        color: t.fg,
        border: `1px solid ${t.bd}`,
        flexShrink: 0,
        transition: EASE_200,
        // Sized for a text glyph; a KTIcon carries its own `fs-*` class and ignores this.
        fontSize: Math.round(size * 0.45),
        fontWeight: 700,
        lineHeight: 1,
      }}
    >
      {typeof icon === "string" ? (
        <KTIcon iconName={icon} className={fs} />
      ) : (
        icon
      )}
    </Box>
  );
}

/**
 * Pill status chip — a dot + label, optionally a live pulse (`.sw-dot-pulse` keyframe) and a
 * tooltip.
 *
 * Supplying `onClick` turns it into a real toggle: keyboard-operable (Enter/Space), announced
 * via `aria-pressed`, and it stops `pointerdown` so clicking it inside a draggable row never
 * starts a drag. Promoted from a local copy in SandwhichLeave rather than left there — that
 * copy hardcoded the trio's light-mode hex and so went invisible in dark mode, which is
 * exactly what `toneSurface` exists to prevent.
 */
export function StatusBadge({
  trio,
  label,
  pulse,
  title,
  onClick,
  disabled,
}: {
  trio: Trio;
  label: string;
  pulse?: boolean;
  title?: string;
  /** Present = interactive toggle. Absent = static chip, unchanged. */
  onClick?: () => void;
  disabled?: boolean;
}) {
  const t = toneSurface(trio, useTheme().palette.mode === "dark");
  const interactive = !!onClick;
  const badge = (
    <Box
      role={interactive ? "button" : undefined}
      tabIndex={interactive && !disabled ? 0 : undefined}
      aria-pressed={interactive ? pulse : undefined}
      aria-disabled={interactive ? disabled : undefined}
      onClick={interactive && !disabled ? onClick : undefined}
      onKeyDown={
        interactive && !disabled
          ? (e: React.KeyboardEvent) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick!();
              }
            }
          : undefined
      }
      onPointerDown={
        interactive ? (e: React.PointerEvent) => e.stopPropagation() : undefined
      }
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        px: "10px",
        py: "3px",
        borderRadius: 999,
        bgcolor: t.bg,
        border: `1px solid ${t.bd}`,
        flexShrink: 0,
        userSelect: "none",
        ...(interactive && {
          cursor: disabled ? "wait" : "pointer",
          opacity: disabled ? 0.6 : 1,
          transition: EASE_200,
          "&:hover": disabled
            ? {}
            : { filter: "brightness(0.96)", boxShadow: SHADOW_REST },
          "&:active": disabled ? {} : { transform: "scale(0.95)" },
          "&:focus-visible": { outline: `2px solid ${t.fg}`, outlineOffset: 2 },
        }),
      }}
    >
      <Box
        className={pulse ? "sw-dot-pulse" : undefined}
        sx={{ width: 7, height: 7, borderRadius: 999, bgcolor: t.fg }}
      />
      <Typography
        sx={{
          fontSize: 11.5,
          fontWeight: 700,
          color: t.fg,
          lineHeight: 1,
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </Typography>
    </Box>
  );
  return title ? <Tooltip content={title}>{badge}</Tooltip> : badge;
}

/** KPI stat tile (icon + uppercase eyebrow + big value) on a thin glass surface.
 * Value font is responsive ({xs:16, sm:19}) so it doesn't truncate in 2-up mobile grids.
 * `valueClassName` is for the salary eye (`sensitive-data-*`): put the class on this
 * Typography — not a nested span — and keep overflow visible so blur(5px) isn't clipped. */
export function StatTile({
  label,
  value,
  trio,
  icon,
  valueClassName,
}: {
  label: string;
  value: React.ReactNode;
  trio: Trio;
  icon: React.ReactNode;
  valueClassName?: string;
}) {
  const dark = useTheme().palette.mode === "dark";
  return (
    <GlassSurface
      variant="thin"
      sx={{
        minWidth: 0,
        p: 1.5,
        borderRadius: "14px",
        display: "flex",
        alignItems: "center",
        gap: 1.25,
        borderColor: "divider",
        // The aside menu's hover, shared — surface warms, glyph lifts, caption sharpens.
        ...(hoverTileSx(trio, dark) as object),
      }}
    >
      <IconBox icon={icon} trio={trio} size={40} fs="fs-2" />
      <Box sx={{ minWidth: 0 }}>
        <Typography
          noWrap
          className={TILE_LABEL_CLASS}
          sx={{
            fontSize: 10.5,
            color: "text.secondary",
            textTransform: "uppercase",
            letterSpacing: "0.04em",
            fontWeight: 700,
            transition: EASE_200,
          }}
        >
          {label}
        </Typography>
        <Typography
          className={valueClassName}
          sx={{
            fontSize: { xs: 16, sm: 19 },
            fontWeight: 800,
            lineHeight: 1.2,
            color: "text.primary",
            whiteSpace: "nowrap",
            // Visible so `sensitive-data-hidden` blur isn't cut off (MUI `noWrap` clips it).
            overflow: "visible",
          }}
        >
          {value}
        </Typography>
      </Box>
    </GlassSurface>
  );
}

/** Small uppercase eyebrow label (stat/section/tile headers). */
export function Eyebrow({
  children,
  sx,
}: {
  children: React.ReactNode;
  sx?: SxProps<Theme>;
}) {
  return (
    <Typography
      sx={
        [
          {
            fontSize: 11.5,
            fontWeight: 700,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: "text.secondary",
          },
          ...(Array.isArray(sx) ? sx : [sx]),
        ] as SxProps<Theme>
      }
    >
      {children}
    </Typography>
  );
}

/** Section header: tinted IconBox + title + optional description — the standard card/section lead-in. */
export function SectionHead({
  tone,
  icon,
  title,
  desc,
}: {
  tone: Trio;
  icon: React.ReactNode;
  title: string;
  desc?: string;
}) {
  return (
    // `center` keeps a single-line title optically mid-aligned with the IconBox.
    // With a desc, the whole text block centers on the glyph (not top-stuck to it).
    <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
      <IconBox icon={icon} trio={tone} size={36} fs="fs-3" />
      <Box
        sx={{
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        {/* Mid-scale title (15) over quieter desc (13) — readable, not shouty. */}
        <Typography
          sx={{
            fontSize: 15,
            fontWeight: 700,
            color: "text.primary",
            lineHeight: 1.25,
            letterSpacing: "-0.01em",
          }}
        >
          {toTitleCase(title)}
        </Typography>
        {desc && (
          <Typography
            sx={{
              fontSize: 13,
              color: "text.secondary",
              lineHeight: 1.4,
              mt: 0.15,
            }}
          >
            {desc}
          </Typography>
        )}
      </Box>
    </Box>
  );
}

export interface StatusCycleOption<T extends string> {
  value: T;
  label: string;
  /** Text/dot colour. Fill and border are derived from it. */
  color: string;
  /** Optional tally, rendered dimmer after the label, e.g. `Active (37)`. */
  count?: number;
}

/**
 * One button, N states: it names the view that is CURRENTLY on screen and cycles
 * to the next on click.
 *
 * The **standard status filter** for a list toolbar (documents directory, employee
 * roster). Prefer it over a segmented control or a select whenever the options are
 * a short rotation and only one matters at a time — it costs one control's width
 * instead of three, which is what makes a phone toolbar fit, and the colour states
 * what you are looking at without reading it.
 *
 * Tint is derived from one `color` per option (10% fill, 35% border) so a caller
 * picks a hue rather than three matching values.
 */
export function StatusCyclePill<T extends string>({
  options,
  value,
  onChange,
  sx,
}: {
  options: ReadonlyArray<StatusCycleOption<T>>;
  value: T;
  onChange: (value: T) => void;
  sx?: SxProps<Theme>;
}) {
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const current = options[index];
  const next = options[(index + 1) % options.length];
  if (!current) return null;

  return (
    <Box
      component="button"
      type="button"
      onClick={() => onChange(next.value)}
      title={`Showing ${current.label.toLowerCase()} — click to show ${next.label.toLowerCase()}`}
      sx={
        [
          {
            display: "inline-flex",
            alignItems: "center",
            gap: 0.875,
            px: 1.5,
            height: 38,
            flexShrink: 0,
            border: "1px solid",
            // Metronic's unlayered Bootstrap button rules outrank a utility class.
            borderRadius: "10px",
            cursor: "pointer",
            font: "inherit",
            fontSize: 12.5,
            fontWeight: 600,
            whiteSpace: "nowrap",
            transition: "background-color .15s, color .15s, border-color .15s",
            borderColor: alpha(current.color, 0.35),
            bgcolor: alpha(current.color, 0.1),
            color: current.color,
            "&:hover": { bgcolor: alpha(current.color, 0.18) },
          },
          ...(Array.isArray(sx) ? sx : [sx]),
        ] as SxProps<Theme>
      }
    >
      <Box
        component="span"
        aria-hidden
        sx={{
          width: 8,
          height: 8,
          borderRadius: "50%",
          bgcolor: "currentColor",
          flexShrink: 0,
        }}
      />
      {current.label}
      {typeof current.count === "number" && (
        // Hidden on a phone, in CSS rather than by not passing it: the tally is the
        // widest part of this pill and the toolbar row it shares needs those ~34px
        // for the search and New buttons. The count is still one breakpoint away.
        <Box
          component="span"
          sx={{
            display: { xs: "none", sm: "inline" },
            opacity: 0.7,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          ({current.count})
        </Box>
      )}
    </Box>
  );
}

// ViewModeSwitch + layout presets live in ./ViewModeSwitch — re-exported here so
// older `from './patterns'` imports keep working. Prefer the kit barrel.
export {
  ViewModeSwitch,
  CardsListViewSwitch,
  GridListViewSwitch,
  BoardListViewSwitch,
  CardsTableViewSwitch,
  KanbanTableViewSwitch,
  DmsViewSwitch,
  VIEW_MODE_ICONS,
  CARDS_LIST_VIEW_OPTIONS,
  GRID_LIST_VIEW_OPTIONS,
  BOARD_LIST_VIEW_OPTIONS,
  CARDS_TABLE_VIEW_OPTIONS,
  KANBAN_TABLE_VIEW_OPTIONS,
  DMS_VIEW_OPTIONS,
  viewModeSwitchTrackSx,
  viewModeSwitchButtonSx,
} from './ViewModeSwitch';
export type {
  ViewModeOption,
  ViewModeSwitchProps,
  CardsListView,
  GridListView,
  BoardListView,
  CardsTableView,
  KanbanTableView,
  DmsViewMode,
} from './ViewModeSwitch';

export { AutoGrid } from './AutoGrid';

/**
 * Standard list/page header: title (+ optional subtitle) on the left, actions on the right. Wraps
 * to a stacked layout on mobile so the action buttons never overflow or clip. Use at the top of
 * every list view for a consistent, readable, responsive toolbar (replaces the copy-pasted
 * `<Stack direction="row" justifyContent="space-between" flexWrap>` header). */
export function ListHeader({
  title,
  subtitle,
  actions,
  sx,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  sx?: SxProps<Theme>;
}) {
  return (
    <Box
      sx={
        [
          {
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1,
            mb: 2,
          },
          ...(Array.isArray(sx) ? sx : [sx]),
        ] as SxProps<Theme>
      }
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography
          sx={{
            fontWeight: 700,
            fontSize: { xs: 16, sm: 18 },
            lineHeight: 1.25,
            ...HEADING_CASE_SX,
          }}
        >
          {titleCaseNode(title)}
        </Typography>
        {subtitle && (
          <Typography
            sx={{
              fontSize: 12.5,
              color: "text.secondary",
              lineHeight: 1.45,
              mt: 0.25,
            }}
          >
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions && (
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            gap: 1,
            alignItems: "center",
            flexShrink: 0,
          }}
        >
          {actions}
        </Box>
      )}
    </Box>
  );
}

/** One tab in an `UnderlineTabs` bar. */
export interface UnderlineTabItem<K extends string = string> {
  key: K;
  label: string;
  /** Bootstrap-icon name (`bi bi-people` / `bi-people`), or a lucide icon component. */
  icon?: string | IconComponent;
  /** Rendered as a pill after the label when greater than zero. */
  count?: number;
}

/**
 * The app's primary detail-page tab bar: the active tab is a filled brand pill.
 * (Named for its original underline look; kept so the six call sites didn't churn.)
 *
 * This is the *primary* level of navigation. Where a screen also needs a second
 * level inside a tab, that one is `SegmentedControl` — the two read as a
 * hierarchy precisely because they do not look alike, so don't swap them.
 *
 * Extracted from the lead/project detail page, which had it inline; the contact
 * detail page then wanted the same bar, and a second copy is how two tab bars
 * start drifting apart.
 */
export function UnderlineTabs<K extends string>({
  tabs,
  value,
  onChange,
  sticky = false,
  ariaLabel,
  sx,
  actions,
}: {
  tabs: ReadonlyArray<UnderlineTabItem<K>>;
  value: K;
  onChange: (key: K) => void;
  /** Pin to the top of the scroll container while the tab's content scrolls under it. */
  sticky?: boolean;
  ariaLabel?: string;
  sx?: SxProps<Theme>;
  /**
   * Controls pinned to the right-hand end of the tab row, on the same rule as the tabs —
   * for a switch that governs the tab's content and should stay reachable while it scrolls.
   * Outside the tablist, so it is not announced as a tab.
   */
  actions?: React.ReactNode;
}) {
  // A scrolling tab row can leave the active tab off-screen (a deep link to Billing on a
  // phone shows Leads / Projects / Commercial and nothing selected). Bring it into view by
  // moving the row only — scrollIntoView would also scroll the page.
  const listRef = React.useRef<HTMLDivElement>(null);
  const tabRefs = React.useRef(new Map<K, HTMLButtonElement>());
  React.useEffect(() => {
    const keepActiveTabVisible = () => {
      const list = listRef.current;
      const active = tabRefs.current.get(value);
      if (!list || !active) return;
      const listRect = list.getBoundingClientRect();
      const tabRect = active.getBoundingClientRect();
      if (tabRect.left < listRect.left) list.scrollLeft -= listRect.left - tabRect.left;
      else if (tabRect.right > listRect.right) list.scrollLeft += tabRect.right - listRect.right;
    };
    keepActiveTabVisible();
    window.addEventListener("resize", keepActiveTabVisible);
    return () => window.removeEventListener("resize", keepActiveTabVisible);
  }, [value]);

  // Which ends have more tabs hidden past them — those ends fade out, so a clipped tab
  // reads as "keep scrolling" and the last tab is only faded while something follows it.
  const [more, setMore] = React.useState({ start: false, end: false });
  React.useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const start = list.scrollLeft > 2;
      const end = list.scrollLeft + list.clientWidth < list.scrollWidth - 2;
      setMore((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
    };
    measure();
    list.addEventListener("scroll", measure, { passive: true });
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    observer?.observe(list);
    return () => { list.removeEventListener("scroll", measure); observer?.disconnect(); };
  }, [tabs.length]);
  const fade = `linear-gradient(to right, ${more.start ? "transparent, #000 28px" : "#000, #000"}, ${more.end ? "#000 calc(100% - 28px), transparent" : "#000, #000"})`;
  return (
    <Box
      sx={
        [
          sticky && {
            position: "sticky",
            top: 0,
            zIndex: 20,
            bgcolor: "background.default",
            backdropFilter: "blur(6px)",
            mx: -1,
            px: 1,
          },
          { mb: 2.25 },
          ...(Array.isArray(sx) ? sx : [sx]),
        ] as SxProps<Theme>
      }
    >
      {/* The tablist keeps the scrolling; the actions stay put at the end of the row rather
          than scrolling away with a long set of tabs. */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          py: 0.75,
        }}
      >
        {/* The track: a bordered capsule hugging the tabs. The fade mask sits on the inner
            list so the track's border stays crisp while the tabs scroll under it. */}
        <Box
          sx={{
            display: "flex",
            flex: "0 1 auto",
            minWidth: 0,
            p: 0.5,
            border: 1,
            borderColor: "divider",
            borderRadius: 999,
            bgcolor: "action.hover",
            boxShadow: "inset 0 1px 2px rgba(15, 23, 42, 0.06)",
          }}
        >
          <Box
            ref={listRef}
            role="tablist"
            aria-label={ariaLabel}
            sx={{
              display: "flex",
              flexWrap: "nowrap",
              gap: 0.5,
              flex: 1,
              minWidth: 0,
              // Room for the active pill's shadow and focus ring, which overflow would clip.
              p: 0.25,
              overflowX: "auto",
              // The scrollbar under a tab bar is chrome nobody needs; the row still scrolls.
              scrollbarWidth: "none",
              "&::-webkit-scrollbar": { display: "none" },
              ...((more.start || more.end) && { maskImage: fade, WebkitMaskImage: fade }),
            }}
          >
            {tabs.map((tab) => {
              const isActive = tab.key === value;
              const count = tab.count ?? 0;
              return (
                <Box
                  key={tab.key}
                  component="button"
                  ref={(node: HTMLButtonElement | null) => {
                    if (node) tabRefs.current.set(tab.key, node);
                    else tabRefs.current.delete(tab.key);
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onChange(tab.key)}
                  sx={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 1,
                    px: 1.75,
                    py: 0.875,
                    border: 0,
                    borderRadius: 999,
                    bgcolor: isActive ? "primary.main" : "transparent",
                    boxShadow: isActive ? 1 : "none",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                    fontSize: "13.5px",
                    fontWeight: isActive ? 700 : 500,
                    color: isActive ? "primary.contrastText" : "text.secondary",
                    // Only hover animates. Fading into the active state ran the hover's blue text into the
                    // pill's blue background, hiding the label for a moment on click.
                    transition: isActive ? "none" : "color .15s ease, background-color .15s ease",
                    "&:hover": isActive
                      ? {}
                      : {
                          color: "primary.main",
                          bgcolor: (t: Theme) => alpha(t.palette.primary.main, t.palette.mode === "dark" ? 0.2 : 0.1),
                        },
                    // Icons follow the tab's text colour (white on the active pill); !important beats
                    // global theme rules that colour <i> icons inside buttons.
                    "& i": { color: "inherit !important" },
                    "&:focus-visible": {
                      outline: "2px solid",
                      outlineColor: "primary.main",
                      outlineOffset: 1,
                    },
                  }}
                >
                  {typeof tab.icon === "string" ? (
                    <i className={tab.icon.startsWith("bi ") ? tab.icon : `bi ${tab.icon}`} />
                  ) : (
                    <IconSlot icon={tab.icon} className="size-4" />
                  )}
                  {tab.label}
                  {count > 0 && (
                    <Box
                      component="span"
                      sx={{
                        fontSize: "11px",
                        fontWeight: 700,
                        borderRadius: 999,
                        minWidth: 18,
                        height: 18,
                        px: 0.625,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: isActive
                          ? "primary.main"
                          : "text.secondary",
                        bgcolor: isActive ? "primary.contrastText" : "action.selected",
                      }}
                    >
                      {count}
                    </Box>
                  )}
                </Box>
              );
            })}
          </Box>
        </Box>
        {actions && (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.5,
              flexShrink: 0,
              ml: "auto",
              pb: 0.25,
            }}
          >
            {actions}
          </Box>
        )}
      </Box>
    </Box>
  );
}
