import dayjs from "dayjs";

/** Under this many days left, the restore window reads as urgent. */
export const ARCHIVE_URGENT_DAYS = 5;

export interface RestoreWindow {
  /** Whole days until the meeting is removed for good; 0 on its last day. */
  daysLeft: number;
  /** Share of the window still left, 0 to 1. */
  remaining: number;
  isUrgent: boolean;
}

export const restoreWindowOf = (archivedAt: string, purgeOn: string, now: dayjs.ConfigType = undefined): RestoreWindow => {
  const today = dayjs(now);
  const total = Math.max(dayjs(purgeOn).diff(archivedAt), 1);
  const daysLeft = Math.max(dayjs(purgeOn).diff(today, "day"), 0);
  const remaining = Math.min(Math.max(dayjs(purgeOn).diff(today) / total, 0), 1);
  return { daysLeft, remaining, isUrgent: daysLeft < ARCHIVE_URGENT_DAYS };
};

export const daysLeftLabel = (daysLeft: number) =>
  daysLeft === 0 ? "Last day to restore" : `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`;
