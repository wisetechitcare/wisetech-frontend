# Modal / Dialog Audit

Last checked **1 Jan 2027** on `feat/mustafa/confirm-dialog-migration` (commit `344f51db`). First written 28 Dec 2026. Documentation only: no application code was changed for this page. What changed in between is in [History](#history).

**Goal:** one Modal / Dialog system for the whole app, built only on Shadcn Base UI in the Maia style. No MUI, Bootstrap or other UI library in a dialog.

✅ = confirmed in the code · ⚠️ = read from the code, not tried in a browser

**How it was counted.** A script read every file in `src`, followed each dialog tag and each call back to the code it really comes from, and checked that the app can reach it from `main.tsx`. Counts leave out tests, stories, Storybook screens and anything the app never loads. "Usage" means one dialog in one place in the code.

**Words used here**

- **Kit**: the design system in `src/ds` (Shadcn, Base UI, Maia style).
- **`ConfirmDialog`**: `src/components/common/modal/ConfirmDialog.tsx`, built on the kit `Modal`. It is the only confirmation dialog. The kit no longer has one.
- **Old kit**: the MUI-based components in `src/app/modules/common/components/ui`.
- **Dialog service**: `confirmDialog()`, `successConfirmation()` and similar calls that open a dialog from code. It draws `ConfirmDialog`.

## Confirmation dialogs: where the move stands

**175 confirmation questions in the live app. 158 already show `ConfirmDialog`. 12 still have to move. 5 stay on `FormDialog`.**

`ConfirmDialog` needs **no new props** for the 12: reasons, lists, selects and loading are all possible today.

| Count                                                          | Questions |
| -------------------------------------------------------------- | --------- |
| **All confirmation questions**                                 | **175**   |
| **Already on `ConfirmDialog`**                                 | **158**   |
| – drawn in a screen                                            | 26        |
| – opened through the dialog service                            | 113       |
| – opened through `useConfirmDialog()` (gift screens)           | 13        |
| – shared "discard changes?" questions                          | 6         |
| **On something else**                                          | **17**    |
| – can move directly (rows 1–9 below)                           | 9         |
| – can move with their own content inside (rows 10–12)          | 3         |
| – stay on `FormDialog`, because they are small forms or tables | 5         |

**What counts as one question:** one place in the code that defines it. A helper with its own fixed wording counts once, however many screens use it. All 158 are listed in parts B and C of the appendix.

### Still to move (12)

| #   | Question                                                           | Where                                                                                              | Today                             | How it moves                                                                                                                                 |
| --- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Delete a folder in the lead files                                  | `employee/leads/lead/components/dms/components/FolderTree.tsx:166`                                 | Browser `confirm()`               | `confirmDialog()`. **Delete does nothing today**: see "New problems" below                                                                   |
| 2   | Cancel a delegation                                                | `pages/my-team/Delegations/DelegationsTable.tsx:287`                                               | Browser `confirm()`               | `confirmDialog()`                                                                                                                            |
| 3   | Delete a sandwich rule                                             | `pages/company/settings/SandwhichLeave.tsx:876`                                                    | `GlassDialog` (MUI)               | `delete`. Opens over the rules dialog                                                                                                        |
| 4   | Delete photos                                                      | `modules/project-gallery/GalleryDialogs.tsx:118`                                                   | Hand-built on `Dialog`            | `delete`. Keep the count and the cover photo warning                                                                                         |
| 5   | Delete a catalogue                                                 | `employee/companies/companies/components/CompanyCatalogue.tsx:459`                                 | Hand-built on `Dialog`            | `delete` + `loading`. Also used by `CataloguesPage.tsx:126`                                                                                  |
| 6   | Reject a request, reason required                                  | `pages/dashboard/PendingRequestsTable.tsx:1048`                                                    | `GlassDialog` (MUI)               | `requireReason` + `loading`. The 250-character limit is new here                                                                             |
| 7   | Reject several requests, reason required                           | `pages/my-team/Approvals/RejectModal.tsx:59`, opened by `InboxBulkBar.tsx:111`                     | `FormDialog`                      | `requireReason` + `loading`. The 250-character limit is new here, and closing no longer asks about typed text                                |
| 8   | Revoke leave, reason optional                                      | `employee/attendance/admin/views/overview/LeaveManagementRequests.tsx:379`                         | `GlassDialog` (framer-motion)     | Decide first: optional (a field in `children`) or required, as in `AllLeaveRequest.tsx:617`                                                  |
| 9   | Mark yourself absent, reason optional                              | `employee/meetings/tabs/MeetingsOverviewTab.tsx:486`                                               | Hand-built on `Dialog`            | Optional reason in `children` + `loading`. Must stay open when saving fails                                                                  |
| 10  | Restore an older version                                           | `src/modules/audit/ResetModal.tsx:52`                                                              | Hand-built overlay, inline styles | The lists of changes in `children`, `confirmDisabled` while the preview loads, `loading`, error shown inside                                 |
| 11  | This meeting, or the whole series                                  | `components/meetings/SeriesScope.tsx:48`                                                           | `Dialog` with radio buttons       | The same radio buttons in `children`. Needs one sentence for `message`. Used in 3 places                                                     |
| 12  | Delete an option, and move its records to another option if wanted | `components/common/DeleteConfirmationModal.tsx:83`, opened by `hooks/useDeleteConfirmation.tsx:84` | `GlassDialog` with MUI fields     | Switch and select in `children`, `confirmDisabled`, `loading`. Keep the message shown when the server refuses. Used by 12 lists in 4 screens |

### Staying on FormDialog (5)

They ask something, but they hold a form or a table. They already use the design system, so there is nothing to move.

| Question                                         | Where                                                            | Why                                      |
| ------------------------------------------------ | ---------------------------------------------------------------- | ---------------------------------------- |
| Resubmit a changed expense                       | `employee/reimbursement/components/ResubmitConfirmDialog.tsx:42` | Table of old and new values, two notices |
| Reject an expense, or ask a question             | `employee/reimbursement/shared/ReimbursementBatchShared.tsx:145` | Topic list and text                      |
| Lock or unlock payroll                           | `modules/payroll/components/modals/PayrollLockDialog.tsx:128`    | Choose companies, give a reason          |
| Move a candidate to a stage that needs a reason  | `employee/recruitment/PipelineView.tsx:589`                      | Reason list, note, email switch          |
| Some people have their own setting for this role | `pages/company/settings/RoleAccessEditor.tsx:213`                | Table with a checkbox per person         |

### Checked and not counted

Ordinary dialogs, outside this move:

- **Text prompts already drawn by `ConfirmDialog`** (4): `PeopleGroupsList.tsx:132`, `DrivesList.tsx:246`, `DriveDetail.tsx:1357`, `GalleryViewsSection.tsx:46`.
- **Notices with one button**: every success, error and alert call of the dialog service, and `ConfirmMeetingDeletion.tsx:36` (why a meeting cannot be deleted).
- **Forms with "confirm" in the name**: `RecordPaymentModal.tsx:153`, Disable MFA (`DeveloperMfaPanel.tsx:436`), Disable Authenticator (`PlatformSettingsPage.tsx:380`), skip or custom loan installment (3 places), `ManagerHandoverDialog.tsx:154`, `ProjectStatusControl.tsx:114`.
- **Steps inside a dialog that is already open**: `GoogleContactsImportDialog.tsx`, the sick leave and penalty notes in `ApplyLeave`, the review step in `TeamsSection.tsx:943`.
- **Identity checks**: `SecurityPinHost`, `PunchIdentityDialog`.
- **The browser's own "Leave site?" question**: `UnsavedChangesProvider.tsx:37`, `MeetingsAgendaHubTab.tsx:2187`. A browser does not let a page replace it.

### The 28 Dec audit against the code

Of the 175 questions, the old audit named **46** one by one, counted **126** only inside a total, and had **3** missing or wrong.

| Finding                                                                                                                                                                | In the 28 Dec audit?                        | Status on 1 Jan 2027                                                                                                    | What to do                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `FolderTree`                                                                                                                                                           | Yes                                         | Still a browser `confirm()`                                                                                             | Move (1), after deciding about the broken delete |
| `DelegationsTable`                                                                                                                                                     | Yes                                         | Still a browser `confirm()`                                                                                             | Move (2)                                         |
| `SandwhichLeave`                                                                                                                                                       | Yes, twice (section 8 and appendix)         | Still on `GlassDialog`                                                                                                  | Move (3)                                         |
| `GalleryDialogs`                                                                                                                                                       | Yes, twice                                  | Still hand-built; line was 117, now 118                                                                                 | Move (4)                                         |
| `CompanyCatalogue`                                                                                                                                                     | Yes, twice                                  | Still hand-built                                                                                                        | Move (5)                                         |
| `PendingRequestsTable`, reject                                                                                                                                         | Yes, twice                                  | Still on `GlassDialog`                                                                                                  | Move (6)                                         |
| `RejectModal`                                                                                                                                                          | **Wrong**: listed as unused, safe to remove | In use: the bulk bar in My Approvals opens it                                                                           | Move (7). Do not delete                          |
| `LeaveManagementRequests`, revoke                                                                                                                                      | Yes, twice                                  | Still on `GlassDialog`                                                                                                  | Move (8), after a decision                       |
| `MeetingsOverviewTab`                                                                                                                                                  | Yes, twice                                  | Still hand-built                                                                                                        | Move (9), after a decision                       |
| `ResetModal`                                                                                                                                                           | Yes, as a hand-built overlay                | Still hand-built                                                                                                        | Move (10)                                        |
| `SeriesScope`                                                                                                                                                          | Yes                                         | Still on `Dialog`                                                                                                       | Move (11)                                        |
| `DeleteConfirmationModal`, `useDeleteConfirmation`                                                                                                                     | Yes, listed in two places                   | Still on `GlassDialog`                                                                                                  | Move (12)                                        |
| `InboxBulkBar.tsx:98`, approve several requests                                                                                                                        | **Missing**                                 | New. Already on `ConfirmDialog`                                                                                         | Nothing                                          |
| `UnsavedChangesProvider.tsx:53`, leaving a page                                                                                                                        | **Missing**                                 | On `ConfirmDialog`                                                                                                      | Nothing                                          |
| The other 5 shared discard questions                                                                                                                                   | Yes                                         | On `ConfirmDialog`                                                                                                      | Nothing                                          |
| The 5 questions that stay on `FormDialog`                                                                                                                              | Yes, as ordinary form dialogs               | Same                                                                                                                    | Nothing                                          |
| 15 rows under "Kit ConfirmDialog"                                                                                                                                      | Yes                                         | **Done**: moved, and the kit component is deleted                                                                       | Nothing                                          |
| 8 of the 9 rows under "Old confirm dialogs": `IdleLogoutGuard`, `RolesAndPermissions` (3), `DriveCreate`, `PeopleGroupUpdateView`, `PersonPicker`, `NewEmployeeWizard` | Yes                                         | **Done**: off MUI                                                                                                       | Nothing                                          |
| `ProformaApprovalDialog`                                                                                                                                               | Yes                                         | **Done**: moved, and the kit `AlertDialog` is deleted                                                                   | Nothing                                          |
| `EmployeeAccessTab` (2)                                                                                                                                                | Yes, as `FormDialog`                        | **Done**: moved                                                                                                         | Nothing                                          |
| 113 dialog service questions                                                                                                                                           | Only as totals                              | On `ConfirmDialog`                                                                                                      | Nothing. Now listed in appendix C                |
| 13 `useConfirmDialog()` questions                                                                                                                                      | Only as "5 screens"                         | On `ConfirmDialog`                                                                                                      | Nothing. Now listed in appendix C                |
| `CompanyProfileDeck.tsx:82`, browser `confirm()`                                                                                                                       | Only as "an old deck", without the question | The app does not load it, only a story does. The live page, `CompanyProfilePage.tsx:71`, already uses `confirmDialog()` | Nothing to move. Decide whether to delete it     |
| `TaskTimesheet.tsx:167`                                                                                                                                                | Yes, as a live bug                          | The app no longer opens this screen                                                                                     | Nothing to move                                  |
| `HRPendingAttendanceRequests`, `HRPendingLeaveRequests`, `OpenLeaveRequests`, `OrganizationConfigure`, `ProjectPointsConfigSection` (1 question each)                  | No                                          | The app does not load these files                                                                                       | Nothing to move                                  |
| `ChartVisibilityDialog`                                                                                                                                                | Yes, counted as a usage                     | Never drawn, so no longer counted                                                                                       | See section 8                                    |
| Line numbers in the appendix                                                                                                                                           | 269 rows                                    | 50 pointed at the wrong line                                                                                            | Corrected                                        |

### New problems found

| Problem                                                                                                                                                                             | Where                                                           | What to do                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------- |
| **Deleting or renaming a folder does nothing.** The screen sends `DELETE_FOLDER` and `RENAME_FOLDER`, and `DmsContext.tsx` handles neither. The user agrees and the folder stays ✅ | `FolderTree.tsx:54`, `:166`                                     | Make it work, or hide both actions, before giving it a better question |
| **The same question is built twice.** "Mark yourself absent" is a hand-built dialog in one place and a service question in the other ✅                                             | `MeetingsOverviewTab.tsx:486`, `MeetingAttendeesDialog.tsx:108` | Use one wording when row 9 moves                                       |
| **Rejection reasons differ.** Some screens limit a reason to 250 characters, others have no limit ✅                                                                                | Rows 6 and 7                                                    | Check that nobody needs more than 250 before moving                    |

Older bugs that are still open are in section 8.

### Suggested order

1. Rows 2 to 5: plain questions, no decision needed.
2. Rows 6 and 7: both reject questions together, so they look and behave the same.
3. Rows 8 and 9, once it is decided whether the reason is optional.
4. Row 1, once the folder actions are fixed or hidden.
5. Rows 10, 11 and 12, one at a time. Row 12 last: 12 lists depend on it.

## 1. Executive summary

The design system already does most of the work. The job left is to finish the move, not to design a new system.

| Question                             | Answer                                                                                                              |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| How many implementations are there?  | **42**: 11 to keep, 15 older shared components, 16 kinds of hand-built overlay (in 21 places)                       |
| How many usages in the app?          | **270** in 212 files, plus **469** dialog service calls in 155 files, plus 20 browser `alert()` / `confirm()` calls |
| How many already use Base UI?        | **171 of 270 (63%)**, and all 469 service calls                                                                     |
| What is left?                        | **99 usages** (88 on MUI, 10 on framer-motion, 1 on React-Bootstrap) and the 21 hand-built overlays                 |
| Can MUI or Bootstrap be uninstalled? | **No.** MUI is imported by about 320 files and React-Bootstrap by 21. Only their _modal_ use can go                 |
| Is one generic modal enough?         | **No.** Five shapes are needed: confirm, form, full-screen wizard, side sheet, and a plain dialog for viewers       |

**The five findings that matter most**

1. **There is one confirmation dialog now.** 158 of 175 questions use it, 12 still have to move. See the section above.
2. **Five component names exist twice**, including `GlassDialog`. The import path decides which one you get. See section 8.
3. **Some delete questions show the wrong text.** `deleteConfirmation(message)` never shows `message` in the question; it is only the success text. Adding off-Saturdays therefore asks "Are you sure you want to delete this record?". See section 8.
4. **A dialog can open behind another one.** Service questions sit at layer 2000 and chart drill-downs at 2100. ⚠️ See section 10.
5. **Many hand-built overlays cannot be used by keyboard**: no Esc, no focus handling, not announced as a dialog. See section 3.

**Decisions needed before the next steps** are listed in section 11.

## 2. Current modal architecture

```
KIT (src/ds): Base UI, Maia style                     used by
  ui/dialog.tsx ........ Dialog                       17 places directly
    patterns/modal.tsx ............... Modal          ShareDialog, and the two below
      patterns/form-dialog.tsx ....... FormDialog     112
        patterns/option-picker-dialog.tsx             1
        patterns/event-calendar-day-dialog.tsx        inside Event Calendar
      ConfirmDialog (components/common/modal)         26 + the dialog service (469 calls)
    patterns/fullscreen-wizard.tsx                    5
  ui/sheet.tsx ......... Sheet                        3
    patterns/filter-sheet.tsx                         3, through an old-kit wrapper
  ui/drawer.tsx, CommandDialog                        0

AROUND ConfirmDialog
  ConfirmDiscardDialog                                1 directly, and 4 shared discard checks
  useConfirmDialog, usePromptDialog                   gift screens
  DialogServiceHost                                   every dialog service call

OLD KIT (common/components/ui): MUI
  glass.tsx ............ GlassDialog                  56
    ConfigureFormDialog, WtFormDialog, WtWizardDialog, OptionPickerDialog
    MasterListSection                                 its own add / edit dialog
    CommonModal, DeleteConfirmationModal              (outside the ui folder)
  tw/Glass.tsx ......... GlassDialog (second one)     10, built on framer-motion, not MUI
  WtSheet, ShadcnDrawer                               1 each, MUI drawers
  DrillDownDialog                                     2, MUI Dialog

DIRECT LIBRARY USE     MUI Dialog 7 · MUI Drawer 2 · React-Bootstrap Modal 1
HAND-BUILT             21 places that draw their own dark background and panel
```

**How a dialog opens today:** a screen either renders a dialog, or calls the dialog service. The service has one host, `DialogServiceHost`, mounted once in `App.tsx`. It draws `ConfirmDialog` above everything else (`DIALOG_Z_INDEX`, 2000, in `dialogService.tsx`). ✅

**Layers** (`src/ds/styles/tokens.css`): modal 1300, popover 1400, top 2200. The kit follows them. Old code uses its own numbers: 1040, 1050, 1060, 1070, 1090, 1600, 2000, 2100 and 99999. ✅

## 3. Complete component inventory

### To keep (11)

| Component                | File                                            | Usages      | Verdict                                                         |
| ------------------------ | ----------------------------------------------- | ----------- | --------------------------------------------------------------- |
| `Dialog`                 | `src/ds/ui/dialog.tsx`                          | 17          | Keep: base for everything, and for viewers                      |
| `Modal`                  | `src/ds/patterns/modal.tsx`                     | 1           | Keep: the shell under `FormDialog` and `ConfirmDialog`          |
| `ConfirmDialog`          | `src/components/common/modal/ConfirmDialog.tsx` | 26 + 469    | Keep: the one confirmation dialog                               |
| `FormDialog`             | `src/ds/patterns/form-dialog.tsx`               | 112         | Keep: the one form and details dialog                           |
| `FullscreenWizard`       | `src/ds/patterns/fullscreen-wizard.tsx`         | 5           | Keep: full-page wizards                                         |
| `Sheet`                  | `src/ds/ui/sheet.tsx`                           | 3           | Keep: side panels                                               |
| `FilterSheet`            | `src/ds/patterns/filter-sheet.tsx`              | 3 + toolbar | Keep: table filters                                             |
| `OptionPickerDialog`     | `src/ds/patterns/option-picker-dialog.tsx`      | 1           | Keep if decision 3 says so (section 11)                         |
| `EventCalendarDayDialog` | `src/ds/patterns/event-calendar-day-dialog.tsx` | internal    | Keep: part of Event Calendar                                    |
| `Drawer`                 | `src/ds/ui/drawer.tsx`                          | 0           | Not used. Has its own dark background instead of the shared one |
| `CommandDialog`          | `src/ds/ui/command.tsx`                         | 0           | Only a Storybook screen uses it                                 |

`src/ds/patterns/confirm-dialog.tsx` and `src/ds/ui/alert-dialog.tsx` were deleted on 31 Dec. Nothing in `src` refers to them any more. ✅

### Older shared components (15), to retire

| Component                               | Built on          | Usages               | Replaced by                                                          |
| --------------------------------------- | ----------------- | -------------------- | -------------------------------------------------------------------- |
| `GlassDialog` (`ui/glass.tsx`)          | MUI               | 56                   | FormDialog, mostly                                                   |
| `GlassDialog` (`ui/tw/Glass.tsx`)       | framer-motion     | 10                   | FormDialog, mostly                                                   |
| `ConfirmDiscardDialog`                  | App ConfirmDialog | 1 (+4 shared checks) | Keep while the old shells exist, then FormDialog `hasUnsavedChanges` |
| `ConfigureFormDialog`                   | GlassDialog       | 9                    | FormDialog `sm`                                                      |
| `CommonModal`                           | GlassDialog       | 2                    | FormDialog `sm`                                                      |
| `DeleteConfirmationModal`               | GlassDialog       | 1 hook, 4 screens    | ConfirmDialog with a select inside                                   |
| `WtWizardDialog`                        | GlassDialog       | 4                    | FullscreenWizard                                                     |
| `OptionPickerDialog` (`ui/pickers.tsx`) | GlassDialog       | 3                    | Kit OptionPickerDialog                                               |
| `DrillDownDialog`                       | MUI Dialog        | 2 wrappers           | FormDialog without `formId`, `xl`                                    |
| `StatDetailModal`                       | Kit Dialog        | 2                    | FormDialog; today it rebuilds the same shell by hand                 |
| `WtSheet`                               | MUI Drawer        | 1                    | Sheet                                                                |
| `ShadcnDrawer`                          | MUI Drawer        | 1                    | Sheet. Despite its name it is MUI, not Shadcn                        |
| `FilterSheet` (`ui/FilterSheet.tsx`)    | Kit FilterSheet   | 3                    | Kit FilterSheet; it only renames props                               |
| `UnsavedChangesModal`                   | React-Bootstrap   | 0 (tests only)       | FormDialog `hasUnsavedChanges`                                       |
| `WtFormDialog`                          | GlassDialog       | 0                    | Nothing: not used                                                    |

Also on `GlassDialog`, but not in the totals because it is part of a shared component: the add / edit dialog in `ui/MasterListSection.tsx:308`, used by the recruitment settings. It moves to FormDialog `sm`.

### Hand-built overlays (16 kinds, 21 places)

| Overlay                                  | Where                                                                                                              | Move to                              | Missing today                              |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------ | ------------------------------------------ |
| Apply Leave background, copied 5 times   | `AllLeaveRequest.tsx:633`, `MyLeaveView.tsx:112`, `Leaves.tsx:355`, `LeaveDetail.tsx:51`, `CustomCalendar.tsx:292` | Dialog, once, inside `ApplyLeave`    | Role, Esc and focus in the last three      |
| Reimbursement document preview, 2 copies | `reimbursement/components/DocumentPreviewModal.tsx:46` (8 files import it), `ProjectReimbursements.tsx:43`         | Dialog, or the Media Viewer          | Focus; uses layer 99999                    |
| Edit user (Metronic demo)                | `UserEditModal.tsx:15`                                                                                             | FormDialog, or remove the demo pages | Esc, focus                                 |
| Deduction component form                 | `DeductionMaster.tsx:611`                                                                                          | FormDialog                           | Role, Esc, focus                           |
| Clone deductions                         | `DeductionMaster.tsx:1252`                                                                                         | FormDialog                           | Role, Esc, focus                           |
| Restore a version                        | `modules/audit/ResetModal.tsx:52`                                                                                  | ConfirmDialog with a list inside     | Focus, name                                |
| Pick a colour                            | `AttendanceConfig/component/Appearance.tsx:325`                                                                    | The shared Color Picker popover      | Role, Esc, focus                           |
| Upload files                             | `leads/…/dms/components/UploadDropzone.tsx:52`                                                                     | FormDialog                           | Role, Esc, focus                           |
| Chart full screen                        | `leadAnalytics/RankedBarChart.tsx:258`                                                                             | Dialog                               | Focus                                      |
| Site report full screen                  | `meetings/SiteReportPanel.tsx:363`                                                                                 | Dialog                               | Esc, focus                                 |
| Profile photo view                       | `wizard/forms/ProfilePicture.tsx:190`                                                                              | Dialog                               | Role, Esc, focus                           |
| Phone menu "More"                        | `BottomNavMore.tsx:61`                                                                                             | Sheet, from the bottom               | Focus trap                                 |
| Phone quick actions                      | `BottomNavQuickActions.tsx:77`                                                                                     | Sheet, from the bottom               | Focus trap. Almost the same code as "More" |
| Notification panel                       | `NotificationPanel.tsx:78`                                                                                         | Leave: a popup, not a modal          | —                                          |
| Personal rules side menu, phones         | `PersonalRules.tsx:94`                                                                                             | Sheet, from the left                 | Role, Esc, focus                           |
| Data Table full screen                   | `src/ds/patterns/data-table.tsx:1469`                                                                              | Leave: part of the table             | —                                          |

**Looked at and left out**, because they are not modals: the floating work timer, save bars, toasts, the install prompt, map popups, and the loading cover in `QuickPayModal.tsx`.

### Browser dialogs (20 calls)

- `confirm()`, 2: `FolderTree.tsx:166` (delete a folder), `DelegationsTable.tsx:287` (cancel a delegation). Move to `confirmDialog()`.
- `alert()`, 18: `TeamForm.tsx` (8: lines 198, 237, 244, 301, 327, 334, 354, 436), `LeadWizardModal.tsx` (2: 1628, 2765), `LoanApplicationForm.tsx` (2: 90, 94), and one each in `CompanyConfigMain.tsx:238`, `TeamsSection.tsx:378`, `ManageTargetModal.tsx:111`, `ProjectConfigure.tsx:340`, `useContactConfig.ts:87`, `SalarySlipSection.tsx:222`. They are notices, not questions. Most are save errors and should be toasts; three are field errors and should sit under the field.

## 4. Dependency audit

| Library                                       | Where modals use it                                                                  | Other use in the app                                             | Draws modals, or only helps? | Modal use can go?  | Package can go?               |
| --------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------- | ---------------------------- | ------------------ | ----------------------------- |
| `@mui/material` 5.18                          | `Dialog`, `Drawer`, `SwipeableDrawer`: old kit and 9 direct usages                   | **About 320 files**: fields, tables, layout, theme               | Draws                        | Yes                | **No**                        |
| `@mui/icons-material`, `@mui/x-*`, Emotion    | Icons and date popups inside dialog bodies                                           | 48 files (icons, x, system)                                      | Helps                        | —                  | **No**                        |
| `react-bootstrap` 2.10                        | `Modal` in 2 files: `NotificationsBell.tsx` and the unused `UnsavedChangesModal.tsx` | 19 more files: Container, Table, Form, Dropdown, Card and others | Draws                        | Yes                | **No**, not from modals alone |
| `bootstrap` 5.3                               | `.modal-*` classes in `DeductionMaster.tsx` and `UserEditModal.tsx`                  | The grid, utilities and Metronic theme across the app            | Draws, in those two          | Yes                | **No**                        |
| `@base-ui/react` 1.9, `@animate-ui/react` 2.4 | Every kit dialog                                                                     | The whole kit                                                    | Draws                        | This is the target | Keep                          |
| `framer-motion`                               | Second `GlassDialog`, the two phone sheets, the upload overlay                       | About 40 files                                                   | Draws, in those              | Yes                | **No**                        |
| `cmdk` 1.1                                    | `CommandDialog` (0 usages)                                                           | Only `src/ds/ui/command.tsx`, which only Storybook uses          | Helps                        | Yes                | Only if Command is dropped    |
| Radix UI                                      | **None in our code**                                                                 | Comes in with `cmdk`, which depends on `@radix-ui/react-dialog`  | —                            | —                  | Leaves with `cmdk`            |
| `react-dom` `createPortal`                    | Some hand-built overlays                                                             | Part of React                                                    | Helps                        | Yes                | Keep                          |
| SweetAlert, vaul, Headless UI, react-modal    | **None**. SweetAlert is already gone                                                 | —                                                                | —                            | —                  | Already gone                  |

**What this means:** moving the modals removes MUI and Bootstrap from modals, not from the app. The packages can only go when their other uses are gone.

**Lint:** `wisetech/no-legacy-ui` stops new MUI and React-Bootstrap imports. It does **not** stop a new screen from importing the old `GlassDialog`, because that import comes from our own folder. ✅

## 5. Shared component analysis

### ConfirmDialog

**Good:** 7 variants (confirm, delete, discard, warning, info, success, error), each with its own icon, colour and button text. Centred, equal buttons, a ✕, 448px wide. It takes a custom icon, a third button, extra content (`children`), a formatted body, a required reason (up to 250 characters), a loading state, and knows how it was dismissed. A click outside does nothing, and it cannot be closed while loading.

**Good to know**

- **The screen closes it.** `onConfirm` does not close the dialog, so it stays open when saving fails. Pass `loading` while the request runs.
- **A dialog service question closes as soon as the user answers.** It has no loading state. Use the component in the screen when the dialog must wait for the request.
- **An optional reason has no prop.** `requireReason` is always required. For an optional one put a field in `children`, or use `input` in `showDialog()`; `use-meeting-actions.ts:61`, `ConfirmMeetingDeletion.tsx:47` and `DeductionMaster.tsx:2123` already do.
- **`usePromptDialog` still has one MUI text field** inside the dialog (3 gift screens).

### Kit FormDialog

**Good:** brand header, scrolling body, footer that stays in view, asks before discarding (Esc, ✕, Cancel and outside click), blocks closing while saving, 5 sizes, a row under the header (`subheader`), custom footer. It matches the Add Branch reference.

**Gaps**

- **`footerStart` is hidden on phones** (`hidden sm:block`). So on a phone nobody can **Delete** in the employee level dialog (`FormModal.tsx:156`) or use **Clear note** in the billing tracker (`TrackerActions.tsx:143`). `FormSchemaManager/index.tsx:318` only loses a hint. ⚠️
- **42 of the 112 usages have neither `formId` nor a custom footer.** Most only show details, which is right. Some hold a form with its own Save button, so they never ask before discarding: Loan Application (2), Record Payroll Payout, Modify Deductions, Modify Gross Distribution, and the Attendance settings dialogs. Separate task. All 60 usages with `formId` pass `hasUnsavedChanges`. ✅
- **`modal={false}` is only for a dialog that must stay open on a click outside.** 3 usages set it. MUI popups work without it (tried in a browser on 29 Dec).
- **No section menu any more.** `sections` was removed on 29 Dec. A form that long belongs in `FullscreenWizard`.

### Other kit parts

- `FullscreenWizard`: the right host for wizards. `FullscreenWizardModal` is a second name for it, kept for old calls.
- `Sheet` and `FilterSheet`: fine. 0 changes needed.
- `Drawer`: 229 lines, 0 usages. `DialogFooter showCloseButton`: 0 usages.
- **Tooltips, menus and selects** open above dialogs through `--z-popover`. ✅

### Old kit

| Component                                               | Keyboard and screen readers                                                                            | Loading / disabled  | Asks before discarding | Main problem                                                                                |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------- | ---------------------- | ------------------------------------------------------------------------------------------- |
| GlassDialog, MUI                                        | Good, from MUI                                                                                         | Left to each screen | Yes, automatic         | 397 lines: two surfaces, three presets, scroll detection, and header cloning to catch its ✕ |
| GlassDialog, Tailwind                                   | **Weak**: Esc works, but focus can leave the dialog and does not return afterwards, and it has no name | Left to each screen | No                     | Same name as the MUI one, different behaviour                                               |
| DrillDownDialog                                         | Works, but has no name for screen readers                                                              | —                   | —                      | Fixed layer 2100                                                                            |
| StatDetailModal                                         | Good, from the kit                                                                                     | —                   | —                      | Rebuilds FormDialog's shell to add search, sort and Back                                    |
| DeductionMaster, ApplyLeave, UploadDropzone and similar | **Missing** in most: see section 3                                                                     | Varies              | No                     | Not real dialogs for a keyboard or screen reader user                                       |

### Unused props and parts ✅

`showCloseButton` (DialogFooter), the `swalFireTitle` argument of `deleteConfirmation`, and four service functions with 0 calls: `removeConfirmation`, `showError`, `showSuccess`, `showWarning`.

## 6. Application usage inventory

270 usages in 212 files. Paths are shortened: `pages/` is `src/app/pages/`, `employee/` is `src/app/pages/employee/`, `modules/` is `src/app/modules/` (payroll, audit and document-editor are in `src/modules/`), and `components/` is `src/components/`.

**What "Move to" means:** `FormDialog (read-only)` is FormDialog without `formId`: a header with the ✕ and a body. "Dialog (stays)" means the plain kit Dialog is right, because the content is a viewer or an editor and a form shell would get in the way.

**Can they use the shared components?** Yes, all 99 that are left. None needs a new library. The "Keep / watch" column marks the ones that need care, usually for one of these reasons:

- **Old select popups** (MUI Autocomplete, MUI select, react-select, colour picker): they work inside the kit dialogs; move the field to the kit when you touch the screen.
- **Opens on top of another dialog**: check order and focus.
- **Large body** (over 300 lines): move the body into its own component first.

### Where the 99 old usages go

| Move to                       | Usages |
| ----------------------------- | ------ |
| FormDialog, with a form       | 64     |
| FormDialog, details only      | 11     |
| FullscreenWizard              | 8      |
| ConfirmDialog                 | 4      |
| Dialog, as a viewer or editor | 4      |
| Sheet                         | 4      |
| OptionPickerDialog            | 3      |
| FilterSheet                   | 1      |

Of the 171 already on Base UI, 154 are right as they are. The other 17 use a plain `Dialog` (11), `StatDetailModal` (2), an old `FilterSheet` wrapper (3) or `FormDialog` (1, `RejectModal`) where a shared pattern fits better.

The 12 confirmations that still have to move are spread over both groups: 4 in the 99, 5 in the 171, 1 hand-built overlay and 2 browser `confirm()` calls.

**Every usage is listed one by one in the appendix** at the end of this file: file, purpose, where it moves, and what to keep.

### Dialog service calls (469 in 155 files)

| Call                  | Calls | Files | Kind                                                    |
| --------------------- | ----- | ----- | ------------------------------------------------------- |
| `errorConfirmation`   | 176   | 73    | Notice                                                  |
| `successConfirmation` | 146   | 80    | Notice                                                  |
| `confirmDialog`       | 65    | 51    | Question                                                |
| `deleteConfirmation`  | 33    | 28    | Question                                                |
| `alertDialog`         | 24    | 10    | Notice                                                  |
| `showDialog`          | 8     | 7     | 6 questions, 1 text prompt, 1 notice                    |
| `confirmAndDelete`    | 7     | 1     | One shared question, asked through `deleteConfirmation` |
| `genericConfirmation` | 5     | 5     | Question                                                |
| `customConfirmation`  | 3     | 3     | Question, three answers                                 |
| `rejectConfirmation`  | 1     | 1     | Question                                                |
| `warningNotification` | 1     | 1     | Notice                                                  |

That makes 113 questions: 65 + 33 + 6 + 5 + 3 + 1. All calls show `ConfirmDialog`, so changing its look once changes them all. Every question is listed in appendix C.

## 7. Storybook audit

| Story page                                   | Shows                     | Stories | Finding                                                                                                          |
| -------------------------------------------- | ------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------- |
| Feedback & Overlays / Modal / Confirm Dialog | App ConfirmDialog         | 10      | Right: this is the dialog the app shows. It covers delete, discard, warning, notices, a third button and loading |
| … / Modal                                    | Kit Modal                 | 1       | Enough                                                                                                           |
| … / Form Dialog                              | Kit FormDialog            | 1       | Matches the Add Branch reference. Missing: asks before discarding, saving, details only                          |
| … / Share Dialog                             | Kit Modal                 | 6       | Good: one per real state                                                                                         |
| Feedback & Overlays / Sheet                  | Kit Sheet and FilterSheet | 7       | Good                                                                                                             |
| Patterns / Fullscreen Wizard                 | Kit FullscreenWizard      | 1       | Enough                                                                                                           |
| Navigation / Command                         | Command                   | 2       | Component is not used in the app                                                                                 |
| Screens / Approvals / Reject Modal           | `RejectModal`             | 3       | In use by the bulk bar. Update or remove the stories when it moves to ConfirmDialog (row 7)                      |
| Screens / Payroll / Employees Not Paid       | Kit FormDialog            | 2       | Good                                                                                                             |
| Components / Security PIN / Prompt           | Kit Dialog                | 1       | Good: covers the PIN over an open dialog                                                                         |
| Forms / Select / Icon Picker                 | Kit FormDialog            | 2       | Good                                                                                                             |
| —                                            | OptionPickerDialog        | 0       | **No story**                                                                                                     |

**Good to know**

- **Variants, a custom icon, a third button and extra content** all exist in `ConfirmDialog`.
- **Story copies:** `src/storybook/screens/organization/components` holds its own dialogs (branch, device, backfill, organization). They use the kit and the app `ConfirmDialog`, so they are fine as examples, but the real ones now exist in the app.
- **A story of something the app does not load:** `CompanyProfile.stories.tsx` draws `CompanyProfileDeck`, which still asks with the browser's `confirm()`.

**Docs that point the wrong way:** `ui/README.md`, `docs/DRY.md` and `docs/bootstrap-to-kit-migration.md` still tell developers to use `GlassDialog`, `ConfigureFormDialog` and `WtFormDialog` (which has 0 usages). `COMPONENT_USAGE.md` and `KitMap.mdx` are right.

## 8. Code cleaning opportunities

### Bugs found on the way (not fixed)

| Bug                                                                                                                                                                                                                                       | Where                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| **Wrong question.** Adding off-Saturdays asks "Are you sure you want to delete this record? This action cannot be undone." The list of dates and clashes is never shown before the user agrees ✅                                         | `PublicHolidayListTwo.tsx:184`                          |
| **A question as the success message.** After deleting, the success dialog repeats the question, for example "Are you sure you want to delete this holiday?" ✅                                                                            | `PublicHolidayListTwo.tsx:247`, `RenameHoliday.tsx:198` |
| **The button reads "Are you sure ?"** because the text is passed as the button label ✅                                                                                                                                                   | `LevelHandlers.ts:82`                                   |
| **The name of the item is never shown** in the delete question ✅                                                                                                                                                                         | `TasksConfigure.tsx:228`, `:277`                        |
| **Success before the delete.** 24 of 33 `deleteConfirmation` calls say "deleted" before the request is sent, so a failed delete still looks done. `confirmAndDelete` in `src/utils/configDelete.ts` already does it in the right order ✅ | 24 calls                                                |
| **Deleting or renaming a folder does nothing** ✅ (found 1 Jan)                                                                                                                                                                           | `FolderTree.tsx:166`, `DmsContext.tsx`                  |
| **Delete and Clear note cannot be reached on phones** (`footerStart` is hidden) ⚠️                                                                                                                                                        | `FormModal.tsx:156`, `TrackerActions.tsx:143`           |
| **Questions can open behind a chart drill-down**: see section 10 ⚠️                                                                                                                                                                       | `DrillDownDialog.tsx`, `tokens.css`                     |

### Same name, two components

| Name                        | One                             | Two                                            |
| --------------------------- | ------------------------------- | ---------------------------------------------- |
| `GlassDialog`               | `ui/glass.tsx` (MUI)            | `ui/tw/Glass.tsx` (framer-motion)              |
| `OptionPickerDialog`        | Kit                             | `ui/pickers.tsx` (MUI)                         |
| `FilterSheet`               | Kit                             | `ui/FilterSheet.tsx` (renames props)           |
| `EncashTransferLeavesModal` | `EncashTransferLeavesModal.tsx` | `ConvertLeavesModal.tsx` exports the same name |
| `DocumentPreviewModal`      | `reimbursement/components`      | A local copy in `ProjectReimbursements.tsx`    |

### The same dialog built several times

| Dialog                         | Copies | Where                                                                                                                                                                   |
| ------------------------------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Approval Status                | 5      | `PendingRequestsTable.tsx:1015`, `AllLeaveRequest.tsx:576`, `OpenAttendanceRequests.tsx:566`, `Leaves.tsx:324`, `Graphs.tsx:2372`                                       |
| Apply Leave background         | 5      | See section 3                                                                                                                                                           |
| Reject or revoke with a reason | 5      | `PendingRequestsTable.tsx:1048`, `LeaveManagementRequests.tsx:379`, `RejectModal.tsx:59`, `RejectReasonModal`, and `AllLeaveRequest.tsx:617` (already on ConfirmDialog) |
| Add / edit holiday             | 6      | `PublicHoliday.tsx`, `PublicHolidayListTwo.tsx` (2), `RenameHoliday.tsx` (2), `CustomCalendar.tsx:275`                                                                  |
| Choose visible cards           | 4      | `CustomizeDashboard`, `ChartVisibilityModal`, `CompanyChartSettingsModal`, `ChartVisibilityDialog` (not used)                                                           |
| Skip / custom loan installment | 3      | `PaymentChangeRequest.tsx:239`, `LoanDetails.tsx:526`, `Monthly.tsx:337`                                                                                                |
| Hand-built delete question     | 3      | `GalleryDialogs.tsx:118`, `CompanyCatalogue.tsx:459`, `SandwhichLeave.tsx:876`                                                                                          |
| Loan Application               | 2      | `PendingLoanTable.tsx:148`, `PersonalLoan.tsx:333`                                                                                                                      |
| Create / edit department       | 2      | `Departments.tsx:241`, `DepartmentConfigureForm.tsx:139`                                                                                                                |
| Phone bottom sheet             | 2      | `BottomNavMore.tsx`, `BottomNavQuickActions.tsx`                                                                                                                        |

### The same job done several ways

- **Asking "Discard unsaved changes?": 5 ways, one look.** FormDialog `hasUnsavedChanges`, GlassDialog's automatic check, the page-leave check in `UnsavedChangesProvider`, `useUnsavedChangesGuard` and `useDiscardConfirm` (8 files). All draw `ConfirmDialog`. Keep FormDialog `hasUnsavedChanges`, the page-leave check, and one hook for wizards; the rest goes with the old shells.
- **Asking "Are you sure?": use two ways.** `ConfirmDialog` in a screen, and the dialog service from code. Three others still exist: `useConfirmDialog` (5 gift screens) and `usePromptDialog` (3) already draw `ConfirmDialog` and can stay until those screens are touched; the browser's own `confirm()` (2) has to go.

### Not used, safe to remove after one last check ✅

| Item                                                                                                                                                                           | Why                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `WtFormDialog`, `UnsavedChangesModal`                                                                                                                                          | 0 usages; the second is only used by a test                                                                               |
| `ChartVisibilityDialog` in `ChartVisibilitySettings.tsx`                                                                                                                       | Exported, never rendered                                                                                                  |
| `ConvertToClientProject.tsx` (794 lines, MUI Modal), `SubServiceModal`, `FullScreenChartModal`, `DeliverableFormDialog`, `masters/EmployeeTypes.tsx`, `PdfLoader`, `PdfViewer` | Nothing imports them                                                                                                      |
| `DomainApprovalQueue` with `AttendanceApprovals`, `LeaveApprovals`, `OtherApprovals`, `ReimbursementApprovals`, `TaskApprovals`                                                | The app does not load them. They are the only users of the progress steps in `RejectModal`; **keep `RejectModal` itself** |
| `CompanyProfileDeck`, `ItemPicker`, `ProjectPicker` in `modules/company-profile`                                                                                               | Only a story loads them; the live page is `CompanyProfilePage`                                                            |
| `HRPendingAttendanceRequests`, `HRPendingLeaveRequests`, `OpenLeaveRequests`                                                                                                   | The app does not load them                                                                                                |
| `TaskDetails` with `TaskTimesheet`, `ProjectTimeSheets`                                                                                                                        | `TaskDetails` is declared in `PrivateRoutes.tsx:81`, but no route shows it                                                |
| `masters/OrganizationConfigure`, `ProjectPointsConfigSection`, `ProjectPointsConfigModal`, `NavSectionDialog`                                                                  | The app does not load them                                                                                                |
| `AddonLeavesAllowanceCard`, `LeaveTypesBalance`, `LeavePolicy`                                                                                                                 | Never rendered; the dialogs with similar names are in use                                                                 |
| Kit `Drawer`, `CommandDialog`                                                                                                                                                  | 0 app usages. Command keeps a Storybook screen working: decide with that screen                                           |
| `removeConfirmation`, `showError`, `showSuccess`, `showWarning`                                                                                                                | 0 calls                                                                                                                   |
| `showCloseButton` on DialogFooter, `swalFireTitle`                                                                                                                             | No effect or never passed                                                                                                 |

### CSS with nothing left to style ✅

- `src/main.css`: `.modal-overlay`, `.modal-dropdown`, `.modal-dropdown-list`, `.modal-submit-button`, `.modal-delete-button`, `.announcement-detail-modal`, `.no-header-border`.
- `_metronic/assets/sass/_init.scss`: `.full-width-modal`, `.attendance-modal .modal-dialog` (the class is still on Mark Attendance, but there is no `.modal-dialog` inside it any more).
- `wizard/steps/Step2.css`: the `.full-width-modal` rules.
- `forms/shared/Workspace.css`: the `.modal-dialog`, `.modal-content` and `.modal-body` rules under `.lead-wizard-modal` and `.wt-wizard-modal`. Keep the rules for the two outer classes: the wizards use them.

## 9. Features to preserve

| Feature                                                                     | Where it is today                                    | In the kit?                                       |
| --------------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------- |
| Ask before discarding, on every way of closing                              | GlassDialog (automatic), FormDialog                  | Yes, but the screen must pass `hasUnsavedChanges` |
| Stay open and allow a retry when saving fails                               | ConfirmDialog in a screen                            | Yes: the screen decides when it closes            |
| Cannot close while saving                                                   | Several                                              | Yes                                               |
| Session countdown that updates while open; Esc and Sign out differ          | `IdleLogoutGuard.tsx:249`                            | Yes: `children` and `onDismiss`                   |
| Three answers, for example lead revision, update only, cancel               | `customConfirmation`                                 | Yes: `secondaryAction`                            |
| Move records to another option before deleting; show why the server refused | `DeleteConfirmationModal`                            | Yes: a select in `children`                       |
| Type a short text to answer                                                 | `usePromptDialog`, 3 gift screens                    | Yes: a field in `children`                        |
| Search, sort and Back in a details dialog                                   | `StatDetailModal`                                    | Partly: `subheader` can hold them; no Back button |
| Pick one card from a grid                                                   | `ImportModeSelector`, `SelectLeadOrganizationDialog` | No: kit picker has rows only                      |
| Opens above a full-screen chart                                             | `DrillDownDialog`                                    | No: see section 10                                |
| Popups of old fields still work inside a dialog                             | GlassDialog `disableEnforceFocus`                    | Yes, nothing extra needed                         |
| Security PIN opens over any dialog and takes focus                          | `SecurityPinHost`                                    | Yes, tested by a story                            |
| Full screen on phones                                                       | GlassDialog default                                  | No: FormDialog leaves a 16px edge (visual change) |
| Section menu with error dots                                                | `LeavePolicyModal`, `SandwhichLeave`                 | No: use `FullscreenWizard`                        |
| Draft and resume, asks before leaving                                       | Employee, candidate and job wizards                  | Host yes; the question stays in the wizard        |
| Map, photo crop, PDF pages, print and share                                 | Mark Attendance, Photo Editor, previews              | Yes: any content fits in `Dialog`                 |

## 10. Risks and migration considerations

1. **Dialogs behind dialogs** ⚠️. Chart drill-downs sit at 2100, dialog service questions at 2000 and forms at 1300. In the contacts drill-down, if the user turns on the Actions column, Edit and Delete open behind it. Any error notice does too, and so does the "Session Expiring" countdown (2000), so a user could be signed out without seeing it. The cause is the full-screen chart, drawn by hand at 2000. Make that chart a kit Dialog first, then the drill-down can use the normal layer. **Try this in a browser before planning around it.**
2. **Old popups inside new dialogs.** Tried 29 Dec: MUI menus and pickers work inside the kit dialogs, so this no longer blocks a move.
3. **Lost discard question.** GlassDialog asks automatically; FormDialog only when the screen passes `hasUnsavedChanges`. Every move must add it, or users lose typed work silently.
4. **Visual changes to approve.** Widths differ: MUI `xs` 444px → `sm` 448px, `sm` 600px → `default` 576px, `md` 900px → `lg` 768px or `xl` 1024px, `lg` 1200px → `2xl` 1280px. `xl` (1536px, two import wizards) has no match. Phones lose the full-screen layout.
5. **Code that looks for MUI or Bootstrap by class.** `notifications.css` hides the floating notifications under MUI and Bootstrap modals, but not under kit dialogs. `useScrollLockGuard.ts` already knows all three and can be simplified at the end.
6. **Shared dropdown inputs.** `CommonModal` opens from every `DropdownInput`, inside a parent Formik form. Its Save must not submit the parent form.
7. **Large bodies.** `ConvertLeavesModal` (565 lines), `TaskFormDialog` (506), `LeavePolicyModal` (390), `EncashTransferLeavesModal` (348), `LeadBulkImport` (347) and `NewTimeLogForm` (308) hold the whole form inside the dialog. Moving them is a real change, not a swap.
8. **Payroll table.** `MonthlySalary.tsx:780` shows a whole page inside a dialog, and that page opens dialogs of its own. Leave it until late.
9. **Do not uninstall anything** as part of this work: see section 4.

## 11. Final recommendations

### Decisions needed

1. **Which look should ConfirmDialog have?** Decided 29 Dec 2026 and done 31 Dec: the app `ConfirmDialog` (centred, two equal buttons, ✕). It is the only one.
2. **May phones lose the full-screen layout?** Recommended: yes, FormDialog's size is already what 112 dialogs use.
3. **May picking one option be a dialog?** `KitMap.mdx` says "a single value is never a dialog", but the kit has `OptionPickerDialog` and 4 places use one. Recommended: allow it for a choice that starts a flow, and use a select everywhere else.
4. **Are the Metronic demo pages still needed?** `UserEditModal` belongs to `/apps/user-management`. If not, remove them instead of migrating.
5. **Folder delete and rename in the lead files: make them work, or hide them?** Recommended: hide both until they work.
6. **Revoke leave and "mark yourself absent": is the reason optional or required?** Recommended: required for revoke, as the other revoke screen already does; optional for absent.
7. **Is 250 characters enough for a rejection reason?** Recommended: yes, the limit is already in use elsewhere.

### Order of work

1. **Prepare the kit.** Done: ConfirmDialog look, `icon` prop, stories. Left: show `footerStart` on phones, and block new imports of the old dialogs with the existing lint rule.
2. **Fix the bugs in section 8**, starting with the off-Saturdays question. They do not depend on the migration.
3. **Confirms.** 158 of 175 done. The 12 left and their order are in "Confirmation dialogs" at the top. Then delete `DeleteConfirmationModal`, `RejectModal` and `ResetModal`.
4. **Small forms.** ConfigureFormDialog (9) and CommonModal (2) first: 11 screens with one simple shape.
5. **GlassDialog, one module at a time** (56 + 10, and the one in `MasterListSection`), with the 7 raw MUI dialogs of the same module. Merge the copies in section 8 as they come up. Large bodies last.
6. **Wizards, side panels, drill-downs.** WtWizardDialog (4), the 4 old drawers, the notifications panel, then the full-screen chart and DrillDownDialog together.
7. **Hand-built overlays**, starting with the five Apply Leave copies.
8. **Clean up.** Delete the 15 old components, the unused files and the CSS in section 8, and update the three outdated docs.

Each step can ship on its own.

## 12. Proposed architecture

```
Base UI (through Animate UI)
  └─ src/ds/ui            Dialog · Sheet                        the two bases
       └─ src/ds/patterns
            Modal               the shared shell: header, sizes, footer
            FormDialog          a form or details
            FullscreenWizard    a long, multi-step form
            FilterSheet         table filters
            OptionPickerDialog  one choice that starts a flow
  └─ src/components/common/modal
            ConfirmDialog       a question or a notice, built on Modal
  └─ dialog service       confirmDialog() and friends → ConfirmDialog
```

| I need to…                                       | Use                                                                           |
| ------------------------------------------------ | ----------------------------------------------------------------------------- |
| Ask yes or no, delete, discard, or show a result | `ConfirmDialog`, or `confirmDialog()` from code                               |
| Ask for a reason with the answer                 | `ConfirmDialog` with `requireReason`; a field in `children` if it is optional |
| Create or edit something                         | `FormDialog` with `formId` and `hasUnsavedChanges`                            |
| Show details                                     | `FormDialog` without `formId`                                                 |
| Do several steps, or a long form                 | `FullscreenWizard`                                                            |
| Show filters, history or a side panel            | `FilterSheet` or `Sheet`                                                      |
| Show a photo, a PDF or an editor                 | `Dialog`                                                                      |
| Say that something was saved                     | A toast, not a dialog                                                         |

**Changes the kit needs: two, both small.** `footerStart` on phones, and a grid layout for OptionPickerDialog (only if decision 3 keeps it). No new component, no new package.

**Rules that keep it one system**

1. No MUI, Bootstrap, Radix or hand-built backgrounds for a modal.
2. No module-specific modal shells. A module gives the content, the kit gives the shell.
3. Layers come from the tokens, never from a number in a screen.
4. Every form in a dialog passes `hasUnsavedChanges`.

## Not checked

- Nothing was opened in a browser on 1 Jan. Items marked ⚠️ come from reading the code.
- Dialogs were counted where the code writes them, not how often users see them.
- The bodies of large dialogs were read for structure, not line by line.
- No tests, build or Storybook run: nothing in the app changed.

## History

- **28 Dec 2026.** First audit: 269 usages in 211 files, 161 of them (60%) on Base UI. Two confirm dialogs with two looks: one on MUI, one in the kit.
- **29 Dec.** `ConfirmDialog` and `ConfirmDiscardDialog` left MUI and moved to `src/components/common/modal` and the new kit shell `Modal`. `FormDialog` is built on `Modal` too. Its prop `dirty` became `hasUnsavedChanges`; `tone`, `cancelLabel` and `sections` were removed. A read-only `FormDialog` has no Close button, only the ✕. Seven forms that did not ask before discarding now do. Decided: the app `ConfirmDialog` is the one confirm dialog.
- **30 Dec.** `ShareDialog` moved from the plain `Dialog` to `Modal`.
- **31 Dec.** The dialog service, 12 screens and the Storybook organization screens moved to the app `ConfirmDialog`. The kit `ConfirmDialog` and `AlertDialog` were deleted. Service dialogs are centred, have a ✕, and stay open on a click outside. `danger` is gone from `showDialog`: use `variant: 'delete'`.
- **1 Jan 2027.** Full recheck of every confirmation. The totals, line numbers and lists on this page were corrected, and appendix C was added. 270 usages, because the 28 Dec count held one dialog that is never drawn and the bulk bar in My Approvals added two.

## Appendix: every usage

Paths are shortened as in section 6. Sizes in "Move to" are suggestions.

### A. Still on MUI, React-Bootstrap or framer-motion (99)

#### GlassDialog, MUI version (56)

| File                                                                            | What it is for                              | Move to                       | Keep / watch                                                                                            |
| ------------------------------------------------------------------------------- | ------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------- |
| `modules/common/components/attendance/AttendanceCorrectionDialog.tsx:54`        | Raise or edit an attendance correction      | FormDialog                    | Focus trap is switched off today; body is a shared form. Old select popups                              |
| `modules/common/components/MultiSelectWithInlineCreate.tsx:284`                 | Add a new option while filling a form       | FormDialog                    | Opens on top of another dialog (z 1600). Old select popups                                              |
| `modules/faqs/FaqEditorDialog.tsx:66`                                           | Add or edit a question                      | FormDialog                    | —                                                                                                       |
| `modules/faqs/FaqSectionManagerDialog.tsx:153`                                  | Manage and reorder FAQ sections             | FormDialog                    | Drag to reorder; list and edit form in one dialog                                                       |
| `pages/company/announcement/AnnouncementFormDialog.tsx:280`                     | Create or edit an announcement              | FormDialog                    | Poster upload and preview, date fields. MUI Autocomplete popup                                          |
| `pages/company/Departments.tsx:241`                                             | Create or edit a department                 | FormDialog                    | Formik form                                                                                             |
| `pages/company/PublicHoliday.tsx:571`                                           | Add a holiday                               | FormDialog                    | Body is the shared Holiday form                                                                         |
| `pages/company/settings/DeductionRules.tsx:264`                                 | Break deduction rules                       | FormDialog                    | Drag to reorder. MUI select popups                                                                      |
| `pages/company/settings/RolesAndPermissions.tsx:480`                            | Create a role                               | FormDialog                    | Body is AddNewRole                                                                                      |
| `pages/company/settings/SandwhichLeave.tsx:311`                                 | Add or edit a sandwich rule                 | FullscreenWizard              | Opens inside the rules dialog. Old select popups                                                        |
| `pages/company/settings/SandwhichLeave.tsx:519`                                 | Rule audit history                          | FormDialog (read-only)        | Opens inside the rules dialog                                                                           |
| `pages/company/settings/SandwhichLeave.tsx:730`                                 | Sandwich leave rules workspace              | FormDialog `2xl`              | Hosts three other dialogs; injects its own style tag                                                    |
| `pages/company/settings/SandwhichLeave.tsx:876`                                 | Delete a rule                               | ConfirmDialog `delete`        | Hand-built delete question                                                                              |
| `pages/dashboard/CustomizeDashboard.tsx:52`                                     | Choose dashboard cards                      | FormDialog                    | One of 4 card-visibility dialogs                                                                        |
| `pages/dashboard/PendingRequestsTable.tsx:1015`                                 | Approval status                             | FormDialog (read-only)        | One of 5 copies                                                                                         |
| `pages/dashboard/PendingRequestsTable.tsx:1048`                                 | Reject a request with a reason              | ConfirmDialog `requireReason` | Reason field, loading                                                                                   |
| `pages/dashboard/Todo.tsx:412`                                                  | Add a to-do                                 | FormDialog                    | Formik form. Same fields as the edit dialog                                                             |
| `pages/dashboard/Todo.tsx:475`                                                  | Edit a to-do                                | FormDialog                    | Merge with the add dialog                                                                               |
| `employee/attendance/AttendanceConfig/component/AddonLeavesModal.tsx:149`       | Add-on leave allowance                      | FormDialog                    | Inline editable table                                                                                   |
| `employee/attendance/AttendanceConfig/component/LeavePolicyModal.tsx:291`       | Leave auto-allocation policy                | FullscreenWizard              | 390 lines, 10 fields, live totals; the old visual benchmark                                             |
| `employee/attendance/AttendanceConfig/component/LeaveTypesBalanceModal.tsx:181` | Leave types and balance                     | FormDialog                    | Inline editable table, 264 lines                                                                        |
| `employee/calendar/views/PublicHolidayListTwo.tsx:1219`                         | Edit a holiday                              | FormDialog                    | Same form as Add                                                                                        |
| `employee/calendar/views/PublicHolidayListTwo.tsx:1239`                         | Add a holiday                               | FormDialog                    | Merge with Edit                                                                                         |
| `employee/calendar/views/RenameHoliday.tsx:570`                                 | Edit a holiday                              | FormDialog                    | Same form as Add                                                                                        |
| `employee/calendar/views/RenameHoliday.tsx:607`                                 | Add a holiday                               | FormDialog                    | Merge with Edit                                                                                         |
| `employee/companies/companies/components/CompaniesRating.tsx:216`               | Rate a company                              | FormDialog `sm`               | MUI star Rating                                                                                         |
| `employee/companies/companies/components/LeadReferralAnalytics.tsx:653`         | Referrers behind one bar                    | FormDialog (read-only)        | —                                                                                                       |
| `employee/companies/contacts/components/GoogleContactsImportDialog.tsx:577`     | Import Google contacts                      | FormDialog `footer`           | Steps, progress bar, connection errors, search                                                          |
| `employee/company-profile/PickerDialog.tsx:153`                                 | Pick items for the company profile          | FormDialog `footer`           | Search, multi-pick, order                                                                               |
| `employee/components/AccessTabsDialog.tsx:90`                                   | Choose which tabs a person can open         | FormDialog `sm`               | —                                                                                                       |
| `employee/components/birthdaycard/BirthdayCardDialog.tsx:195`                   | Preview, download and share a birthday card | Dialog + BrandHeader          | Picture preview, download, WhatsApp share                                                               |
| `employee/components/DepartmentConfigureForm.tsx:139`                           | Create or edit a department                 | FormDialog                    | Second department dialog; see `Departments.tsx`                                                         |
| `employee/components/idcard/EmployeeIdCardDialog.tsx:143`                       | Preview, download and share an ID card      | Dialog + BrandHeader          | Picture preview, download, WhatsApp share                                                               |
| `employee/courtesy-desk/components/DriveCreate.tsx:218`                         | New gift run                                | FormDialog                    | Opens a second dialog to pick people. MUI select popups                                                 |
| `employee/courtesy-desk/components/DriveCreate.tsx:399`                         | Pick individual people                      | FormDialog `lg`               | Opens inside New gift run                                                                               |
| `employee/courtesy-desk/components/DriveCreate.tsx:562`                         | Edit a gift run                             | FormDialog                    | Asks to confirm before saving. MUI select popups                                                        |
| `employee/courtesy-desk/components/DriveDetail.tsx:1651`                        | Add people to a gift run                    | FormDialog `lg`               | PersonPicker                                                                                            |
| `employee/courtesy-desk/components/GiftConfigOptionModal.tsx:82`                | Create or edit a gift option                | FormDialog `sm`               | Colour picker popup                                                                                     |
| `employee/courtesy-desk/components/PeopleGroupUpdateView.tsx:314`               | Add people to a group                       | FormDialog `lg`               | PersonPicker                                                                                            |
| `employee/documents/components/DocumentPreviewDialog.tsx:63`                    | Preview a document                          | Dialog + BrandHeader          | One of 3 document previews; Media Viewer may cover it                                                   |
| `employee/entity/detail/sections/DeliverablesSection.tsx:262`                   | Add a stage                                 | FormDialog `sm`               | —                                                                                                       |
| `employee/entity/detail/sections/DeliverablesSection.tsx:304`                   | Add a deliverable                           | FormDialog `sm`               | TaskPathSelect popup                                                                                    |
| `employee/leads/configuration/components/StageDeliverableList.tsx:294`          | Create or edit a deliverable                | FormDialog `sm`               | TaskPathSelect popup                                                                                    |
| `employee/leads/lead/LeadBulkImport.tsx:325`                                    | Import leads from CSV                       | FullscreenWizard              | Stepper, wide table (1536px), upload                                                                    |
| `employee/leads/lead/LeadNoteDialog.tsx:265`                                    | Lead reminder                               | FormDialog `sm`               | Colour picker popup                                                                                     |
| `employee/leads/lead/legacy-migration/LegacyMigrationWizard.tsx:222`            | Bring in old leads                          | FullscreenWizard              | Stepper, wide match table, saved runs                                                                   |
| `employee/MeetingDialog.tsx:88`                                                 | Create or edit a meeting or site visit      | FormDialog                    | First step is a chooser; size changes per step; focus trap off for react-select; asks before discarding |
| `employee/recruitment/RecruitmentSearchDialog.tsx:59`                           | Search candidates                           | FormDialog `footer={null}`    | Search box and result list                                                                              |
| `employee/tasks/components/BoardBackgroundDialog.tsx:209`                       | Task board background                       | FormDialog                    | Live preview, upload, sliders, colour picker                                                            |
| `employee/tasks/components/NotifyOnWhatsAppDialog.tsx:112`                      | Send a WhatsApp note                        | FormDialog `sm`               | Opens WhatsApp                                                                                          |
| `employee/tasks/components/ProjectTeamDialog.tsx:238`                           | Manage a project team                       | FormDialog                    | Search, add and remove in place                                                                         |
| `employee/tasks/components/TaskFormDialog.tsx:612`                              | Create a task or schedule a meeting         | FormDialog                    | 506 lines; choose step, then task or meeting form; MUI Autocomplete                                     |
| `employee/timesheet/components/TimeLogDetailDialog.tsx:149`                     | Time log details                            | FormDialog (read-only)        | —                                                                                                       |
| `employee/timesheet/employeetimesheet/component/NewTimeLogForm.tsx:589`         | Add or edit a time log                      | FormDialog                    | Formik, automatic duration, overlap block, attachments; MUI Autocomplete                                |
| `employee/wizard/forms/PhotoEditorModal.tsx:423`                                | Crop and adjust a photo                     | Dialog + BrandHeader          | react-easy-crop needs its size after the open animation                                                 |
| `pages/my-team/Approvals/domains/GenericDetail.tsx:52`                          | Request details in My Approvals             | FormDialog (read-only)        | —                                                                                                       |

#### GlassDialog, Tailwind version (10)

| File                                                                             | What it is for                       | Move to                        | Keep / watch                                                           |
| -------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------ | ---------------------------------------------------------------------- |
| `modules/common/components/AssignToProjectsDialog.tsx:165`                       | Add a person to projects             | FormDialog `footer`            | Fixed search, scrolling list, progress while saving                    |
| `modules/common/components/EmployeeSelectionDialog.tsx:106`                      | Pick employees                       | FormDialog `footer`            | KitMap says: use Person Picker instead                                 |
| `modules/common/components/ManagerHandoverDialog.tsx:154`                        | Choose who takes over from a manager | FormDialog                     | WtSelect popups                                                        |
| `employee/attendance/admin/views/overview/AllLeaveRequest.tsx:576`               | Approval status                      | FormDialog (read-only)         | One of 5 copies                                                        |
| `employee/attendance/admin/views/overview/LeaveManagementRequests.tsx:379`       | Revoke leave with a reason           | ConfirmDialog, optional reason | Same job as `AllLeaveRequest.tsx:617`                                  |
| `employee/attendance/admin/views/overview/OpenAttendanceRequests.tsx:566`        | Approval status                      | FormDialog (read-only)         | One of 5 copies                                                        |
| `employee/attendance/personal/views/information/Rules.tsx:239`                   | Edit attendance and leave rules      | FormDialog `sm`                | Formik form                                                            |
| `employee/attendance/personal/views/my-leaves/ConvertLeavesModal.tsx:343`        | Convert leaves (encash or transfer)  | FormDialog `footer`            | 565 lines; own header and steps; exports the same name as the next one |
| `employee/attendance/personal/views/my-leaves/EncashTransferLeavesModal.tsx:148` | Encash or transfer leaves            | FormDialog `footer`            | 348 lines; own header                                                  |
| `employee/attendance/personal/views/my-leaves/Leaves.tsx:324`                    | Approval status                      | FormDialog (read-only)         | One of 5 copies                                                        |

#### ConfigureFormDialog and CommonModal (11)

| File                                                                 | Built with          | What it is for                   | Move to         | Keep / watch                                               |
| -------------------------------------------------------------------- | ------------------- | -------------------------------- | --------------- | ---------------------------------------------------------- |
| `modules/common/inputs/DropdownInput.tsx:224`                        | CommonModal         | Add a dropdown option            | FormDialog `sm` | Used by every `DropdownInput`; Formik inside a parent form |
| `modules/common/inputs/LocationDropdown.tsx:83`                      | CommonModal         | Add a location                   | FormDialog `sm` | Same                                                       |
| `pages/company/masters/components/OrganizationConfigureForm.tsx:125` | ConfigureFormDialog | New / Edit (any type passed in)  | FormDialog `sm` | Formik form. Colour pickers where the type has a colour    |
| `employee/calendar/views/WeekendsAndWorkingDays.tsx:267`             | ConfigureFormDialog | Customize Weekend Days           | FormDialog `sm` | —                                                          |
| `employee/components/EmployeeConfigureForm.tsx:146`                  | ConfigureFormDialog | New / Edit (any type passed in)  | FormDialog `sm` | Formik form. Colour pickers where the type has a colour    |
| `employee/components/JobProfileConfigureForm.tsx:145`                | ConfigureFormDialog | New / Edit Job Profile           | FormDialog `sm` | Formik form. Colour pickers where the type has a colour    |
| `employee/components/OnboardingDocConfigureForm.tsx:108`             | ConfigureFormDialog | New / Edit Onboarding Document   | FormDialog `sm` | Formik form. Colour pickers where the type has a colour    |
| `employee/components/QualificationConfigureForm.tsx:81`              | ConfigureFormDialog | New / Edit Qualification         | FormDialog `sm` | Formik form. Colour pickers where the type has a colour    |
| `employee/components/SourceOfHireConfigureForm.tsx:93`               | ConfigureFormDialog | New / Edit Source Of Hire        | FormDialog `sm` | Formik form. Colour pickers where the type has a colour    |
| `employee/components/WorkingTypeConfigureForm.tsx:93`                | ConfigureFormDialog | New / Edit Working Location Type | FormDialog `sm` | Formik form. Colour pickers where the type has a colour    |
| `employee/leads/configuration/components/LeadsConfigForm.tsx:162`    | ConfigureFormDialog | New / Edit (any type passed in)  | FormDialog `sm` | Formik form. Colour pickers where the type has a colour    |

#### DeleteConfirmationModal (1)

| File                                 | Built with              | What it is for                  | Move to                | Keep / watch                                                              |
| ------------------------------------ | ----------------------- | ------------------------------- | ---------------------- | ------------------------------------------------------------------------- |
| `hooks/useDeleteConfirmation.tsx:84` | DeleteConfirmationModal | Delete an option that is in use | ConfirmDialog + select | Moves records to another option before deleting; shows the server refusal |

#### Raw MUI Dialog and Drawer, React-Bootstrap Modal (10)

| File                                                                        | Built with | What it is for                       | Move to                | Keep / watch                                                                                |
| --------------------------------------------------------------------------- | ---------- | ------------------------------------ | ---------------------- | ------------------------------------------------------------------------------------------- |
| `_metronic/layout/components/NotificationsBell.tsx:151`                     | RB Modal   | Notifications side panel             | Sheet                  | Slides from the side; Clear all; a second notifications UI exists (`NotificationPanel.tsx`) |
| `employee/attendance/personal/views/overview/MarkAttendance.tsx:1025`       | MUI Dialog | Check in on a map                    | FormDialog `footer`    | Google map; own header; dead `attendance-modal` class                                       |
| `employee/increment/components/IncrementDetailDialog.tsx:27`                | MUI Dialog | Increment details                    | FormDialog (read-only) | —                                                                                           |
| `employee/MeetingAttendeesDialog.tsx:210`                                   | MUI Dialog | Record meeting attendance            | FormDialog `sm`        | —                                                                                           |
| `employee/MeetingRemindersDialog.tsx:206`                                   | MUI Dialog | Meeting reminders                    | FormDialog `sm`        | —                                                                                           |
| `employee/meetings/tabs/MeetingsConfigureTab.tsx:472`                       | MUI Dialog | Add or edit a meeting option         | FormDialog `sm`        | —                                                                                           |
| `employee/meetings/tabs/MeetingsConfigureTab.tsx:517`                       | MUI Dialog | Add or edit a meeting option         | FormDialog `sm`        | —                                                                                           |
| `employee/salary/admin/MonthlySalary.tsx:780`                               | MUI Dialog | Open one salary in the payroll table | FormDialog `2xl`       | Hosts the whole SalaryView, which opens dialogs of its own; z 1040; focus trap off          |
| `employee/salary/admin/views/salary-configuration/DeductionMaster.tsx:1357` | MUI Drawer | Deduction change history             | Sheet                  | 278 lines of list rendering                                                                 |
| `employee/tasks/components/TaskFilterDrawer.tsx:125`                        | MUI Drawer | Filter tasks                         | FilterSheet (kit)      | 15 menu items across selects                                                                |

#### WtWizardDialog, OptionPickerDialog, DrillDownDialog, WtSheet, ShadcnDrawer (11)

| File                                                                      | Built with               | What it is for                       | Move to                      | Keep / watch                                                  |
| ------------------------------------------------------------------------- | ------------------------ | ------------------------------------ | ---------------------------- | ------------------------------------------------------------- |
| `employee/companies/companyOverview/components/CompanyDialogModal.tsx:36` | DrillDownDialog          | Companies or contacts behind a chart | FormDialog (read-only) `xl`  | Opens over a fullscreen chart (z 2100)                        |
| `employee/courtesy-desk/components/GroupActivityLog.tsx:139`              | WtSheet                  | Gift activity history                | Sheet                        | —                                                             |
| `employee/leads/lead/LeadActionPicker.tsx:61`                             | OptionPickerDialog (MUI) | Choose what to add to a lead         | OptionPickerDialog (kit)     | Picks on click, no OK button                                  |
| `employee/leads/lead/legacy-migration/ImportModeSelector.tsx:71`          | OptionPickerDialog (MUI) | Choose an import type                | OptionPickerDialog (kit)     | Grid of cards with an extra select; kit version has rows only |
| `employee/leads/lead/SelectLeadOrganizationDialog.tsx:119`                | OptionPickerDialog (MUI) | Choose the company for a new lead    | OptionPickerDialog (kit)     | Grid of cards; loading state                                  |
| `employee/leads/overview/components/ChartDialogModal.tsx:90`              | DrillDownDialog          | Leads or projects behind a chart     | FormDialog (read-only) `2xl` | Opens over a fullscreen chart (z 2100); used in 10 files      |
| `employee/recruitment/CandidateWizardHost.tsx:387`                        | WtWizardDialog           | Add or edit a candidate              | FullscreenWizard             | Discard question handled by the host                          |
| `employee/recruitment/JobCreateWizardHost.tsx:372`                        | WtWizardDialog           | Role and advert                      | FullscreenWizard             | Same                                                          |
| `employee/recruitment/JobCreateWizardHost.tsx:381`                        | WtWizardDialog           | Create a role or advert              | FullscreenWizard             | Same                                                          |
| `employee/wizard/NewEmployeeWizard.tsx:1468`                              | WtWizardDialog           | Employee onboarding                  | FullscreenWizard             | Largest wizard; draft and resume; own CSS                     |
| `modules/audit/AuditDrawer.tsx:180`                                       | ShadcnDrawer             | Audit history                        | Sheet                        | Bottom sheet on phones                                        |

### B. Already on Base UI (171)

#### Kit Dialog and Modal used directly (18)

| File                                                               | Built with | What it is for                     | Move to                        | Keep / watch                                                  |
| ------------------------------------------------------------------ | ---------- | ---------------------------------- | ------------------------------ | ------------------------------------------------------------- |
| `modules/common/components/PerOrgPrefixSettings.tsx:641`           | Dialog     | How auto-numbering works           | FormDialog (read-only) `sm`    | Info only                                                     |
| `modules/common/components/SecurityPin/SecurityPinHost.tsx:91`     | Dialog     | Ask for the security PIN           | Dialog (stays)                 | Opens over any dialog; other dialogs must not steal its focus |
| `modules/project-gallery/GalleryDialogs.tsx:118`                   | Dialog     | Delete photos                      | ConfirmDialog `delete`         | Hand-built copy of ConfirmDialog                              |
| `modules/project-gallery/GalleryDialogs.tsx:175`                   | Dialog     | Create an album                    | FormDialog `sm`                | No discard question today                                     |
| `modules/project-gallery/GalleryDialogs.tsx:236`                   | Dialog     | Pick a cover photo                 | Dialog (stays)                 | Picture grid                                                  |
| `modules/project-gallery/MediaViewer.tsx:78`                       | Dialog     | View photos, videos and files      | Dialog (stays)                 | Full-size viewer with its own controls                        |
| `pages/billing/project/BillDialogs.tsx:349`                        | Dialog     | Raise a proforma                   | FormDialog `lg`                | 208 lines, tabs. No discard question today                    |
| `pages/billing/project/BillDialogs.tsx:703`                        | Dialog     | Record a payment                   | FormDialog `lg`                | No discard question today                                     |
| `pages/billing/project/BillDialogs.tsx:968`                        | Dialog     | Split a payment across bills       | FormDialog `lg`                | Live allocation meter. No discard question today              |
| `pages/billing/project/BillDocumentDialog.tsx:41`                  | Dialog     | View or edit a bill document       | Dialog (stays)                 | Hosts a whole page                                            |
| `employee/companies/companies/components/CompanyCatalogue.tsx:427` | Dialog     | Rename a catalogue                 | FormDialog `sm`                | —                                                             |
| `employee/companies/companies/components/CompanyCatalogue.tsx:459` | Dialog     | Delete a catalogue                 | ConfirmDialog `delete`         | Hand-built copy of ConfirmDialog                              |
| `employee/meetings/MomPdfPreviewDialog.tsx:71`                     | Dialog     | Preview minutes as PDF             | Dialog (stays)                 | PDF pages, download, share                                    |
| `employee/meetings/SiteReportPreviewDialog.tsx:71`                 | Dialog     | Preview a site report              | Dialog (stays)                 | Page preview, download, share                                 |
| `employee/meetings/tabs/MeetingsOverviewTab.tsx:486`               | Dialog     | Mark yourself absent with a reason | ConfirmDialog, optional reason | —                                                             |
| `employee/MeetingViewModal.tsx:103`                                | Dialog     | Meeting details                    | FormDialog (read-only) `sm`    | Loading and not-found states                                  |
| `components/common/share/ShareDialog.tsx:340`                      | Modal      | Share a link or file               | Done 30 Dec: Modal `MD`        | Shared component with 6 stories                               |
| `components/meetings/SeriesScope.tsx:48`                           | Dialog     | This meeting, or the whole series? | ConfirmDialog + radio          | Returns a promise                                             |

#### ConfirmDialog drawn in a screen (26) and ConfirmDiscardDialog (1)

All done. The questions opened from code are in part C.

| File                                                                  | Question                                    | Variant | Uses                                          |
| --------------------------------------------------------------------- | ------------------------------------------- | ------- | --------------------------------------------- |
| `app/components/IdleLogoutGuard.tsx:249`                              | Session expiring: stay signed in?           | warning | Esc and Cancel mean different things          |
| `employee/attendance/admin/views/overview/AllLeaveRequest.tsx:617`    | Revoke this leave?                          | delete  | reason required, loading                      |
| `employee/components/OnboardingsInProgress.tsx:93`                    | Cancel onboarding of …?                     | delete  | loading                                       |
| `employee/courtesy-desk/components/DriveCreate.tsx:655`               | Save changes to a gift run?                 | confirm | loading                                       |
| `employee/courtesy-desk/components/PeopleGroupUpdateView.tsx:344`     | Save changes to a people group?             | confirm | loading                                       |
| `employee/courtesy-desk/components/PersonPicker.tsx:519`              | Remove members?                             | delete  | —                                             |
| `employee/EmployeeAccessTab.tsx:639`                                  | Change role to …?                           | confirm | own icon, loading                             |
| `employee/EmployeeAccessTab.tsx:652`                                  | Save access changes?                        | confirm | own icon                                      |
| `employee/recruitment/InterviewsPanel.tsx:557`                        | Cancel this interview?                      | warning | loading                                       |
| `employee/recruitment/PipelineView.tsx:571`                           | Move a candidate to another stage?          | confirm | own icon, email switch, loading               |
| `employee/reimbursement/views/SubmissionsTable.tsx:480`               | Editing will reset approval                 | warning | —                                             |
| `modules/common/components/SecurityPin/SecurityPinResetButton.tsx:34` | Reset their security PIN?                   | delete  | loading                                       |
| `modules/platform/PlatformHomePage.tsx:618`                           | Disable this operator?                      | delete  | own icon, loading                             |
| `modules/platform/PlatformHomePage.tsx:633`                           | Reset authenticator?                        | delete  | own icon, loading                             |
| `modules/platform/PlatformSettingsPage.tsx:799`                       | Deactivate this plan?                       | delete  | loading                                       |
| `modules/platform/PlatformSupportPage.tsx:572`                        | Cancel this request? / End support session? | delete  | own icon, loading                             |
| `modules/platform/PlatformTenantDetailPage.tsx:601`                   | Suspend an organization?                    | delete  | own icon, loading                             |
| `modules/platform/PlatformTenantDetailPage.tsx:612`                   | Reactivate an organization?                 | confirm | own icon, loading                             |
| `modules/platform/PlatformTenantDetailPage.tsx:622`                   | Resend Owner password-setup email?          | confirm | own icon, loading                             |
| `modules/project-spec/SpecTemplatesSection.tsx:103`                   | Delete a specification template?            | delete  | loading                                       |
| `pages/admin/settings/DeveloperMfaPanel.tsx:501`                      | Remove MFA for …?                           | delete  | loading                                       |
| `pages/billing/project/ProformaApprovalDialog.tsx:68`                 | Has the client approved this proforma?      | confirm | own icon, loading                             |
| `pages/company/settings/RolesAndPermissions.tsx:89`                   | Give or remove a role                       | confirm | own icon, role select                         |
| `pages/company/settings/RolesAndPermissions.tsx:107`                  | Confirm a role change                       | warning | loading, Esc and Cancel mean different things |
| `pages/company/settings/RolesAndPermissions.tsx:469`                  | Delete a role?                              | delete  | loading                                       |
| `pages/my-team/Approvals/InboxBulkBar.tsx:98`                         | Approve several requests?                   | confirm | own icon, loading                             |
| `employee/wizard/NewEmployeeWizard.tsx:1545`                          | Leave onboarding?                           | discard | ConfirmDiscardDialog                          |

#### Kit FullscreenWizard, OptionPickerDialog, Sheet, FilterSheet, and StatDetailModal (14)

| File                                                                   | Built with            | What it is for                     | Move to                     | Keep / watch                                    |
| ---------------------------------------------------------------------- | --------------------- | ---------------------------------- | --------------------------- | ----------------------------------------------- |
| `modules/common/components/BiometricDevicesModal/index.tsx:731`        | Sheet                 | Punches from a biometric device    | Sheet                       | Done                                            |
| `pages/dashboard/DashboardDailyAttendanceOverview.tsx:1708`            | StatDetailModal       | People behind an attendance figure | FormDialog (read-only) `xl` | Search and sort in the header; Back             |
| `employee/attendance/admin/views/overview/Overview.tsx:1486`           | StatDetailModal       | People behind an attendance figure | FormDialog (read-only) `xl` | Search and sort in the header; Back to category |
| `employee/companies/companies/components/CompaniesBranchForm.tsx:420`  | FullscreenWizardModal | Add or edit a client branch        | FullscreenWizard            | Done                                            |
| `employee/companies/companies/components/NewCompanyForm.tsx:1013`      | FullscreenWizardModal | Add or edit a company              | FullscreenWizard            | Done                                            |
| `employee/companies/companies/components/SubCompanryForm.tsx:720`      | FullscreenWizardModal | Add or edit a sub-company          | FullscreenWizard            | Done                                            |
| `employee/companies/contacts/components/ClientContactsForm.tsx:707`    | FullscreenWizardModal | Add or edit a contact              | FullscreenWizard            | Done                                            |
| `employee/courtesy-desk/components/DrivesList.tsx:421`                 | FilterSheet (adapter) | Filter gift runs                   | FilterSheet (kit)           | Already draws the kit sheet; swap the import    |
| `employee/courtesy-desk/components/GiftRunFilterSheet.tsx:43`          | FilterSheet (adapter) | Filter recipients                  | FilterSheet (kit)           | Same                                            |
| `employee/courtesy-desk/components/PeopleGroupsList.tsx:302`           | FilterSheet (adapter) | Filter people groups               | FilterSheet (kit)           | Same                                            |
| `employee/entity/detail/ProjectStatusControl.tsx:114`                  | OptionPickerDialog    | Change project status              | OptionPickerDialog (kit)    | Done; date and checkbox under the options       |
| `employee/leads/lead/LeadWizardModal.tsx:2893`                         | FullscreenWizardModal | Add or edit a lead                 | FullscreenWizard            | Done                                            |
| `employee/reimbursement/components/payment/PaymentDetailDrawer.tsx:54` | Sheet                 | Payment details                    | Sheet                       | Done                                            |
| `modules/audit/VersionHistory.tsx:42`                                  | Sheet                 | Compare two versions               | Sheet                       | Done                                            |

#### Kit FormDialog (112)

"Form" has a Save button tied to a form. "Details only" has just the ✕.

| File                                                                                                  | Title                                                    | Size             | Uses                                          |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ---------------- | --------------------------------------------- |
| `modules/accounts/components/settings/cards/SignInMethod.tsx:133`                                     | Change Password                                          | default          | form, asks before discarding                  |
| `modules/common/components/BiometricDevicesModal/index.tsx:592`                                       | Biometric devices                                        | xl               | details only                                  |
| `modules/common/components/BiometricDevicesModal/index.tsx:646`                                       | Edit device / Add device                                 | default          | form, asks before discarding                  |
| `modules/common/components/BiometricDevicesModal/index.tsx:777`                                       | Backfill past punches                                    | sm               | form, asks before discarding                  |
| `modules/common/components/BranchEmployeesModal/index.tsx:61`                                         | Employees of a branch                                    | lg               | details only                                  |
| `modules/common/components/FormSchemaManager/index.tsx:318`                                           | Manage form fields                                       | 2xl              | form, asks before discarding, `footerStart`   |
| `modules/common/components/Graphs.tsx:2372`                                                           | Approval Status                                          | lg               | details only                                  |
| `modules/common/components/SecurityPin/SecurityPinRowChip.tsx:80`                                     | PIN for one row                                          | sm               | details only                                  |
| `modules/common/components/SecurityPin/SupportAccessPolicyChip.tsx:55`                                | Support Access                                           | default          | details only                                  |
| `modules/employee/salary/AddEditIncrementDialog.tsx:247`                                              | Edit Increment / Add Increment                           | default          | form, asks before discarding                  |
| `modules/platform/PlatformHomePage.tsx:457`                                                           | Invite Sent / Invite Operator                            | default          | form, asks before discarding                  |
| `modules/platform/PlatformHomePage.tsx:567`                                                           | Edit Operator                                            | default          | form, asks before discarding                  |
| `modules/platform/PlatformSettingsPage.tsx:380`                                                       | Disable Authenticator                                    | default          | form, asks before discarding                  |
| `modules/platform/PlatformSettingsPage.tsx:414`                                                       | Change Password                                          | default          | form, asks before discarding                  |
| `modules/platform/PlatformSettingsPage.tsx:711`                                                       | Edit Plan / New Plan                                     | default          | form, asks before discarding                  |
| `modules/platform/PlatformSupportPage.tsx:403`                                                        | New Support Session                                      | default          | form, asks before discarding                  |
| `modules/platform/PlatformSupportPage.tsx:505`                                                        | Activate Session                                         | default          | form, asks before discarding                  |
| `modules/platform/PlatformSupportPage.tsx:533`                                                        | View As                                                  | default          | form, asks before discarding                  |
| `modules/platform/PlatformTenantCreateWizard.tsx:644`                                                 | Create Tenant                                            | 2xl              | own footer, asks before discarding, subheader |
| `modules/platform/PlatformTenantDetailPage.tsx:536`                                                   | Edit Organization                                        | default          | form, asks before discarding                  |
| `modules/project-spec/SpecHeadingDialog.tsx:56`                                                       | Edit a specification heading                             | lg               | form, asks before discarding                  |
| `modules/project-spec/SpecTemplateDialog.tsx:99`                                                      | Edit specification template / New specification template | xl               | form, asks before discarding                  |
| `pages/admin/settings/DeveloperMfaPanel.tsx:420`                                                      | Set up MFA                                               | default          | details only                                  |
| `pages/admin/settings/DeveloperMfaPanel.tsx:436`                                                      | Disable MFA                                              | sm               | form, asks before discarding                  |
| `pages/admin/settings/DeveloperMfaPanel.tsx:467`                                                      | Use recovery code                                        | sm               | form, asks before discarding                  |
| `pages/billing/billing-tracker/BillingTrackerTaskDialog.tsx:137`                                      | Assign a Task                                            | sm               | form, asks before discarding                  |
| `pages/billing/billing-tracker/TrackerActions.tsx:143`                                                | Note                                                     | sm               | form, asks before discarding, `footerStart`   |
| `pages/billing/configure/BillingConfigurePage.tsx:234`                                                | Edit Status                                              | sm               | form, asks before discarding                  |
| `pages/billing/configure/TaxRateSections.tsx:270`                                                     | Add or edit a tax rate                                   | sm               | form, asks before discarding                  |
| `pages/company/Branches.tsx:787`                                                                      | Edit branch / New branch                                 | 2xl              | form, asks before discarding                  |
| `pages/company/Designation.tsx:243`                                                                   | Edit Designation / New Designation                       | sm               | form, asks before discarding                  |
| `pages/company/OnboardingDocs.tsx:284`                                                                | Edit Onboarding Document / New Onboarding Document       | sm               | form, asks before discarding                  |
| `pages/company/organization/OrganizationFormModal.tsx:159`                                            | Add organization                                         | lg               | form, asks before discarding                  |
| `pages/company/organization/OrganizationProfileForm.tsx:295`                                          | Set up organization profile / Edit organization profile  | 2xl              | form, asks before discarding                  |
| `pages/company/organization/OrganizationProfilePage.tsx:58`                                           | Branches                                                 | xl               | details only                                  |
| `pages/company/settings/ChartVisibilityModal.tsx:20`                                                  | Customize Cards Visibility                               | xl               | details only                                  |
| `pages/company/settings/RoleAccessEditor.tsx:213`                                                     | Some people have their own setting                       | lg               | form, asks before discarding                  |
| `employee/attendance/admin/views/overview/PeriodAttendanceSummary.tsx:476`                            | Attendance of one person                                 | xl               | details only                                  |
| `employee/attendance/AttendanceConfig/component/AppearanceModal.tsx:15`                               | Appearance Settings                                      | xl               | details only                                  |
| `employee/attendance/AttendanceConfig/component/DailyShiftTimeModal.tsx:29`                           | Daily Shift Time                                         | 2xl              | details only                                  |
| `employee/attendance/AttendanceConfig/component/OtherSettingsModal.tsx:18`                            | Attendance Settings                                      | lg               | details only                                  |
| `employee/attendance/personal/views/overview/employee-attendance-calendar/AttendanceDayDialog.tsx:33` | Attendance on one day                                    | sm               | details only                                  |
| `employee/attendance/personal/views/overview/PunchIdentityDialog.tsx:120`                             | Verify it’s you                                          | sm or lg         | own footer                                    |
| `employee/companies/companies/components/NoteModal.tsx:67`                                            | Notes                                                    | sm               | form, asks before discarding                  |
| `employee/companies/companyConfig/components/CompanyConfigForm.tsx:201`                               | New / Edit company setting                               | sm               | form, asks before discarding                  |
| `employee/companies/companyOverview/components/CompanyChartSettingsModal.tsx:17`                      | Company Chart Settings                                   | lg               | details only                                  |
| `employee/companies/companyOverview/components/Map.tsx:941`                                           | Report Location Issue                                    | sm               | form, asks before discarding                  |
| `employee/components/AppSettingsModal.tsx:632`                                                        | App Settings                                             | 2xl              | details only                                  |
| `employee/components/AppSettingsModal.tsx:649`                                                        | App Settings                                             | 2xl              | form, asks before discarding                  |
| `employee/components/AttendanceFaceEnrollmentButton.tsx:69`                                           | Enroll attendance face                                   | lg               | details only                                  |
| `employee/components/OnboardingsInProgress.tsx:62`                                                    | Onboarding in progress                                   | lg               | details only                                  |
| `employee/CustomCalendar.tsx:275`                                                                     | Create New Holiday                                       | lg               | details only                                  |
| `employee/entity/detail/sections/TeamsSection.tsx:943`                                                | Change Execution Team / Assign Execution Team            | default, then xl | own footer, asks before discarding            |
| `employee/kpis/common/LeaderBoardCore.tsx:1438`                                                       | Full Leaderboard                                         | lg               | details only, subheader                       |
| `employee/kpis/common/LeaderBoardCore.tsx:1470`                                                       | No Late                                                  | lg               | details only, subheader                       |
| `employee/kpis/common/LeaderBoardCore.tsx:1643`                                                       | Factor rankings                                          | lg               | details only, subheader                       |
| `employee/kpis/common/LeaderBoardCore.tsx:1684`                                                       | How KPI Score Works                                      | lg               | details only                                  |
| `employee/leads/configuration/components/MeetingScheduleModal.tsx:230`                                | New / Edit Meeting Schedule                              | xl               | form, asks before discarding                  |
| `employee/leads/configuration/components/PaymentPlanModal.tsx:192`                                    | New / Edit Payment Plan                                  | lg               | form, asks before discarding                  |
| `employee/leads/lead/DetailsModal.tsx:63`                                                             | New Project                                              | xl               | details only                                  |
| `employee/leads/overview/components/modals/ManageTargetModal.tsx:121`                                 | … Goals Configuration                                    | default          | form, asks before discarding, subheader       |
| `employee/loans/admin/views/KPISettings.tsx:572`                                                      | Edit Factor                                              | default          | form, asks before discarding                  |
| `employee/loans/admin/views/KPISettings.tsx:683`                                                      | Add Factor                                               | default          | form, asks before discarding                  |
| `employee/loans/personal/components/PaymentChangeRequest.tsx:239`                                     | Skip Installment Payment / Custom Installment Payment    | lg               | form, asks before discarding                  |
| `employee/loans/personal/components/PendingLoanTable.tsx:148`                                         | Loan Application Form                                    | lg               | details only                                  |
| `employee/loans/personal/views/LoanDetails.tsx:526`                                                   | Skip Installment Payment / Custom Installment Payment    | lg               | form, asks before discarding                  |
| `employee/loans/personal/views/monthly/Monthly.tsx:337`                                               | Skip Installment Payment / Custom Installment Payment    | lg               | form, asks before discarding                  |
| `employee/loans/personal/views/PersonalLoan.tsx:333`                                                  | Loan Application Form                                    | lg               | details only                                  |
| `employee/loans/personal/views/Rules.tsx:198`                                                         | Edit Loan Rule / New Loan Rule                           | sm               | form, asks before discarding                  |
| `employee/meetings/AddAgendaItemsDialog.tsx:60`                                                       | Add Agenda Items                                         | lg               | form, asks before discarding, `modal={false}` |
| `employee/meetings/MeetingRecordsDialog.tsx:66`                                                       | Site Report                                              | lg               | details only, `modal={false}`                 |
| `employee/meetings/MeetingRecordsDialog.tsx:107`                                                      | Minutes Of Meeting                                       | 2xl              | details only, `modal={false}`                 |
| `employee/projects/configure/components/ProjectConfigForm.tsx:245`                                    | New / Edit project setting                               | sm               | form, asks before discarding                  |
| `employee/recruitment/AddToRoleDialog.tsx:68`                                                         | Add to a Role                                            | sm               | form, asks before discarding                  |
| `employee/recruitment/ApplicationsDrillDown.tsx:77`                                                   | Applications behind a figure                             | xl               | details only                                  |
| `employee/recruitment/CandidateDrawer.tsx:187`                                                        | Candidate details                                        | xl               | details only                                  |
| `employee/recruitment/InterviewsPanel.tsx:467`                                                        | Reschedule Interview / Schedule Interview                | default          | form, asks before discarding                  |
| `employee/recruitment/InterviewsPanel.tsx:572`                                                        | Interview Scorecard                                      | sm               | form, asks before discarding                  |
| `employee/recruitment/PipelineView.tsx:589`                                                           | Move to a stage                                          | sm               | form, asks before discarding                  |
| `employee/recruitment/PipelineView.tsx:645`                                                           | Interviews                                               | lg               | details only                                  |
| `employee/recruitment/PipelineView.tsx:659`                                                           | Offer                                                    | default          | details only                                  |
| `employee/recruitment/PostingsView.tsx:319`                                                           | Posting preview                                          | xl               | details only                                  |
| `employee/recruitment/RecruitmentVersionHistoryDialog.tsx:29`                                         | Version history                                          | default          | details only                                  |
| `employee/recruitment/ScorecardTemplateSection.tsx:267`                                               | New / Edit scorecard                                     | default          | form, asks before discarding                  |
| `employee/reimbursement/components/payment/RecordPaymentModal.tsx:153`                                | Confirm payment run / Confirm payment                    | default          | own footer                                    |
| `employee/reimbursement/components/QueryConversation.tsx:434`                                         | Conversation                                             | default          | details only                                  |
| `employee/reimbursement/components/ReimbursementFormDialog.tsx:133`                                   | Reimbursement form                                       | lg               | form, asks before discarding                  |
| `employee/reimbursement/components/ResubmitConfirmDialog.tsx:42`                                      | Resubmit for approval / Save changes                     | default          | own footer                                    |
| `employee/reimbursement/components/VersionHistoryDialog.tsx:229`                                      | Version history                                          | default          | details only                                  |
| `employee/reimbursement/shared/ReimbursementBatchShared.tsx:145`                                      | Reject with a reason                                     | sm               | form, asks before discarding                  |
| `employee/reimbursement/shared/ReimbursementBatchShared.tsx:665`                                      | Submission details                                       | xl               | own footer                                    |
| `employee/reimbursement/views/admin/Settings.tsx:287`                                                 | Edit Reimbursement Category / New Reimbursement Category | default          | form, asks before discarding                  |
| `employee/reimbursement/views/SubmissionsTable.tsx:406`                                               | Submission details                                       | xl               | details only                                  |
| `employee/salary/admin/PayrollRunExclusionsDialog.tsx:66`                                             | Employees not paid in this run                           | lg               | details only                                  |
| `employee/salary/admin/views/salary-configuration/CustomRules.tsx:268`                                | Edit a custom rule                                       | default          | form, asks before discarding                  |
| `employee/salary/admin/views/salary-configuration/deduction-rules/DeductionFormDialog.tsx:53`         | Deduction rule form                                      | (passed in)      | form, asks before discarding                  |
| `employee/salary/admin/views/salary-configuration/GrossPayDistribution.tsx:344`                       | Edit Distribution Category / New Distribution Category   | default          | form, asks before discarding                  |
| `employee/salary/personal/views/my-salary/DeductionDistributionModal.tsx:408`                         | Modify Deductions                                        | lg               | details only                                  |
| `employee/tasks/calender/component/TeamForm.tsx:445`                                                  | Edit Team / Add New Team                                 | lg               | own footer                                    |
| `employee/tasks/calender/component/TeamForm.tsx:744`                                                  | Add Team Member                                          | default          | own footer                                    |
| `employee/tasks/configure/components/TaskConfigForm.tsx:294`                                          | New / Edit task setting                                  | sm or default    | form, asks before discarding                  |
| `employee/tasks/employeTeamLevel/components/FormModal/FormModal.tsx:156`                              | Employee level or team form                              | lg               | form, asks before discarding, `footerStart`   |
| `pages/my-team/Approvals/RejectModal.tsx:59`                                                          | Reject with a reason. **Moves to ConfirmDialog** (row 7) | lg               | form, asks before discarding                  |
| `pages/my-team/Delegations/DelegationsTable.tsx:136`                                                  | Create Delegation                                        | lg               | form, asks before discarding                  |
| `components/calendar/AppearanceSettingForm.tsx:81`                                                    | Appearance setting                                       | default          | form, asks before discarding                  |
| `components/common/icon-picker/IconPickerModal.tsx:170`                                               | Choose Lucide Icon                                       | lg               | own footer                                    |
| `components/meetings/MeetingsArchive.tsx:181`                                                         | Archive                                                  | default          | details only                                  |
| `components/meetings/MeetingsDayDialog.tsx:76`                                                        | Meetings on one day                                      | default          | own footer                                    |
| `components/meetings/ProjectMeetingAnalytics.tsx:231`                                                 | Total meeting cost                                       | lg               | details only                                  |
| `modules/payroll/components/modals/GrossDistributionModal.tsx:38`                                     | Modify Gross Distribution                                | lg               | details only                                  |
| `modules/payroll/components/modals/PaymentModal.tsx:180`                                              | Edit Transaction / Record Payroll Payout                 | xl               | details only                                  |
| `modules/payroll/components/modals/PayrollLockDialog.tsx:128`                                         | Lock or unlock payroll                                   | sm               | form, asks before discarding                  |

### C. Questions opened from code (132)

All of them already show `ConfirmDialog`. Nothing to move.

#### Through the dialog service (113)

| File                                                                                 | What it asks                                                        | Call                  | Good to know                          |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------- | --------------------- | ------------------------------------- |
| `components/meetings/ConfirmMeetingDeletion.tsx:47`                                  | Delete a meeting                                                    | `showDialog`          | Optional reason                       |
| `employee/attendance/admin/views/overview/LeaveManagementRequests.tsx:143`           | Reject an encash or transfer request                                | `rejectConfirmation`  | No reason asked                       |
| `employee/attendance/personal/views/my-leaves/Leaves.tsx:234`                        | Delete a leave request                                              | `deleteConfirmation`  | —                                     |
| `employee/attendance/personal/views/my-leaves/Leaves.tsx:248`                        | Remove one part of a leave request                                  | `deleteConfirmation`  | —                                     |
| `employee/calendar/views/PublicHolidayListTwo.tsx:184`                               | Add off-Saturdays                                                   | `deleteConfirmation`  | **Wrong question**, see section 8     |
| `employee/calendar/views/PublicHolidayListTwo.tsx:247`                               | Delete a holiday                                                    | `deleteConfirmation`  | Question repeated as the success text |
| `employee/calendar/views/RenameHoliday.tsx:198`                                      | Delete a holiday                                                    | `deleteConfirmation`  | Question repeated as the success text |
| `employee/companies/companies/ClientCompaniesMain.tsx:526`                           | Delete a company                                                    | `deleteConfirmation`  | —                                     |
| `employee/companies/companies/components/ClientContacts.tsx:76`                      | Delete a contact of a company                                       | `deleteConfirmation`  | —                                     |
| `employee/companies/companies/components/CompaniesBranch.tsx:97`                     | Delete a client branch                                              | `deleteConfirmation`  | —                                     |
| `employee/companies/companies/components/SubCompanies.tsx:133`                       | Delete a sub-company                                                | `deleteConfirmation`  | —                                     |
| `employee/companies/companyConfig/CompanyConfigMain.tsx:270`                         | Delete a rating factor                                              | `deleteConfirmation`  | —                                     |
| `employee/companies/companyConfig/CompanyConfigMain.tsx:282`                         | Delete a company sub-service                                        | `deleteConfirmation`  | —                                     |
| `employee/companies/contacts/ClientContactsMain.tsx:245`                             | Delete a contact                                                    | `deleteConfirmation`  | —                                     |
| `employee/company-profile/CompanyProfilePage.tsx:71`                                 | Reset the company presentation                                      | `confirmDialog`       | —                                     |
| `employee/entity/detail/sections/DeliverablesSection.tsx:365`                        | Remove a stage from a project                                       | `confirmDialog`       | —                                     |
| `employee/entity/detail/sections/DeliverablesSection.tsx:376`                        | Remove a deliverable from a project                                 | `confirmDialog`       | —                                     |
| `employee/entity/detail/sections/ProjectTimesheetSection.tsx:101`                    | Delete a time log                                                   | `confirmDialog`       | —                                     |
| `employee/entity/detail/sections/TeamsSection.tsx:329`                               | Change a team member who already has an end date                    | `confirmDialog`       | Formatted text                        |
| `employee/entity/detail/sections/TeamsSection.tsx:341`                               | Which end date applies to a team member                             | `showDialog`          | Three answers                         |
| `employee/increment/components/IncrementDashboard.tsx:195`                           | Delete a salary revision                                            | `confirmDialog`       | Formatted text                        |
| `employee/leads/configuration/components/LeadsConfigForm.tsx:97`                     | Set as default status                                               | `confirmDialog`       | —                                     |
| `employee/leads/configuration/components/PaymentPlansSection.tsx:157`                | Delete a payment plan                                               | `deleteConfirmation`  | —                                     |
| `employee/leads/configuration/components/StageDeliverableList.tsx:149`               | Remove a deliverable from a stage                                   | `confirmDialog`       | —                                     |
| `employee/leads/lead/components/dms/components/DocumentCard.tsx:117`                 | Delete a lead file                                                  | `genericConfirmation` | —                                     |
| `employee/leads/lead/components/dms/components/ExplorerToolbar.tsx:42`               | Delete the selected lead files                                      | `genericConfirmation` | —                                     |
| `employee/leads/lead/components/dms/components/FileDetailsSidebar.tsx:48`            | Delete a lead file from its details                                 | `genericConfirmation` | —                                     |
| `employee/leads/lead/LeadWizardModal.tsx:1235`                                       | Regenerate the inquiry number                                       | `confirmDialog`       | —                                     |
| `employee/leads/lead/LeadWizardModal.tsx:2730`                                       | Save a lead: new revision, or update only                           | `customConfirmation`  | Three answers                         |
| `employee/leads/lead/legacy-migration/LegacyMigrationWizard.tsx:134`                 | Resume the open upload, or start again                              | `confirmDialog`       | —                                     |
| `employee/leads/lead/legacy-migration/SavedRunsPanel.tsx:58`                         | Delete an old-leads upload                                          | `confirmDialog`       | —                                     |
| `employee/loans/personal/components/PendingLoanTable.tsx:46`                         | Delete a loan request                                               | `deleteConfirmation`  | —                                     |
| `employee/MeetingAttendeesDialog.tsx:108`                                            | Mark someone, or yourself, absent                                   | `confirmDialog`       | Formatted text                        |
| `employee/meetings/SiteReportPanel.tsx:59`                                           | Save a site report: new revision, or update only                    | `customConfirmation`  | Three answers                         |
| `employee/meetings/SiteReportPanel.tsx:157`                                          | Delete a site report                                                | `confirmDialog`       | —                                     |
| `employee/meetings/SiteReportPanel.tsx:175`                                          | Remove one attachment                                               | `confirmDialog`       | —                                     |
| `employee/meetings/SiteReportPanel.tsx:190`                                          | Remove the selected attachments                                     | `confirmDialog`       | —                                     |
| `employee/meetings/tabs/MeetingsAgendaHubTab.tsx:1929`                               | Finalize and lock minutes                                           | `confirmDialog`       | —                                     |
| `employee/meetings/tabs/MeetingsAgendaHubTab.tsx:2272`                               | Save minutes: new revision, or update only                          | `customConfirmation`  | Three answers                         |
| `employee/meetings/tabs/MeetingsConfigureTab.tsx:200`                                | Delete an agenda status or meeting purpose                          | `confirmDialog`       | —                                     |
| `employee/meetings/tabs/MeetingsConfigureTab.tsx:220`                                | Restore an agenda status or meeting purpose                         | `confirmDialog`       | —                                     |
| `employee/projects/configure/components/ProjectConfigForm.tsx:154`                   | Set as default status                                               | `confirmDialog`       | —                                     |
| `employee/projects/configure/components/StageNumberingFormatsEditor.tsx:160`         | Delete a stage number format                                        | `confirmDialog`       | —                                     |
| `employee/projects/configure/ProjectConfigure.tsx:324`                               | Delete a project setting                                            | `deleteConfirmation`  | —                                     |
| `employee/recruitment/ArchiveView.tsx:217`                                           | Restore archived items                                              | `confirmDialog`       | —                                     |
| `employee/recruitment/ArchiveView.tsx:234`                                           | Delete archived items permanently                                   | `confirmDialog`       | —                                     |
| `employee/recruitment/CandidateDrawer.tsx:174`                                       | Remove a note                                                       | `confirmDialog`       | —                                     |
| `employee/recruitment/CandidatesView.tsx:215`                                        | Blacklist a candidate                                               | `confirmDialog`       | —                                     |
| `employee/recruitment/CandidatesView.tsx:225`                                        | Archive a candidate                                                 | `confirmDialog`       | —                                     |
| `employee/recruitment/CandidatesView.tsx:544`                                        | Archive the selected candidates                                     | `confirmDialog`       | —                                     |
| `employee/recruitment/ImportView.tsx:213`                                            | Import candidates from a sheet                                      | `confirmDialog`       | —                                     |
| `employee/recruitment/OfferPanel.tsx:134`                                            | Mark an offer accepted or declined                                  | `confirmDialog`       | —                                     |
| `employee/recruitment/PipelineView.tsx:148`                                          | Archive an application                                              | `confirmDialog`       | —                                     |
| `employee/recruitment/PipelineView.tsx:547`                                          | Archive the selected applications                                   | `confirmDialog`       | —                                     |
| `employee/recruitment/PostingsView.tsx:102`                                          | Archive an advert                                                   | `confirmDialog`       | —                                     |
| `employee/recruitment/PostingsView.tsx:270`                                          | Archive the selected adverts                                        | `confirmDialog`       | —                                     |
| `employee/recruitment/RequisitionsView.tsx:79`                                       | Archive a role                                                      | `confirmDialog`       | —                                     |
| `employee/recruitment/RequisitionsView.tsx:236`                                      | Archive the selected roles                                          | `confirmDialog`       | —                                     |
| `employee/recruitment/ScorecardTemplateSection.tsx:155`                              | Remove a scorecard template                                         | `confirmDialog`       | —                                     |
| `employee/reimbursement/PendingReimbursementsPage.tsx:380`                           | Delete one draft expense                                            | `deleteConfirmation`  | —                                     |
| `employee/reimbursement/PendingReimbursementsPage.tsx:399`                           | Delete the selected drafts                                          | `showDialog`          | —                                     |
| `employee/reimbursement/PendingReimbursementsPage.tsx:429`                           | Send a month, or all months, for approval                           | `genericConfirmation` | —                                     |
| `employee/reimbursement/views/admin/QueryTopics.tsx:95`                              | Remove a question topic                                             | `deleteConfirmation`  | —                                     |
| `employee/reimbursement/views/admin/Settings.tsx:151`                                | Delete a reimbursement type                                         | `deleteConfirmation`  | —                                     |
| `employee/reimbursement/views/SubmissionsTable.tsx:212`                              | Delete a reimbursement                                              | `deleteConfirmation`  | —                                     |
| `employee/salary/admin/MonthlySalary.tsx:107`                                        | Generate or regenerate payroll                                      | `confirmDialog`       | —                                     |
| `employee/salary/admin/views/salary-configuration/DeductionMaster.tsx:2123`          | Delete a pay component for good                                     | `showDialog`          | Optional reason                       |
| `employee/salary/admin/views/salary-configuration/DeductionMaster.tsx:2576`          | Restore all default pay components                                  | `confirmDialog`       | —                                     |
| `employee/salary/admin/views/salary-configuration/GeneralSettings.tsx:325`           | Change the pay type                                                 | `confirmDialog`       | —                                     |
| `employee/salary/admin/views/salary-configuration/GrossPayDistribution.tsx:86`       | Delete a gross pay rule                                             | `deleteConfirmation`  | —                                     |
| `employee/tasks/calender/component/TeamForm.tsx:206`                                 | Remove a team member                                                | `deleteConfirmation`  | —                                     |
| `employee/tasks/calender/component/TeamForm.tsx:308`                                 | Delete a team                                                       | `deleteConfirmation`  | —                                     |
| `employee/tasks/components/ProjectTeamDialog.tsx:145`                                | Remove a person from a project team                                 | `confirmDialog`       | —                                     |
| `employee/tasks/components/ProjectTeamDialog.tsx:185`                                | Make a person project manager                                       | `confirmDialog`       | —                                     |
| `employee/tasks/components/TaskBoard.tsx:376`                                        | Delete a list from a task board                                     | `confirmDialog`       | —                                     |
| `employee/tasks/configure/TasksConfigure.tsx:228`                                    | Delete a task setting                                               | `deleteConfirmation`  | Name never shown                      |
| `employee/tasks/configure/TasksConfigure.tsx:277`                                    | Delete a preset task                                                | `deleteConfirmation`  | Name never shown                      |
| `employee/tasks/employeTeamLevel/handlers/EmployeeHandlers.ts:133`                   | Remove a person from a level                                        | `deleteConfirmation`  | —                                     |
| `employee/tasks/employeTeamLevel/handlers/LevelHandlers.ts:82`                       | Remove a level                                                      | `deleteConfirmation`  | Button reads "Are you sure ?"         |
| `employee/tasks/TaskDetailPage.tsx:255`                                              | Delete a task                                                       | `confirmDialog`       | —                                     |
| `employee/tasks/tasks/TasksMainTable.tsx:97`                                         | Delete a task                                                       | `deleteConfirmation`  | —                                     |
| `employee/timesheet/components/TimeLogDetailDialog.tsx:122`                          | Delete a time log                                                   | `confirmDialog`       | —                                     |
| `employee/timesheet/employeetimesheet/component/MyEmployeesTimeSheetPorject.tsx:145` | Delete an employee's time log                                       | `deleteConfirmation`  | —                                     |
| `employee/timesheet/mytimesheet/component/MyTimeSheetPorject.tsx:164`                | Delete my time log                                                  | `deleteConfirmation`  | —                                     |
| `employee/wizard/NewEmployeeWizard.tsx:973`                                          | Also end the projects of a leaving employee                         | `confirmDialog`       | Formatted text                        |
| `hooks/meetings/use-meeting-actions.ts:61`                                           | Cancel a meeting                                                    | `showDialog`          | Optional reason                       |
| `hooks/useContactConfig.ts:115`                                                      | Delete a contact status                                             | `deleteConfirmation`  | —                                     |
| `modules/common/components/AssignToProjectsDialog.tsx:121`                           | Add a person to teams they are not in                               | `confirmDialog`       | List of projects                      |
| `modules/common/components/BiometricDevicesModal/index.tsx:370`                      | Delete a biometric device                                           | `confirmDialog`       | —                                     |
| `modules/common/components/BiometricDevicesModal/PushLinkPanel.tsx:40`               | Create or replace the biometric push link                           | `confirmDialog`       | —                                     |
| `modules/common/components/Graphs.tsx:1955`                                          | Delete an attendance request                                        | `deleteConfirmation`  | —                                     |
| `modules/common/components/ManagerHandoverDialog.tsx:129`                            | Add the new manager to teams they are not in                        | `confirmDialog`       | —                                     |
| `modules/common/components/ui/MasterListSection.tsx:217`                             | Remove an entry from a settings list                                | `confirmDialog`       | —                                     |
| `modules/configuration/builtinStatus.ts:20`                                          | Restore a built-in status to its default (4 lists)                  | `confirmDialog`       | —                                     |
| `modules/document-editor/DocumentEditor.tsx:254`                                     | Leave without saving a document                                     | `confirmDialog`       | —                                     |
| `modules/document-editor/DocumentEditor.tsx:278`                                     | Refresh a document from the record                                  | `confirmDialog`       | —                                     |
| `modules/faqs/FaqsBoard.tsx:149`                                                     | Delete a question                                                   | `confirmDialog`       | —                                     |
| `modules/faqs/FaqSectionManagerDialog.tsx:108`                                       | Delete a FAQ section                                                | `confirmDialog`       | —                                     |
| `modules/project-gallery/GalleryViewsSection.tsx:61`                                 | Delete a gallery view                                               | `confirmDialog`       | —                                     |
| `pages/billing/configure/BillingConfigurePage.tsx:120`                               | Restore a billing status to its default                             | `confirmDialog`       | —                                     |
| `pages/billing/configure/TaxRateSections.tsx:148`                                    | Retire a tax rate                                                   | `confirmDialog`       | —                                     |
| `pages/billing/configure/TaxRateSections.tsx:157`                                    | Delete a tax rate                                                   | `confirmDialog`       | —                                     |
| `pages/billing/documents/DocumentDetailPage.tsx:406`                                 | Record that the client rejected a proforma                          | `confirmDialog`       | —                                     |
| `pages/billing/documents/DocumentDetailPage.tsx:419`                                 | Archive or restore a proforma                                       | `confirmDialog`       | —                                     |
| `pages/company/announcement/Announcements.tsx:80`                                    | Delete an announcement                                              | `confirmDialog`       | —                                     |
| `pages/company/Branches.tsx:296`                                                     | Promote a branch to a sub-organization                              | `confirmDialog`       | Formatted text                        |
| `pages/company/Branches.tsx:329`                                                     | Delete a branch                                                     | `genericConfirmation` | —                                     |
| `pages/company/confirmBranchRename.ts:24`                                            | Rename a branch everywhere, or only here                            | `showDialog`          | Three answers                         |
| `pages/company/organization/OrganizationsPage.tsx:105`                               | Delete an organization                                              | `confirmDialog`       | Formatted text                        |
| `pages/company/settings/DeductionRules.tsx:191`                                      | Remove a break deduction rule                                       | `confirmDialog`       | —                                     |
| `pages/dashboard/DashboardTasks.tsx:105`                                             | Delete a task                                                       | `confirmDialog`       | —                                     |
| `pages/dashboard/Todo.tsx:131`                                                       | Delete a to-do                                                      | `deleteConfirmation`  | —                                     |
| `utils/configDelete.ts:55`                                                           | Delete or archive an employee setting (`confirmAndDelete`, 7 lists) | `deleteConfirmation`  | —                                     |

#### Through `useConfirmDialog()` (13)

| File                                                         | What it asks                                   | Call  | Good to know |
| ------------------------------------------------------------ | ---------------------------------------------- | ----- | ------------ |
| `employee/courtesy-desk/components/Configure.tsx:62`         | Delete a gift option                           | `ask` | —            |
| `employee/courtesy-desk/components/DriveDetail.tsx:1152`     | Apply a gift to all, or to the selected people | `ask` | —            |
| `employee/courtesy-desk/components/DriveDetail.tsx:1204`     | Remove people from a gift run                  | `ask` | —            |
| `employee/courtesy-desk/components/DriveDetail.tsx:1254`     | Add people to a gift run                       | `ask` | —            |
| `employee/courtesy-desk/components/DriveDetail.tsx:1332`     | Change the status of a gift run                | `ask` | —            |
| `employee/courtesy-desk/components/DriveDetail.tsx:1385`     | Unarchive a gift run                           | `ask` | —            |
| `employee/courtesy-desk/components/DriveDetail.tsx:1410`     | Delete a gift run                              | `ask` | —            |
| `employee/courtesy-desk/components/DrivesList.tsx:277`       | Unarchive a gift run                           | `ask` | —            |
| `employee/courtesy-desk/components/DrivesList.tsx:305`       | Delete a gift run                              | `ask` | —            |
| `employee/courtesy-desk/components/DrivesList.tsx:335`       | Archive a gift run                             | `ask` | —            |
| `employee/courtesy-desk/components/PeopleGroupsList.tsx:162` | Archive a people group                         | `ask` | —            |
| `employee/courtesy-desk/components/PeopleGroupsList.tsx:211` | Delete a people group                          | `ask` | —            |
| `employee/courtesy-desk/components/PersonPicker.tsx:729`     | Add a person marked "Do not gift"              | `ask` | —            |

#### Shared "Discard unsaved changes?" questions (6)

| File                                                                  | When it asks                   | Used by                                                                    |
| --------------------------------------------------------------------- | ------------------------------ | -------------------------------------------------------------------------- |
| `ds/patterns/form-dialog.tsx:148`                                     | Closing a form dialog          | Every `FormDialog` with `hasUnsavedChanges` (62 dialogs)                   |
| `modules/common/components/ui/useDialogUnsavedChangesBoundary.tsx:47` | Closing an old dialog          | `GlassDialog`, MUI version                                                 |
| `modules/common/components/ui/UnsavedChangesProvider.tsx:53`          | Leaving a page inside the app  | Every page with unsaved changes                                            |
| `modules/common/components/ui/useUnsavedChangesGuard.tsx:22`          | Closing an old settings dialog | `ConfigureFormDialog`, `CommonModal`                                       |
| `modules/common/components/ui/useDiscardConfirm.tsx:38`               | Closing a wizard               | 8 files: meetings, client companies (3), contacts, leads, candidates, jobs |
| `employee/wizard/NewEmployeeWizard.tsx:1545`                          | Leaving employee onboarding    | That wizard only                                                           |
