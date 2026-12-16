import { Award, Cake, Heart, type LucideIcon, PartyPopper, TentTree } from "lucide-react";

export enum WorkspaceEventType {
  HOLIDAY = "holiday",
  MEETING = "meeting",
  BIRTHDAY = "birthday",
  CONTACT_BIRTHDAY = "contact-birthday",
  ANNIVERSARY = "anniversary",
  CONTACT_ANNIVERSARY = "contact-anniversary",
  MARRIAGE_ANNIVERSARY = "marriage-anniversary",
  CONTACT_MARRIAGE_ANNIVERSARY = "contact-marriage-anniversary",
  EVENT = "event",
  WEEKEND = "weekend",
}

/** The three dates a person event can mark. Also the first half of the event's legend `filterKey`. */
export enum PersonDateKind {
  BIRTHDAY = "birthday",
  ANNIVERSARY = "anniversary",
  MARRIAGE = "marriage",
}

/** Who a person event is about. The second half of the event's legend `filterKey`. */
export enum PersonAudience {
  ACTIVE = "active",
  INACTIVE = "inactive",
  EXTERNAL = "external",
}

export interface WorkspaceEventMeta {
  color: string;
  tint: string;
  icon: string;
  label: string;
}

/** Category look on the workspace calendar, independent of the admin-configured event colours. */
export const WORKSPACE_EVENT_META: Record<WorkspaceEventType, WorkspaceEventMeta> = {
  [WorkspaceEventType.HOLIDAY]: { color: "var(--mrd-primary)", tint: "var(--mrd-primary-tint)", icon: "sun", label: "Public holiday" },
  [WorkspaceEventType.MEETING]: { color: "var(--mrd-violet)", tint: "var(--mrd-violet-tint)", icon: "video", label: "Meeting" },
  [WorkspaceEventType.BIRTHDAY]: { color: "var(--mrd-rose)", tint: "var(--mrd-rose-tint)", icon: "cake", label: "Birthday" },
  [WorkspaceEventType.CONTACT_BIRTHDAY]: { color: "var(--mrd-rose)", tint: "var(--mrd-rose-tint)", icon: "cake", label: "Birthday · contact" },
  [WorkspaceEventType.ANNIVERSARY]: { color: "var(--mrd-blue)", tint: "var(--mrd-blue-tint)", icon: "award", label: "Work anniversary" },
  [WorkspaceEventType.CONTACT_ANNIVERSARY]: { color: "var(--mrd-blue)", tint: "var(--mrd-blue-tint)", icon: "award", label: "Anniversary · contact" },
  [WorkspaceEventType.MARRIAGE_ANNIVERSARY]: { color: "var(--mrd-amber)", tint: "var(--mrd-amber-tint)", icon: "heart", label: "Marriage anniversary" },
  [WorkspaceEventType.CONTACT_MARRIAGE_ANNIVERSARY]: { color: "var(--mrd-amber)", tint: "var(--mrd-amber-tint)", icon: "heart", label: "Marriage anniversary · contact" },
  [WorkspaceEventType.EVENT]: { color: "var(--mrd-primary)", tint: "var(--mrd-primary-tint)", icon: "calendar", label: "Event" },
  [WorkspaceEventType.WEEKEND]: { color: "var(--mrd-amber)", tint: "var(--mrd-amber-tint)", icon: "sun", label: "Weekly off" },
};

/** What each all-day category draws on the calendar; meetings and timed events keep their dot. */
export const WORKSPACE_CALENDAR_ICONS: Partial<Record<WorkspaceEventType, LucideIcon>> = {
  [WorkspaceEventType.HOLIDAY]: PartyPopper,
  [WorkspaceEventType.WEEKEND]: TentTree,
  [WorkspaceEventType.BIRTHDAY]: Cake,
  [WorkspaceEventType.CONTACT_BIRTHDAY]: Cake,
  [WorkspaceEventType.ANNIVERSARY]: Award,
  [WorkspaceEventType.CONTACT_ANNIVERSARY]: Award,
  [WorkspaceEventType.MARRIAGE_ANNIVERSARY]: Heart,
  [WorkspaceEventType.CONTACT_MARRIAGE_ANNIVERSARY]: Heart,
};

/** Events about a person: drawn with their avatar instead of a category icon. */
export const PERSON_EVENT_TYPES: string[] = [
  WorkspaceEventType.BIRTHDAY,
  WorkspaceEventType.ANNIVERSARY,
  WorkspaceEventType.CONTACT_BIRTHDAY,
  WorkspaceEventType.CONTACT_ANNIVERSARY,
  WorkspaceEventType.MARRIAGE_ANNIVERSARY,
  WorkspaceEventType.CONTACT_MARRIAGE_ANNIVERSARY,
];

/** Events that never show a clock time. */
export const ALL_DAY_EVENT_TYPES: string[] = [...PERSON_EVENT_TYPES, WorkspaceEventType.HOLIDAY, WorkspaceEventType.WEEKEND];

export interface WorkspaceLegendGroup {
  key: string;
  label: string;
  color: string;
  children: { key: string; label: string }[];
}

/** Mirrors Calendar → Configure. A leaf `key` is the event's `filterKey` and what the hidden set stores. */
export const WORKSPACE_LEGEND: WorkspaceLegendGroup[] = [
  {
    key: "meeting", label: "Meetings", color: "var(--mrd-violet)",
    children: [{ key: "meeting", label: "Meetings" }],
  },
  {
    key: "birthday", label: "Birthdays", color: "var(--mrd-rose)",
    children: [
      { key: "birthday:active", label: "Current employees" },
      { key: "birthday:inactive", label: "Former employees" },
      { key: "birthday:external", label: "External contacts" },
    ],
  },
  {
    key: "anniversary", label: "Work Anniversaries", color: "var(--mrd-blue)",
    children: [
      { key: "anniversary:active", label: "Current employees" },
      { key: "anniversary:inactive", label: "Former employees" },
      { key: "anniversary:external", label: "External contacts" },
    ],
  },
  {
    key: "marriage", label: "Marriage Anniversaries", color: "var(--mrd-amber)",
    children: [
      { key: "marriage:active", label: "Current employees" },
      { key: "marriage:inactive", label: "Former employees" },
      { key: "marriage:external", label: "External contacts" },
    ],
  },
  {
    key: "holiday", label: "Public Holidays", color: "var(--mrd-primary)",
    children: [{ key: "holiday", label: "Public Holidays" }],
  },
  {
    key: "weekend", label: "Weekly Offs", color: "var(--mrd-amber)",
    children: [
      { key: "weekend:saturday", label: "Saturday" },
      { key: "weekend:sunday", label: "Sunday" },
    ],
  },
];

/** Every leaf key the legend can toggle; used to drop stale persisted entries. */
export const WORKSPACE_LEGEND_KEYS = new Set(WORKSPACE_LEGEND.flatMap((group) => group.children.map((child) => child.key)));
