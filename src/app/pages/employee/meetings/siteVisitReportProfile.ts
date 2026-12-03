import type { DocumentProfile, FieldMeta } from "@modules/document-editor";

/**
 * The Site Visit Report, described for the shared Document Editor. The document itself (template, field policy,
 * locked header) lives on the server — services/documents/templates/siteVisitReport.ts; this only says how the
 * editable fields are labelled and grouped. Field keys mirror utils/siteVisitReportFields.ts on the backend.
 */
/** A–Z, as on the report. */
const SERVICES = [
  { key: "electrical", label: "Electrical" },
  { key: "firefighting", label: "Firefighting" },
  { key: "hvac", label: "HVAC" },
  { key: "ibms_lv", label: "IBMS / LV" },
  { key: "plumbing", label: "Plumbing" },
] as const;

/** The table's data columns (backend SITE_REPORT_TABLE_COLUMNS): five slots is all the page width allows. */
const COLUMNS = [1, 2, 3, 4, 5] as const;
/** The sign-offs after the company's (backend SITE_REPORT_SIGNS): slot 2 is on for a new report, four signs at most. */
const SIGNS = [2, 3, 4] as const;
/** Name lines typed on the page (slots 2–3 keep the original client / vendor keys). */
const SIGN_NAMES = ["signoff_client", "signoff_vendor", "signoff_4"];

// Fields that change the page beyond their own text, so the server re-renders it.
const SHOW = [
  ...SERVICES.map((s) => `show_${s.key}`), "show_services_table", "signoff_wisetech_id",
  ...COLUMNS.map((n) => `show_col${n}`),
  ...SIGNS.map((n) => `show_sign${n}`),
];

const fields: Record<string, FieldMeta> = {
  // One switch per service, all on by default: switch off the ones this visit did not cover.
  ...Object.fromEntries(SERVICES.map((s) => [`show_${s.key}`, {
    label: s.label, group: "Services covered", toggleDefault: "Yes" as const,
    hint: "Off removes its observations and its row in the table.",
  }])),
  // Typed on the page itself, on the ruled lines — no second copy of each box in the side panel.
  ...Object.fromEntries(SERVICES.map((s) => [`obs_${s.key}`, { label: s.label, group: "Observations", multiline: true, hidden: true }])),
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
    hint: "From the project's internal team — their signature is added automatically.",
  },
  // The other signatures: chips + "Add signature", named by the title typed on the page.
  ...Object.fromEntries(SIGNS.map((n) => [`show_sign${n}`, {
    label: `Signature ${n}`, group: "Sign-offs", toggleDefault: n === 2 ? "Yes" as const : "No" as const,
    addAs: "signature", labelFrom: `sign${n}_title`,
    hint: "besides the Authorised Signatory. Click a title, the line under it or the name on the page to change it.",
  }])),
  // The line under a signature: a hint on the page while empty, gone once clicked, never printed.
  ...Object.fromEntries(SIGNS.map((n) => [`sign${n}_sub`, {
    label: `Signature ${n} — line under the title`, group: "Sign-offs", placeholder: "Name & signature",
  }])),
};

/** The Agenda hub, opened on this visit's Site Report tab. */
export const hubFor = (meetingId?: string) =>
  `/employees/meetings/agenda${meetingId ? `?meeting=${meetingId}&panel=report` : ""}`;

/** How the report is named on screen: the project's visit number, not the internal document number. */
export const siteVisitLabel = (visitNo?: number | null) => (visitNo ? `Site Visit No. ${visitNo}` : 'Site Visit Report');

export const siteVisitReportProfile = (meetingId?: string, visitNo?: number | null): DocumentProfile => ({
  backPath: hubFor(meetingId),
  headerTitle: () => siteVisitLabel(visitNo),
  detailPath: () => hubFor(meetingId),
  fields,
  groupOrder: ["Services covered", "Services table", "Sign-offs"],
  groupIcons: {
    "Services covered": "check-square",
    "Services table": "element-11",
    "Sign-offs": "security-user",
  },
  // The table's headings and cells are typed on the page itself, like a paper form.
  // So are the sign-offs' titles, the lines under them and the names.
  isPageOnlyField: (key) =>
    /^(sleeves|cutouts|col\d|sign\d)_/.test(key) || key === "services_label" || SIGN_NAMES.includes(key),
  // Switching a service off re-renders the page; until it does, its block and row are hidden at once.
  sectionSwitches: SHOW,
  previewToggles: [
    { selector: ".svr-table-wrap", field: "show_services_table", hide: "display" as const },
    ...SERVICES.flatMap((s) => [
      { selector: `.svr-obs-${s.key}`, field: `show_${s.key}`, hide: "display" as const },
      { selector: `.svr-row-${s.key}`, field: `show_${s.key}`, hide: "display" as const },
    ]),
  ],
  lockedNote: "Visit No, date, project, location and purpose come from the site visit.",
});
