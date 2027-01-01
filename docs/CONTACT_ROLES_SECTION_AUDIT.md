# Contacts By Roles: Section Audit

**Screen:** Contacts → Overview (`/contacts/overview`)
**Audited:** 1 January 2027, frontend `2b72d52d`, backend `dev` at `c507bf2b`
**Method:** source code and git history. The live app and the database were not opened.
**Status:** the new version is on the live page since 1 January 2027. Sections 1 to 6 describe the page before the move; section 8 says what changed.

## 1. Current frontend

| Piece | File | Role |
| --- | --- | --- |
| Tab bar | [contactsNavbar.tsx](../src/app/pages/employee/companies/contacts/contactsNavbar.tsx) | Shows the Overview tab to people with the `crm.contacts` permission for it |
| Section | [ContactsOverview.tsx](../src/app/pages/employee/companies/contacts/components/ContactsOverview.tsx) | Loads the counts, adds up the totals, opens the contacts list |
| Totals | `StatTile` (MUI) | "Contacts" and "Roles" |
| Chart | [BarChart.tsx](../src/app/pages/employee/projects/commonComponents/BarChart.tsx) (`CustomBarChart`, ApexCharts) | Columns, Sort By menu, empty state. Five other screens import it too |
| Contacts of a role | [CompanyDialogModal.tsx](../src/app/pages/employee/companies/companyOverview/components/CompanyDialogModal.tsx) → [ClientContactsMain.tsx](../src/app/pages/employee/companies/contacts/ClientContactsMain.tsx) | A dialog with the contacts list, filtered by role |

## 2. Data flow

```text
contact_roles + contacts (MySQL)
  → getAllContactRoleTypes() and prisma.contact.groupBy()
  → GET …/company/overview/contacts-count-by-role
  → getContactCountByRoles()           src/services/companies.ts:456
  → ContactsOverview: total, colours   → CustomBarChart: sorting, drawing
  → click a column → CompanyDialogModal → contacts list filtered by contactRoleId
```

The database does the counting. The browser only adds up the total and sorts.

## 3. API

`GET /api/lead-project-companies/company/overview/contacts-count-by-role`

- **Parameters:** `startDate` and `endDate`, both or neither. This page sends neither, so its counts are all-time.
- **Route checks:** `checkBlacklistToken`, `protect` (`src/routes/leadProjectCompanies.ts:637`).

```jsonc
{
  "hasError": false,
  "message": "Contact count by Role loaded.",
  "statusCode": 200,
  "contactCountByRole": [
    {
      "id": "…",
      "name": "Director",
      "color": "#22C55E",            // can be null
      "isActive": true,
      "organizationId": "…",         // also createdAt, updatedAt
      "contactCount": 452,
      "contactCountByGender": { "MALE": 300, "FEMALE": 120, "UNSPECIFIED": 32 }
    }
  ]
}
```

The values above are examples. The response has no count of contacts without a role.

## 4. Backend logic

Handler: `getContactCountByRole`, `wisetech-backend/src/handlers/leadProjectCompanies.ts:2673`.

1. Loads the active roles (`src/db/CompaniesRepository.ts:84`) with no `orderBy`. The tenancy guard limits them to the organization (`ContactRoleType: catalog()` in `src/db/tenancy/tenantRegistry.ts`).
2. Runs one `groupBy` on `contactRoleId` and `gender` for active contacts, limited to the organization by `scopedContactWhere`.
3. Skips contacts without a role. A missing gender is counted as `UNSPECIFIED`.
4. Returns every active role, including roles with 0 contacts.

Role and gender are both optional on a contact. Role names are not unique in the database.

## 5. What must keep working

| Behaviour | Today |
| --- | --- |
| Totals | Contacts = the sum of all role counts. Roles = the number of active roles |
| Every role is shown | Including roles with 0 contacts |
| Role colour | The colour an admin sets in Contacts → Configure |
| Sort By | None, Count (Low → High), Count (High → Low), Title (A → Z), Title (Z → A) |
| Remembered sort | `localStorage`, key `barchart-sort:contactsByRoles`. Nothing saved means None: the server's order |
| Click | Opens the contacts of that role |
| No data | An empty state when every count is 0 |

## 6. Problems

