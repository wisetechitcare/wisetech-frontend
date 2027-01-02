export enum PeriodMode {
  DAILY = "daily",
  WEEKLY = "weekly",
  MONTHLY = "monthly",
  YEARLY = "yearly",
  ALL_YEAR = "allyear",
  CUSTOM = "custom",
}

export const PERIOD_LABELS: Record<PeriodMode, string> = {
  [PeriodMode.DAILY]: "Daily",
  [PeriodMode.WEEKLY]: "Weekly",
  [PeriodMode.MONTHLY]: "Monthly",
  [PeriodMode.YEARLY]: "Yearly",
  [PeriodMode.ALL_YEAR]: "All Time",
  [PeriodMode.CUSTOM]: "Custom",
};

/** The values are saved in people's browsers as their chosen view, so do not rename them. */
export enum ViewLayout {
  CARDS = "cards",
  GRID = "grid",
  LIST = "list",
  TABLE = "table",
  BOARD = "board",
  KANBAN = "kanban",
}
