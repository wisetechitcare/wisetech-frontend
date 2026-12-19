// Shared by the access editor's two views (AccessControlTable, AccessControlCards).
import type { SecurityPinSubject } from "@app/modules/common/components/SecurityPin";

// Effective access per section. "none" = no access. Delete implies Write implies Read; only a
// Super Admin gives Delete.
export type EffLevel = "view" | "edit" | "delete" | "none";
export const atLeastWrite = (level: EffLevel) => level === "edit" || level === "delete";

/** The per-employee record toggles a section may carry: both on Leads / Projects, Commercials alone on People, Read all alone on Attendance & Leaves. */
export interface RecordCells {
  readAll?: { checked: boolean; onChange: () => void; disabled?: boolean; title?: string };
  commercial?: { checked: boolean; onChange: () => void; disabled?: boolean; title?: string };
}

export interface AccessControlProps {
  /** Desired effective level per leaf module (seeded from the employee's effective access). */
  levels: Record<string, EffLevel>;
  /** Modules whose staged state differs from the saved baseline (for highlight). */
  dirtyModules: Set<string>;
  onSetLevel: (module: string, level: EffLevel) => void;
  /**
   * "employee" (default): per-person override editor — Read / Read all / Write / Commercials, the
   * CUSTOM badge and "Reset to role". "role": role-level grant editor — Read / Write only.
   */
  variant?: "employee" | "role";
  /** Modules with an explicit override (CUSTOM badge). Only "employee" variant. */
  customModules?: Set<string>;
  onResetToRole?: (module: string) => void;
  /** Show the levels without letting them change (someone else's to set, e.g. a Super Admin's). */
  readOnly?: boolean;
  /** Read all / Commercials, keyed by module (Leads, Projects, People). */
  recordCells?: Record<string, RecordCells>;
  /** Tabs inside sections (Access → Advanced). Omit to hide the Advanced controls. */
  tabs?: TabControls;
  /** Whose security PIN the protected rows (Salary, Increment, Roles & Permissions) show and edit. */
  pinSubject?: SecurityPinSubject;
}

/** Staged tab settings, keyed `<section>/<tab>` (see utils/sectionTabs). */
export interface TabControls {
  /** Tabs turned off. */
  denied: Set<string>;
  /** Tabs set for this person rather than by their roles (employee editor only). */
  custom?: Set<string>;
  /** `null` = follow their roles again (employee editor only). */
  onSet: (key: string, allowed: boolean | null) => void;
}