| # | Problem | Evidence | Effect |
| --- | --- | --- | --- |
| 1 | 38 columns do not fit | Labels are cut to 12 characters (`BarChart.tsx:370`) and turned 45° | Names and counts are hard to read, and small roles cannot be seen |
| 2 | A failed request looks like "no data" | `ContactsOverview.tsx:45` only logs the error | People see 0 contacts and no Retry |
| 3 | The Contacts total leaves people out | The handler skips contacts without a role, and roles that were deleted | The total looks like all contacts. Code comments mention about 6,000, the tile showed 1,269 (not checked in the database) |
| 4 | The click looks up the role by name | `ContactsOverview.tsx:86` | Two roles with the same name open the same list |
| 5 | Counts go stale | The section does not listen to `clientContactUpdated` | Editing or deleting a contact in the dialog does not update the chart |
| 6 | The Gender filter is gone, its code is not | Removed from the page on 29 Oct 2026 in `1657d398`. `setGender` is never called | Dead code. The commit does not say whether this was intended |
| 7 | The chart and the list count differently | The chart counts `isActive: true`. The list (`src/utils/crmListQuery.ts:119`) does not filter on it | The two can differ when a contact is inactive |
| 8 | The role name goes into tooltip HTML unescaped | `BarChart.tsx:425` | Possible HTML injection by someone who can edit roles |
| 9 | Chart code is hard to maintain | 719 lines, over the 600-line rule. `any` data, a series named "Budget" on a contacts chart | Slow and risky to change |

**Found nearby, not part of this section**

- Companies → Overview (`Monthly.tsx`, `Yearly.tsx`, `Custom.tsx`) still requests these counts but no longer shows the chart.
- `contactsNavbar.tsx:62` downloads every contact for the Map tab, even when only Overview is open.

## 7. Storybook version

- **Component:** [ContactRolesOverview.tsx](../src/components/contacts/ContactRolesOverview.tsx)
- **Stories:** [ContactRolesOverview.stories.tsx](../src/components/contacts/ContactRolesOverview.stories.tsx), in Storybook under _Components / Charts / Contact Roles Overview_

### Visualization

| Part | Why |
| --- | --- |
| Three number cards: Contacts, Roles, Largest Role | The totals, how many roles are in use, and the leading role with its share |
| A horizontal bar for every role | Full names fit on the left and the count stands at the end of each bar. Hovering adds the share. All bars use one scale, so a few large roles and many small ones stay comparable |

The chart is one column at every width and grows with the number of roles: 38 roles take about 1,200px.

**Not used**

- **Vertical columns:** 38 names only fit tilted.
- **Donut, pie:** too many parts to compare.
- **Lines, areas:** the data has no time in it.
- **Top 10 with View all:** the earlier plan. Every role stays on screen, as before.

### Shared pieces

- **Added to an existing file:** `HorizontalBarChart` in [cartesian-chart.tsx](../src/ds/patterns/cartesian-chart.tsx), one TanStack chart modelled on its "shadcn Bar Chart - Horizontal" example. The design system had no chart with this layout.
- **Reused, unchanged:** `SelectField` from `components/form` (Sort By), `ChartCard`, `StatCard`, `AutoGrid`, `Skeleton`, the charts' shared tooltip and the `useRememberedChoice` hook.

No package was added.

### What changes for people

| Today | New |
| --- | --- |
| Vertical columns | Horizontal bars |
| The card is called "Contacts By Roles" | "Contacts By Designation" |
| Sort By starts on None, the server's order | It starts on Count (High → Low), and None is gone. Another saved choice still applies |
| A failed request shows zeros | An error message with Retry |
| Contacts total without explanation | The same total, with "With an active role" under it |
| A click finds the role by name | A click passes the exact role, with its ID |
| A role without a colour is light blue | It uses the brand colour |
| A role with 0 contacts | Shown, but it cannot be clicked: there is no list to open |

The tooltip rounds shares to whole numbers, so a role with a few contacts can read "0%". The count is exact.

## 8. The move to the live page

| Step | Done |
| --- | --- |
| Data | `useContactRoleCounts` in [useCrmQueries.ts](../src/hooks/useCrmQueries.ts). It reloads on every visit to the tab, because roles and contacts also change on the Configure and Contacts tabs |
| Page | [ContactsOverview.tsx](../src/app/pages/employee/companies/contacts/components/ContactsOverview.tsx) passes the roles, the error and Retry to `ContactRolesOverview` |
| Contacts of a role | `CompanyDialogModal` opens with the role's ID, so two roles with the same name open their own lists |
| After a contact changes | The counts reload on `clientContactUpdated` |
| Gender | The unused code is gone. The filter was already missing from the page, so nothing changes on screen |
| Old chart | `CustomBarChart` stays: Leads → Overview still uses it |

No backend change was needed.

**Still to check with real data:** the totals, one role's count against its list, a saved sort, and a role without contacts. The move was tested in a browser with sample data.

**Open questions**

| Question | Why it matters |
| --- | --- |
| Was the Gender filter removed on purpose? | The API still returns the gender counts and the list still accepts the filter, so it can come back without backend work |
| Should the page show how many contacts have no role? | This needs one more number from the API |
