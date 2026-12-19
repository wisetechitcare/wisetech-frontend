/**
 * The board's bottom bar — a floating pill of PANELS, Trello-style.
 *
 * Each item toggles a pane of the workspace on or off, and they compose: Projects alone, the Task
 * Board alone (the default), or both side by side. That is the difference between this and a nav —
 * nothing here navigates, and nothing here opens a modal. A modal would be the wrong shape for the
 * project list: you would lose sight of the board you are switching away from, and switching twice
 * would mean opening it twice. A pane slides in beside the board and stays as long as it is useful.
 *
 *     ╭──────────────────────────────╮
 *     │  ▣ Projects  │  ▤ Task Board │
 *     ╰──────────────────────────────╯
 *
 * The last active panel cannot be switched off — a workspace showing nothing is not a state anyone
 * asked for, so the control simply holds.
 *
 * It must not scroll away with the board, so it is never in flow. WHERE it pins depends on the
 * layout: from `lg` up the workspace is exactly one screenful, so the pill is absolute INSIDE it
 * and sits on the board it belongs to — fixed to the viewport, it floated below the workspace and
 * landed on the page footer. Below `lg` the panes stack and the page scrolls normally, so there is
 * no one screenful to pin inside and it stays fixed, clearing the app's mobile bottom nav.
 *
 * The workspace reserves the band it occupies (its `pb` at lg), so it never covers a card.
 */
import { Box, Stack, alpha, useTheme } from "@mui/material";
import { Briefcase, LayoutGrid, type LucideIcon } from "lucide-react";
import Button from "@/components/common/button/Button";
import { Tooltip } from "@/ds/ui/tooltip";
import {
  ButtonSize,
  ButtonVariant,
} from "@/components/common/button/button-variants";
import { cn } from "@/lib/utils";

export type WorkspacePanel = "projects" | "board";

export interface BoardBottomNavProps {
  /** Which panes are currently shown. At least one is always true. */
  active: Record<WorkspacePanel, boolean>;
  onToggle: (panel: WorkspacePanel) => void;
}

const PANELS: Array<{
  key: WorkspacePanel;
  icon: LucideIcon;
  label: string;
  hint: string;
}> = [
  {
    key: "projects",
    icon: Briefcase,
    label: "Projects",
    hint: "Show the project list beside the board",
  },
  {
    key: "board",
    icon: LayoutGrid,
    label: "Task Board",
    hint: "Show the task board",
  },
];

export const BoardBottomNav = ({ active, onToggle }: BoardBottomNavProps) => {
  const theme = useTheme();
  const dark = theme.palette.mode === "dark";
  const openCount = PANELS.filter((p) => active[p.key]).length;

  return (
    // Phones/tablets: above the app bottom bar via the layout contract (bottom-app-sticky, ds/styles/tokens.css); on desktop that
    // nav renders nothing, so the pill sits close to the board's own bottom edge.
    <Box className="pointer-events-none fixed inset-x-0 bottom-app-sticky z-1200 flex justify-center px-3 lg:absolute lg:bottom-4">
      <Stack
        direction="row"
        alignItems="center"
        spacing={0.5}
        role="group"
        aria-label="Workspace panels"
        className="pointer-events-auto max-w-full overflow-x-auto"
        sx={{
          p: 0.6,
          borderRadius: 999,
          border: "1px solid",
          borderColor: "divider",
          bgcolor: alpha(theme.palette.background.paper, dark ? 0.92 : 0.96),
          // eslint-disable-next-line no-restricted-syntax -- legacy raw blur, migrate to glassSx
          backdropFilter: "blur(12px)",
          boxShadow: `0 10px 30px ${alpha(theme.palette.common.black, dark ? 0.55 : 0.18)}`,
          scrollbarWidth: "none",
          "&::-webkit-scrollbar": { display: "none" },
        }}
      >
        {PANELS.map((panel) => {
          const on = active[panel.key];
          // The one remaining panel holds rather than turning off.
          const locked = on && openCount === 1;
          return (
            <Tooltip
              key={panel.key}
              content={locked ? "At least one panel stays open" : panel.hint}
            >
              <Button
                variant={on ? ButtonVariant.TINTED : ButtonVariant.GHOST}
                size={ButtonSize.SM}
                aria-pressed={on}
                onClick={() => {
                  if (!locked) onToggle(panel.key);
                }}
                startIcon={<panel.icon />}
                className={cn(locked && "cursor-default")}
              >
                {panel.label}
              </Button>
            </Tooltip>
          );
        })}
      </Stack>
    </Box>
  );
};

export default BoardBottomNav;
