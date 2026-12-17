import type { DocumentProfile, FieldMeta } from "@modules/document-editor";
import type { SiteReportAttendee, SiteVisitService } from "@services/meetingAgendaMom";

/**
 * The Site Visit Report, described for the shared Document Editor. The document itself (template, field policy,
 * locked header) lives on the server — services/documents/templates/siteVisitReport.ts; this only says how the
 * editable fields are labelled and grouped. Field keys mirror utils/siteVisitReportFields.ts on the backend; the
 * services are the company's configured list (Meetings → Configure), each service's fields keyed by its code.
 */

/** The table's data columns (backend SITE_REPORT_TABLE_COLUMNS): five slots is all the page width allows. */
const COLUMNS = [1, 2, 3, 4, 5] as const;
/** The sign-offs after the company's (backend SITE_REPORT_SIGNS): a new report has the company's alone, four at most. */
const SIGNS = [2, 3, 4] as const;

const staticFields: Record<string, FieldMeta> = {
  // The whole table on or off — the group's own switch, in its header.
  show_services_table: { label: "Services table", group: "Services table", toggleDefault: "Yes", headerSwitch: true },
  // Columns are switched on here and named on the page. Columns 1–2 are the paper's Sleeves and Cutouts.
  ...Object.fromEntries(COLUMNS.map((n) => [`show_col${n}`, {
    label: `Column ${n}`, group: "Services table", toggleDefault: n <= 2 ? "Yes" as const : "No" as const,
    // One row of chips + "Add column", named by the heading typed on the page.
    addAs: "column", labelFrom: `col${n}_label`,
    hint: "up to five fit across the page. Rename one by clicking its heading on the page.",
  }])),
  // Picked from the project's internal team; their name and stored signature print (resolved on the server).
  signoff_wisetech_id: {
    label: "Authorised signatory", group: "Sign-offs", optionsFrom: "source_internal_team",
  },
  // The other signatures: chips + "Add signature", named by the title typed on the page…
  ...Object.fromEntries(SIGNS.map((n) => [`show_sign${n}`, {
    label: `Signature ${n}`, group: "Sign-offs", toggleDefault: "No" as const,
    addAs: "signature", labelFrom: `sign${n}_title`,
  }])),
  // …each with its own pick from the same team, shown while it is on.
  ...Object.fromEntries(SIGNS.map((n) => [`sign${n}_id`, {
    label: `Signature ${n}`, group: "Sign-offs", optionsFrom: "source_internal_team",
    labelFrom: `sign${n}_title`, showWhen: `show_sign${n}`,
  }])),
};

/** The Agenda hub, opened on this visit's Site Report tab. */
export const hubFor = (meetingId?: string) =>
  `/employees/meetings/agenda${meetingId ? `?meeting=${meetingId}&panel=report` : ""}`;

/** How the report is named on screen: the project's visit number, not the internal document number. */
export const siteVisitLabel = (visitNo?: number | null) => (visitNo ? `Site Visit No. ${visitNo}` : 'Site Visit Report');

export const siteVisitReportProfile = (
  meetingId?: string,
  visitNo?: number | null,
  services: readonly SiteVisitService[] = [],
  attendees: readonly SiteReportAttendee[] = [],
): DocumentProfile => ({
  backPath: hubFor(meetingId),
  headerTitle: () => siteVisitLabel(visitNo),
  detailPath: () => hubFor(meetingId),
  fields: {
    // One switch per person, all on by default; the × beside a name on the page turns the same switch off.
    ...Object.fromEntries(attendees.map((a) => [a.field, {
      label: a.name, group: "Attendees", toggleDefault: "Yes" as const,
      hint: a.side === "INTERNAL" ? "Internal team" : "External team",
    }])),
    // One switch per service, all on by default: switch off the ones this visit did not cover.
    ...Object.fromEntries(services.map((s) => [`show_${s.code}`, {
      label: s.name, group: "Services covered", toggleDefault: "Yes" as const,
      hint: "Off removes its observations and its row in the table.",
    }])),
    // Typed on the page itself, on the ruled lines — no second copy of each box in the side panel.
    ...Object.fromEntries(services.map((s) => [`obs_${s.code}`, { label: s.name, group: "Observations", multiline: true, hidden: true }])),
    ...staticFields,
  },
  groupOrder: ["Attendees", "Services covered", "Services table", "Sign-offs"],
  groupIcons: {
    "Attendees": "people",
    "Services covered": "check-square",
    "Services table": "element-11",
    "Sign-offs": "security-user",
  },
  // The table's headings and cells, and the sign-offs' titles, are typed on the page itself, like a paper form.
  isPageOnlyField: (key) => /^(sleeves|cutouts|col\d)_/.test(key) || /^sign\d_title$/.test(key) || key === "services_label",
  // Fields that change the page beyond their own text, so the server re-renders it.
  sectionSwitches: [
    ...attendees.map((a) => a.field),
    ...services.map((s) => `show_${s.code}`), "show_services_table", "signoff_wisetech_id",
    ...COLUMNS.map((n) => `show_col${n}`),
    ...SIGNS.flatMap((n) => [`show_sign${n}`, `sign${n}_id`]),
  ],
  // Switching a service off re-renders the page; until it does, its block and row are hidden at once.
  previewToggles: [
    { selector: ".svr-table-wrap", field: "show_services_table", hide: "display" as const },
    ...services.flatMap((s) => [
      { selector: `.svr-obs-${s.code}`, field: `show_${s.code}`, hide: "display" as const },
      { selector: `.svr-row-${s.code}`, field: `show_${s.code}`, hide: "display" as const },
    ]),
  ],
  hideLocked: true,
  // The photos (SiteReportPanel's sidebarExtra) print before the sign-offs, so they sit above them here too.
  sidebarExtraBefore: "Sign-offs",
  toggleLabels: { on: "Show", off: "Hide" },
});
