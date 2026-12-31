# Modal / Dialog Audit

Audited 28 Dec 2026 on `feat/mustafa/tabs-migration`, including its uncommitted changes. Audit only: no application code was changed.

**Update, 29 Dec 2026** (`feat/mustafa/modal-clean`). The rest of this page is the state on 28 Dec.

- The app `ConfirmDialog` and `ConfirmDiscardDialog` are off MUI. `ConfirmDialog` now lives in `src/components/common/modal/ConfirmDialog.tsx`; where this page says `ui/ConfirmDialog.tsx`, read that path. They use a new kit shell, `Modal` (`src/ds/patterns/modal.tsx`). `usePromptDialog` still has one MUI text field inside.
- Both confirm dialogs read their icons, colours and button text from one table, `CONFIRM_VARIANTS` in `src/ds/patterns/confirm-dialog.tsx`.
- Revoke in `AllLeaveRequest.tsx` moved from the kit `ConfirmDialog` to the app one: the app one now has 8 usages, the kit one 14. The story page "Confirm Dialog With Reason" is deleted; "Confirm Dialog" shows the reason box.
- `BrandHeader` is the one header: `Modal` and `FormDialog` no longer build their own close button and description. The live wizards still draw their own band (`EnterpriseFormWizard.tsx`).
- `FormDialog` is now built on `Modal`: one shell for the header, sizes, scrolling and footer. `Modal` takes `description`, `icon`, `subheader`, `modal` and five sizes. Cancel and Save share the width equally in small and medium sizes and on a phone; from large up they sit on the right. Every way of closing a form works as before, and `form-dialog.test.tsx` covers the discard question. That question is now the app `ConfirmDialog` (`variant="discard"`), not the kit one. The prop `dirty` is now called `hasUnsavedChanges`; `tone` and `cancelLabel` are gone, because they did nothing or were never passed. `sections` (the side menu) is gone too: only Branches and Organization profile used it, and a form that long belongs in a wizard. Where this page says "FormDialog `sections`" or "FormDialog `subheader` + `footer`" for a form with steps, read "wizard". Create Tenant and Execution Team still use `FormDialog` with `FormDialogActions`; they move to `FullscreenWizard` in a separate task. A read-only `FormDialog` has no Close button, only the ✕.
- **`modal={false}` is not needed for MUI popups** (corrects "Gaps" in section 5 and point 2 in section 10). Tried in a browser: the MUI task picker, an MUI select and the full-screen report editor work either way. The one difference is that a click outside does not close the dialog. The three meeting dialogs still rely on that: the minutes editor does not pass `hasUnsavedChanges`, so a stray click would lose typed text.
- New totals: 169 of 269 usages are on Base UI (63%). 100 are left, 89 of them on MUI.
- **Decision 1 is made: the app `ConfirmDialog` is the one confirm dialog.** The kit one (`src/ds/patterns/confirm-dialog.tsx`) is marked deprecated and its callers move later. Where this page says "Kit ConfirmDialog" as the target, read "app `ConfirmDialog`".

**Update, 30 Dec 2026.** `ShareDialog` (`src/components/common/share/ShareDialog.tsx`) is now on the kit `Modal` instead of the plain `Dialog`: navy header with the share icon, the note as its description, size `MD`. `useShare` and the 11 screens that use it did not change. The plain `Dialog` now has 17 direct usages, not 18. The totals stay the same, because both are on Base UI.

**Update, 31 Dec 2026.** The dialog service now draws the app `ConfirmDialog`, at layer 2000 (`DIALOG_Z_INDEX` in `dialogService.tsx`; the `--z-alert` token is gone). Every service dialog is centred, has a ✕, and stays open on a click outside. `danger` is gone from `showDialog`: a delete uses `variant: 'delete'`, and another risky action uses `delete` with its own `icon`. The Storybook organization screens moved too, and the kit `ConfirmDialog` (`src/ds/patterns/confirm-dialog.tsx`) is deleted. Its icons, colours and button text (`CONFIRM_VARIANTS`) are now in the app `ConfirmDialog`. `ProformaApprovalDialog`, the last user of the kit `AlertDialog`, moved as well, so `src/ds/ui/alert-dialog.tsx` is deleted.

**Goal:** one Modal / Dialog system for the whole app, built only on Shadcn Base UI in the Maia style (`src/ds`).

✅ = confirmed in the code · ⚠️ = read from the code, not tried in a browser

**How it was counted.** A script read every file in `src` and followed each dialog tag back to the component it really comes from, because six component names exist twice. Counts leave out tests, stories, Storybook screens and files that nothing in the app loads. "Usage" means one dialog in one place in the code.

**Words used here**

- **Kit**: the new design system in `src/ds` (Shadcn, Base UI, Maia style).
- **Old kit**: the MUI-based components in `src/app/modules/common/components/ui`.
- **Dialog service**: `confirmDialog()`, `successConfirmation()` and similar calls that open a dialog from code.

## 1. Executive summary

The kit already does most of the work. The job left is to finish the move, not to design a new system.

| Question                             | Answer                                                                                                              |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| How many implementations are there?  | **43**: 11 in the kit, 16 older shared components, 16 kinds of hand-built overlay (in 21 places)                    |
| How many usages in the app?          | **269** in 211 files, plus **465** dialog service calls in 154 files, plus 20 browser `alert()` / `confirm()` calls |
| How many already use Base UI?        | **161 of 269 (60%)**, and all 465 service calls                                                                     |
| What is left?                        | **108 usages** (97 on MUI, 10 on framer-motion, 1 on React-Bootstrap) and the 21 hand-built overlays                |
| Can MUI or Bootstrap be uninstalled? | **No.** MUI is imported by 324 files and React-Bootstrap by 22. Only their _modal_ use can go                       |
| Is one generic modal enough?         | **No.** Five shapes are needed: confirm, form, full-screen wizard, side sheet, and a plain dialog for viewers       |

**The five findings that matter most**

1. **Storybook shows a confirm dialog that the app rarely uses.** The "Confirm Dialog" page (the Delete screenshot in the brief) is the old MUI one. It has 7 direct usages, plus three small hooks used in 13 screens. The 465 service calls and 15 direct usages show the kit's version, which looks different. See section 7.
2. **Six component names exist twice**, including `ConfirmDialog` and `GlassDialog`. The import path decides which one you get. See section 8.
3. **Some delete questions show the wrong text.** `deleteConfirmation(message)` never shows `message` in the question; it is only the success text. Adding off-Saturdays therefore asks "Are you sure you want to delete this record?". See section 8.
4. **A dialog can open behind another one.** Confirmations sit at layer 2000 and chart drill-downs at 2100. ⚠️ See section 10.
5. **Many hand-built overlays cannot be used by keyboard**: no Esc, no focus handling, not announced as a dialog. See section 3.

**Decisions needed before any migration** are listed in section 11.

## 2. Current modal architecture

```
KIT (src/ds): Base UI, Maia style                     used by
  ui/dialog.tsx ........ Dialog                       18 places directly
    patterns/form-dialog.tsx ......... FormDialog     113
      patterns/option-picker-dialog.tsx               1
    patterns/fullscreen-wizard.tsx                    5
    patterns/event-calendar-day-dialog.tsx            inside Event Calendar
  ui/alert-dialog.tsx .. AlertDialog                  1 place directly
    patterns/confirm-dialog.tsx ...... ConfirmDialog  15 + the dialog service (465 calls)
  ui/sheet.tsx ......... Sheet                        3
    patterns/filter-sheet.tsx                         3, through an old-kit wrapper
  ui/drawer.tsx, CommandDialog                        0

OLD KIT (common/components/ui): MUI
  glass.tsx ............ GlassDialog                  57
    ConfirmDialog ...... ConfirmDiscardDialog, useConfirmDialog, usePromptDialog
    ConfigureFormDialog, WtFormDialog, WtWizardDialog, OptionPickerDialog
    CommonModal, DeleteConfirmationModal              (outside the ui folder)
  tw/Glass.tsx ......... GlassDialog (second one)     10, built on framer-motion, not MUI
  WtSheet, ShadcnDrawer                               1 each, MUI drawers
  DrillDownDialog                                     2, MUI Dialog

DIRECT LIBRARY USE     MUI Dialog 7 · MUI Drawer 2 · React-Bootstrap Modal 1
HAND-BUILT             21 places that draw their own dark background and panel
```

**How a dialog opens today:** a screen either renders a dialog, or calls the dialog service. The service has one host, `DialogServiceHost`, mounted once in `App.tsx`. It draws the kit `ConfirmDialog` above everything else (`layer="alert"`). This part is in good shape. ✅

**Layers** (`src/ds/styles/tokens.css`): modal 1300, popover 1400, alert 2000, top 2200. The kit follows them. Old code uses its own numbers: 1040, 1050, 1060, 1070, 1090, 1600, 2000, 2100 and 99999. ✅

## 3. Complete component inventory

### Kit components (11), the target

| Component                | File                                            | Usages      | Verdict                                                         |
| ------------------------ | ----------------------------------------------- | ----------- | --------------------------------------------------------------- |
| `Dialog`                 | `src/ds/ui/dialog.tsx`                          | 18          | Keep: base for everything, and for viewers                      |
| `AlertDialog`            | `src/ds/ui/alert-dialog.tsx`                    | 1           | Keep: base for ConfirmDialog only                               |
| `Sheet`                  | `src/ds/ui/sheet.tsx`                           | 3           | Keep: side panels                                               |
| `ConfirmDialog`          | `src/ds/patterns/confirm-dialog.tsx`            | 15 + 465    | Replace with the app `ConfirmDialog` (decision 1)               |
| `FormDialog`             | `src/ds/patterns/form-dialog.tsx`               | 113         | Keep: the one form and details dialog                           |
| `FullscreenWizard`       | `src/ds/patterns/fullscreen-wizard.tsx`         | 5           | Keep: full-page wizards                                         |
| `OptionPickerDialog`     | `src/ds/patterns/option-picker-dialog.tsx`      | 1           | Keep if decision 3 says so (section 11)                         |
| `FilterSheet`            | `src/ds/patterns/filter-sheet.tsx`              | 3 + toolbar | Keep: table filters                                             |
| `EventCalendarDayDialog` | `src/ds/patterns/event-calendar-day-dialog.tsx` | internal    | Keep: part of Event Calendar                                    |
| `Drawer`                 | `src/ds/ui/drawer.tsx`                          | 0           | Not used. Has its own dark background instead of the shared one |
| `CommandDialog`          | `src/ds/ui/command.tsx`                         | 0           | Only a Storybook screen uses it                                 |

### Older shared components (16), to retire

| Component                                | Built on          | Usages                     | Replaced by                                          |
| ---------------------------------------- | ----------------- | -------------------------- | ---------------------------------------------------- |
| `GlassDialog` (`ui/glass.tsx`)           | MUI               | 57                         | FormDialog, mostly                                   |
| `GlassDialog` (`ui/tw/Glass.tsx`)        | framer-motion     | 10                         | FormDialog, mostly                                   |
| `ConfirmDialog` (`src/components/common/modal/ConfirmDialog.tsx`) | Kit Modal (29 Dec) | 7                          | Kit ConfirmDialog                                    |
| `ConfirmDiscardDialog`                   | Old ConfirmDialog | 1 (+4 inside other shells) | FormDialog `hasUnsavedChanges`, or ConfirmDialog `discard`       |
| `ConfigureFormDialog`                    | GlassDialog       | 9                          | FormDialog `sm`                                      |
| `CommonModal`                            | GlassDialog       | 2                          | FormDialog `sm`                                      |
| `DeleteConfirmationModal`                | GlassDialog       | 1 hook, 4 screens          | ConfirmDialog with a select inside                   |
| `WtWizardDialog`                         | GlassDialog       | 4                          | FullscreenWizard                                     |
| `OptionPickerDialog` (`ui/pickers.tsx`)  | GlassDialog       | 3                          | Kit OptionPickerDialog                               |
| `DrillDownDialog`                        | MUI Dialog        | 2 wrappers                 | FormDialog without `formId`, `xl`                    |
| `StatDetailModal`                        | Kit Dialog        | 2                          | FormDialog; today it rebuilds the same shell by hand |
| `WtSheet`                                | MUI Drawer        | 1                          | Sheet                                                |
| `ShadcnDrawer`                           | MUI Drawer        | 1                          | Sheet. Despite its name it is MUI, not Shadcn        |
| `FilterSheet` (`ui/FilterSheet.tsx`)     | Kit FilterSheet   | 3                          | Kit FilterSheet; it only renames props               |
| `UnsavedChangesModal`                    | React-Bootstrap   | 0 (tests only)             | FormDialog `hasUnsavedChanges`                                   |
| `WtFormDialog`                           | GlassDialog       | 0                          | FormDialog `sections`                                |

### Hand-built overlays (16 kinds, 21 places)

| Overlay                                  | Where                                                                                                              | Move to                              | Missing today                              |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------ | ------------------------------------------ |
| Apply Leave background, copied 5 times   | `AllLeaveRequest.tsx:474`, `MyLeaveView.tsx:112`, `Leaves.tsx:355`, `LeaveDetail.tsx:51`, `CustomCalendar.tsx:292` | Dialog, once, inside `ApplyLeave`    | Role, Esc and focus in the last three      |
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
- `alert()`, 18: `TeamForm.tsx` (8), `LeadWizardModal.tsx` (2), `LoanApplicationForm.tsx` (2), and one each in `CompanyConfigMain.tsx`, `TeamsSection.tsx`, `ManageTargetModal.tsx`, `ProjectConfigure.tsx`, `useContactConfig.ts`, `SalarySlipSection.tsx`. Most are save errors and should be toasts; three are field errors and should sit under the field.

## 4. Dependency audit

| Library                                       | Where modals use it                                                                  | Other use in the app                                             | Draws modals, or only helps? | Modal use can go?  | Package can go?               |
| --------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------- | ---------------------------- | ------------------ | ----------------------------- |
| `@mui/material` 5.18                          | `Dialog`, `Drawer`, `SwipeableDrawer`: old kit and 9 direct usages                   | **324 files**: fields, tables, layout, theme                     | Draws                        | Yes                | **No**                        |
| `@mui/icons-material`, `@mui/x-*`, Emotion    | Icons and date popups inside dialog bodies                                           | 48 files (icons, x, system)                                      | Helps                        | —                  | **No**                        |
| `react-bootstrap` 2.10                        | `Modal` in 2 files: `NotificationsBell.tsx` and the unused `UnsavedChangesModal.tsx` | 20 more files: Container, Table, Form, Dropdown, Card and others | Draws                        | Yes                | **No**, not from modals alone |
| `bootstrap` 5.3                               | `.modal-*` classes in `DeductionMaster.tsx` and `UserEditModal.tsx`                  | The grid, utilities and Metronic theme across the app            | Draws, in those two          | Yes                | **No**                        |
| `@base-ui/react` 1.9, `@animate-ui/react` 2.4 | Every kit dialog                                                                     | The whole kit                                                    | Draws                        | This is the target | Keep                          |
| `framer-motion`                               | Second `GlassDialog`, the two phone sheets, the upload overlay                       | 44 files                                                         | Draws, in those              | Yes                | **No**                        |
| `cmdk` 1.1                                    | `CommandDialog` (0 usages)                                                           | Only `src/ds/ui/command.tsx`, which only Storybook uses          | Helps                        | Yes                | Only if Command is dropped    |
| Radix UI                                      | **None in our code**                                                                 | Comes in with `cmdk`, which depends on `@radix-ui/react-dialog`  | —                            | —                  | Leaves with `cmdk`            |
| `react-dom` `createPortal`                    | Some hand-built overlays                                                             | Part of React                                                    | Helps                        | Yes                | Keep                          |
| SweetAlert, vaul, Headless UI, react-modal    | **None**. SweetAlert is already gone                                                 | —                                                                | —                            | —                  | Already gone                  |

**What this means:** moving the modals removes MUI and Bootstrap from modals, not from the app. The packages can only go when their other uses are gone.

**Lint:** `wisetech/no-legacy-ui` stops new MUI and React-Bootstrap imports. It does **not** stop a new screen from importing the old `GlassDialog`, because that import comes from our own folder. ✅

## 5. Shared component analysis

### Kit ConfirmDialog

**Good:** 7 variants (confirm, delete, discard, warning, info, success, error). If `onConfirm` returns a promise, the button shows a spinner and the dialog stays open when it fails. It supports a third button, extra content, and knows how it was dismissed.

**Gaps**

- **Its look is not the Storybook look.** On desktop it is left-aligned with right-aligned buttons and no ✕. The Delete reference is centred with two equal buttons and a ✕. The kit's `AlertDialogContent size="sm"` already has the centred header and two equal buttons; nothing uses it, and it is only narrower (320px). So the change is small.
- **No `icon` prop.** The old one has it, and 3 places pass one.
- **The `backdrop` dismiss reason can never happen.** A Base UI alert dialog does not close on an outside click. ✅
- **It imports `Button` from `@/ds/ui/button`.** Correct inside the kit, but the rules for app code say `components/common/button`.

### Kit FormDialog

**Good:** brand header, scrolling body, footer that stays in view, asks before discarding (Esc, ✕, Cancel and outside click), blocks closing while saving, 5 sizes, section menu, stepper row, custom footer. It matches the Add Branch reference.

**Gaps**

- **`tone` did nothing.** Removed on 29 Dec 2026, from `FormDialog` and from every screen that passed it.
- **`footerStart` is hidden on phones** (`hidden sm:block`). So on a phone nobody can **Delete** in the employee level dialog (`FormModal.tsx:156`) or use **Clear note** in the billing tracker (`TrackerActions.tsx:143`). `FormSchemaManager/index.tsx:318` only loses a hint. ⚠️
- **Done 29 Dec: 7 forms now pass `hasUnsavedChanges`.** Before, closing them lost what was typed without asking: Backfill past punches, Add to a Role, Schedule Interview, Interview Scorecard, New Scorecard, Reject with a reason, Lock or unlock payroll.
- **41 usages have neither `formId` nor a custom footer.** Most only show details, which is right. Some hold a form with its own Save button, so they never ask before discarding: Loan Application (2), Record Payroll Payout, Modify Deductions, Modify Gross Distribution, and the Attendance settings dialogs. Separate task.
- **`modal={false}` is only for a dialog that must stay open on a click outside.** 3 usages set it.

### Other kit parts

- `FullscreenWizard`: the right host for wizards. `FullscreenWizardModal` is a second name for it, kept for old calls.
- `Sheet` and `FilterSheet`: fine. 0 changes needed.
- `Drawer`: 229 lines, 0 usages. `DialogFooter showCloseButton`: 0 usages.
- **Tooltips, menus and selects** open above dialogs through `--z-popover`. ✅

### Old kit

| Component                                               | Keyboard and screen readers                                                                            | Loading / disabled        | Asks before discarding | Main problem                                                                                |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------- | ---------------------- | ------------------------------------------------------------------------------------------- |
| GlassDialog, MUI                                        | Good, from MUI                                                                                         | Left to each screen       | Yes, automatic         | 397 lines: two surfaces, three presets, scroll detection, and header cloning to catch its ✕ |
| GlassDialog, Tailwind                                   | **Weak**: Esc works, but focus can leave the dialog and does not return afterwards, and it has no name | Left to each screen       | No                     | Same name as the MUI one, different behaviour                                               |
| ConfirmDialog, MUI                                      | Good                                                                                                   | `loading`, `loadingLabel` | —                      | Needs the MUI theme                                                                         |
| DrillDownDialog                                         | Works, but has no name for screen readers                                                              | —                         | —                      | Fixed layer 2100                                                                            |
| StatDetailModal                                         | Good, from the kit                                                                                     | —                         | —                      | Rebuilds FormDialog's shell to add search, sort and Back                                    |
| DeductionMaster, ApplyLeave, UploadDropzone and similar | **Missing** in most: see section 3                                                                     | Varies                    | No                     | Not real dialogs for a keyboard or screen reader user                                       |

### Unused props and parts ✅

`tone` (FormDialog), `showCloseButton` (DialogFooter), `size="sm"` (AlertDialogContent), the `swalFireTitle` argument of `deleteConfirmation`, and four service functions with 0 calls: `removeConfirmation`, `showError`, `showSuccess`, `showWarning`.

## 6. Application usage inventory

269 usages in 211 files. Paths are shortened: `pages/` is `src/app/pages/`, `employee/` is `src/app/pages/employee/`, `modules/` is `src/app/modules/` (payroll and audit are in `src/modules/`), and `components/` is `src/components/`.

**What "Move to" means:** `FormDialog (read-only)` is FormDialog without `formId`: a header with the ✕ and a body. "Dialog (stays)" means the plain kit Dialog is right, because the content is a viewer or an editor and a form shell would get in the way.

**Can they use the shared components?** Yes, all 108 that are left. None needs a new library. The "Keep / watch" column marks the ones that need care, usually for one of these reasons:

- **Old select popups** (MUI Autocomplete, MUI select, react-select, colour picker): they work inside the kit dialogs; move the field to the kit when you touch the screen.
- **Opens on top of another dialog**: check order and focus.
- **Large body** (over 300 lines): move the body into its own component first.

### Where the 108 old usages go

| Move to                       | Usages |
| ----------------------------- | ------ |
| FormDialog, with a form       | 68     |
| FormDialog, details only      | 11     |
| ConfirmDialog                 | 12     |
| Dialog, as a viewer or editor | 4      |
| FullscreenWizard              | 4      |
| Sheet                         | 4      |
| OptionPickerDialog            | 3      |
| FilterSheet                   | 1      |
| Nothing: not used, remove     | 1      |

Of the 161 already on Base UI, 144 are right as they are. The other 17 use the plain `Dialog`, `AlertDialog` or a thin wrapper where a shared pattern already fits.

**Every usage is listed one by one in the appendix** at the end of this file: file, purpose, where it moves, and what to keep.

### Dialog service calls (465 in 154 files)

| Call                                                              | Calls | Files |
| ----------------------------------------------------------------- | ----- | ----- |
| `errorConfirmation`                                               | 175   | 72    |
| `successConfirmation`                                             | 144   | 79    |
| `confirmDialog`                                                   | 65    | 51    |
| `deleteConfirmation`                                              | 33    | 28    |
| `alertDialog`                                                     | 24    | 10    |
| `showDialog`                                                      | 7     | 6     |
| `confirmAndDelete`                                                | 7     | 1     |
| `genericConfirmation`                                             | 4     | 4     |
| `customConfirmation`, `rejectConfirmation`, `warningNotification` | 6     | 6     |

All of them already show the kit ConfirmDialog, so changing its look once changes them all.

## 7. Storybook audit

| Story page                                   | Shows                     | Stories | Finding                                                                                                            |
| -------------------------------------------- | ------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------ |
| Feedback & Overlays / Modal / Confirm Dialog | **Old MUI** ConfirmDialog | 12      | Calls itself "the one modal for the whole app", but most of the app shows the kit one. Needs the MUI theme to draw |
| … / Confirm Dialog With Reason               | Kit ConfirmDialog         | 2       | The only stories of the real one. None show delete, discard, warning or notices                                    |
| … / Form Dialog                              | Kit FormDialog            | 1       | Matches the Add Branch reference. Missing: asks before discarding, saving, details only, section menu, stepper     |
| … / Share Dialog                             | Kit Modal (30 Dec)        | 6       | Good: one per real state                                                                                           |
| Feedback & Overlays / Sheet                  | Kit Sheet and FilterSheet | 7       | Good                                                                                                               |
| Patterns / Fullscreen Wizard                 | Kit FullscreenWizard      | 1       | Enough                                                                                                             |
| Navigation / Command                         | Command                   | 2       | Component is not used in the app                                                                                   |
| Screens / Approvals / Reject Modal           | `RejectModal`             | 3       | **Component is not used in the app.** Remove with it                                                               |
| Screens / Payroll / Employees Not Paid       | Kit FormDialog            | 2       | Good                                                                                                               |
| Components / Security PIN / Prompt           | Kit Dialog                | 1       | Good: covers the PIN over an open dialog                                                                           |
| Forms / Select / Icon Picker                 | Kit FormDialog            | 2       | Good                                                                                                               |
| —                                            | OptionPickerDialog        | 0       | **No story**                                                                                                       |

**Against the brief**

- **Variants:** all 7 exist in both confirm dialogs, but are only shown for the old one.
- **Custom icon and extra content:** the kit takes extra content (`children`) but not a custom icon.
- **Secondary action:** both have it. The kit one has no story.
- **WiseTech Navy:** Form Dialog is right, because its header is the shared `BrandHeader` (navy gradient, crimson line). The old Confirm Dialog takes its colours from the old kit and the MUI theme, not from the kit tokens.
- **Real use:** `FormFooter` in the Confirm Dialog stories shows a GlassDialog, not a ConfirmDialog. It documents a component that is being retired.
- **Story copies:** `src/storybook/screens/organization/components` holds its own dialogs (branch, device, backfill, organization). They use the kit, so they are fine as examples, but the real ones now exist in the app.

**Docs that point the wrong way:** `ui/README.md`, `docs/DRY.md` and `docs/bootstrap-to-kit-migration.md` still tell developers to use `GlassDialog`, `ConfigureFormDialog` and `WtFormDialog` (which has 0 usages). `KitMap.mdx` is right. `COMPONENT_USAGE.md` has no section for dialogs.

## 8. Code cleaning opportunities

### Bugs found on the way (not fixed)

| Bug                                                                                                                                                                                                                                      | Where                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **Wrong question.** Adding off-Saturdays asks "Are you sure you want to delete this record? This action cannot be undone." The list of dates and clashes is never shown before the user agrees ✅                                         | `PublicHolidayListTwo.tsx:184`                                                   |
| **A question as the success message.** After deleting, the success dialog repeats the question, for example "Are you sure you want to delete this holiday?" ✅                                                                            | `PublicHolidayListTwo.tsx:247`, `RenameHoliday.tsx:198`, `TaskTimesheet.tsx:167` |
| **The button reads "Are you sure ?"** because the text is passed as the button label ✅                                                                                                                                                   | `LevelHandlers.ts:82`                                                            |
| **The name of the item is never shown** in the delete question ✅                                                                                                                                                                         | `TasksConfigure.tsx:228`, `:277`                                                 |
| **Success before the delete.** 26 of 33 `deleteConfirmation` calls say "deleted" before the request is sent, so a failed delete still looks done. `confirmAndDelete` in `src/utils/configDelete.ts` already does it in the right order ✅ | 26 calls                                                                         |
| **Delete and Clear note cannot be reached on phones** (`footerStart` is hidden) ⚠️                                                                                                                                                       | `FormModal.tsx:156`, `TrackerActions.tsx:143`                                    |
| **Questions can open behind a chart drill-down**: see section 10 ⚠️                                                                                                                                                                      | `DrillDownDialog.tsx`, `tokens.css`                                              |

### Same name, two components

| Name                        | One                             | Two                                            |
| --------------------------- | ------------------------------- | ---------------------------------------------- |
| `ConfirmDialog`             | Kit                             | `src/components/common/modal/ConfirmDialog.tsx`                   |
| `GlassDialog`               | `ui/glass.tsx` (MUI)            | `ui/tw/Glass.tsx` (framer-motion)              |
| `OptionPickerDialog`        | Kit                             | `ui/pickers.tsx` (MUI)                         |
| `FilterSheet`               | Kit                             | `ui/FilterSheet.tsx` (renames props)           |
| `EncashTransferLeavesModal` | `EncashTransferLeavesModal.tsx` | `ConvertLeavesModal.tsx` exports the same name |
| `DocumentPreviewModal`      | `reimbursement/components`      | A local copy in `ProjectReimbursements.tsx`    |

### The same dialog built several times

| Dialog                         | Copies | Where                                                                                                                                             |
| ------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Approval Status                | 5      | `PendingRequestsTable.tsx:1015`, `AllLeaveRequest.tsx:421`, `OpenAttendanceRequests.tsx:566`, `Leaves.tsx:324`, `Graphs.tsx:2337`                 |
| Apply Leave background         | 5      | See section 3                                                                                                                                     |
| Reject or revoke with a reason | 5      | `PendingRequestsTable.tsx:1048`, `LeaveManagementRequests.tsx:379`, `AllLeaveRequest.tsx:449`, `MeetingsOverviewTab.tsx:486`, `RejectReasonModal` |
| Add / edit holiday             | 6      | `PublicHoliday.tsx`, `PublicHolidayListTwo.tsx` (2), `RenameHoliday.tsx` (2), `CustomCalendar.tsx:275`                                            |
| Choose visible cards           | 4      | `CustomizeDashboard`, `ChartVisibilityModal`, `CompanyChartSettingsModal`, `ChartVisibilityDialog` (not used)                                     |
| Skip / custom loan installment | 3      | `PaymentChangeRequest.tsx:239`, `LoanDetails.tsx:526`, `Monthly.tsx:337`                                                                          |
| Hand-built delete question     | 3      | `GalleryDialogs.tsx:117`, `CompanyCatalogue.tsx:459`, `SandwhichLeave.tsx:876`                                                                    |
| Loan Application               | 2      | `PendingLoanTable.tsx:148`, `PersonalLoan.tsx:333`                                                                                                |
| Create / edit department       | 2      | `Departments.tsx:241`, `DepartmentConfigureForm.tsx:139`                                                                                          |
| Phone bottom sheet             | 2      | `BottomNavMore.tsx`, `BottomNavQuickActions.tsx`                                                                                                  |

### The same job done several ways

- **Asking "Discard unsaved changes?": 5 ways.** FormDialog `hasUnsavedChanges`, GlassDialog's automatic check, `useUnsavedChangesGuard`, `useDiscardConfirm` (8 screens) and `UnsavedChangesModal` (not used). Keep FormDialog `hasUnsavedChanges`; for wizards keep one hook, drawn with the kit ConfirmDialog.
- **Asking "Are you sure?": 8 ways.** Kit ConfirmDialog, MUI ConfirmDialog, `useConfirmDialog` (5 screens), `usePromptDialog` (3), `confirmDialog` / `showDialog`, the helpers in `src/utils/modal.ts`, `useDeleteConfirmation` (4) and the browser's own. Keep two: the kit ConfirmDialog in a screen, and the dialog service from code.

### Not used, safe to remove after one last check ✅

| Item                                                                                                                                                                           | Why                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| `WtFormDialog`, `UnsavedChangesModal`                                                                                                                                          | 0 usages; the second is only used by a test                                     |
| `ChartVisibilityDialog` in `ChartVisibilitySettings.tsx`                                                                                                                       | Exported, never rendered                                                        |
| `ConvertToClientProject.tsx` (794 lines, MUI Modal), `SubServiceModal`, `FullScreenChartModal`, `DeliverableFormDialog`, `masters/EmployeeTypes.tsx`, `PdfLoader`, `PdfViewer` | Nothing imports them                                                            |
| `RejectModal` with its stories, `ProjectPointsConfigModal`, `NavSectionDialog`                                                                                                 | Only imported by files the app does not load                                    |
| `ItemPicker`, `ProjectPicker` in `modules/company-profile`                                                                                                                     | Only imported by an old deck that the app does not load                         |
| Kit `Drawer`, `CommandDialog`                                                                                                                                                  | 0 app usages. Command keeps a Storybook screen working: decide with that screen |
| `removeConfirmation`, `showError`, `showSuccess`, `showWarning`                                                                                                                | 0 calls                                                                         |
| `tone` on FormDialog, `showCloseButton` on DialogFooter, `swalFireTitle`                                                                                                       | No effect or never passed                                                       |

### CSS with nothing left to style ✅

- `src/main.css`: `.modal-overlay`, `.modal-dropdown`, `.modal-dropdown-list`, `.modal-submit-button`, `.modal-delete-button`, `.announcement-detail-modal`, `.no-header-border`.
- `_metronic/assets/sass/_init.scss`: `.full-width-modal`, `.attendance-modal .modal-dialog` (the class is still on Mark Attendance, but there is no `.modal-dialog` inside it any more).
- `wizard/steps/Step2.css`: the `.full-width-modal` rules.
- `forms/shared/Workspace.css`: the `.modal-dialog`, `.modal-content` and `.modal-body` rules under `.lead-wizard-modal` and `.wt-wizard-modal`. Keep the rules for the two outer classes: the wizards use them.

## 9. Features to preserve

| Feature                                                                     | Where it is today                                    | In the kit?                                       |
| --------------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------- |
| Ask before discarding, on every way of closing                              | GlassDialog (automatic), FormDialog                  | Yes, but the screen must pass `hasUnsavedChanges`             |
| Stay open and allow a retry when saving fails                               | Kit ConfirmDialog                                    | Yes                                               |
| Cannot close while saving                                                   | Several                                              | Yes                                               |
| Session countdown that updates while open; Esc and Sign out differ          | `IdleLogoutGuard.tsx:227`                            | Yes: `children` and `onDismiss`                   |
| Three answers, for example lead revision, update only, cancel               | `customConfirmation`                                 | Yes: `secondaryAction`                            |
| Move records to another option before deleting; show why the server refused | `DeleteConfirmationModal`                            | Yes: a select in `children`                       |
| Type a short text to answer                                                 | `usePromptDialog`, 3 gift screens                    | Yes: a field in `children`                        |
| Search, sort and Back in a details dialog                                   | `StatDetailModal`                                    | Partly: `subheader` can hold them; no Back button |
| Pick one card from a grid                                                   | `ImportModeSelector`, `SelectLeadOrganizationDialog` | No: kit picker has rows only                      |
| Opens above a full-screen chart                                             | `DrillDownDialog`                                    | No: see section 10                                |
| Popups of old fields still work inside a dialog                             | GlassDialog `disableEnforceFocus`                    | Yes: `modal={false}`                              |
| Security PIN opens over any dialog and takes focus                          | `SecurityPinHost`                                    | Yes, tested by a story                            |
| Full screen on phones                                                       | GlassDialog default                                  | No: FormDialog leaves a 16px edge (visual change) |
| Section menu with error dots                                                | FormDialog `sections`                                | Yes                                               |
| Draft and resume, asks before leaving                                       | Employee, candidate and job wizards                  | Host yes; the question stays in the wizard        |
| Map, photo crop, PDF pages, print and share                                 | Mark Attendance, Photo Editor, previews              | Yes: any content fits in `Dialog`                 |

## 10. Risks and migration considerations

1. **Dialogs behind dialogs** ⚠️. Chart drill-downs sit at 2100, confirmations at 2000 and forms at 1300. In the contacts drill-down, if the user turns on the Actions column, Edit and Delete open behind it. Any error notice does too, and so does the "Session Expiring" countdown (2000), so a user could be signed out without seeing it. The cause is the full-screen chart, drawn by hand at 2000. Make that chart a kit Dialog first, then the drill-down can use the normal layer. **Try this in a browser before planning around it.**
2. **Old popups inside new dialogs.** Tried 29 Dec: MUI menus and pickers work inside the kit dialogs, so this no longer blocks a move.
3. **Lost discard question.** GlassDialog asks automatically; FormDialog only when the screen passes `hasUnsavedChanges`. Every move must add it, or users lose typed work silently.
4. **Visual changes to approve.** Widths differ: MUI `xs` 444px → `sm` 448px, `sm` 600px → `default` 576px, `md` 900px → `lg` 768px or `xl` 1024px, `lg` 1200px → `2xl` 1280px. `xl` (1536px, two import wizards) has no match. Phones lose the full-screen layout.
5. **Code that looks for MUI or Bootstrap by class.** `notifications.css` hides the floating notifications under MUI and Bootstrap modals, but not under kit dialogs. `useScrollLockGuard.ts` already knows all three and can be simplified at the end.
6. **Shared dropdown inputs.** `CommonModal` opens from every `DropdownInput`, inside a parent Formik form. Its Save must not submit the parent form.
7. **Large bodies.** `ConvertLeavesModal` (565 lines), `TaskFormDialog` (506), `LeavePolicyModal` (390), `EncashTransferLeavesModal` (348), `LeadBulkImport` (347) and `NewTimeLogForm` (308) hold the whole form inside the dialog. Moving them is a real change, not a swap.
8. **Payroll table.** `MonthlySalary.tsx:799` shows a whole page inside a dialog, and that page opens dialogs of its own. Leave it until late.
9. **Do not uninstall anything** as part of this work: see section 4.

## 11. Final recommendations

### Decisions needed

1. **Which look should ConfirmDialog have?** Decided 29 Dec 2026: the app `ConfirmDialog`; the others move to it later. The options were: the reference screenshot (centred, two equal buttons, ✕) or the kit's current one (left-aligned, buttons on the right, no ✕). **Recommended: the reference look, built in the kit.** It changes about 480 confirms and notices at once, so it needs a yes first. The ✕ should count as Cancel.
2. **May phones lose the full-screen layout?** Recommended: yes, FormDialog's size is already what 113 dialogs use.
3. **May picking one option be a dialog?** `KitMap.mdx` says "a single value is never a dialog", but the kit has `OptionPickerDialog` and 4 places use one. Recommended: allow it for a choice that starts a flow, and use a select everywhere else.
4. **Are the Metronic demo pages still needed?** `UserEditModal` belongs to `/apps/user-management`. If not, remove them instead of migrating.

### Order of work

1. **Prepare the kit.** Give ConfirmDialog the chosen look and an `icon` prop. Show `footerStart` on phones. Remove `tone`. Point the Confirm Dialog stories at the kit component. Block new imports of the old dialogs with the existing lint rule.
2. **Fix the bugs in section 8**, starting with the off-Saturdays question. They do not depend on the migration.
3. **Confirms.** Move the 7 MUI ones, the 3 hooks, the 3 hand-built delete questions and the 2 browser `confirm()` calls. Then delete the old ConfirmDialog.
4. **Small forms.** ConfigureFormDialog (9) and CommonModal (2) first: 11 screens with one simple shape.
5. **GlassDialog, one module at a time** (57 + 10), with the 7 raw MUI dialogs of the same module. Merge the copies in section 8 as they come up. Large bodies last.
6. **Wizards, side panels, drill-downs.** WtWizardDialog (4), the 4 old drawers, the notifications panel, then the full-screen chart and DrillDownDialog together.
7. **Hand-built overlays**, starting with the five Apply Leave copies.
8. **Clean up.** Delete the 16 old components, the unused files and the CSS in section 8, and update the three outdated docs. Add a dialog section to `COMPONENT_USAGE.md`.

Each step can ship on its own.

## 12. Proposed architecture

```
Base UI (through Animate UI)
  └─ src/ds/ui            Dialog · AlertDialog · Sheet          the three bases
       └─ src/ds/patterns
            ConfirmDialog       a question or a notice
            FormDialog          a form, details, or a short stepper
            FullscreenWizard    a long, multi-step form
            FilterSheet         table filters
            OptionPickerDialog  one choice that starts a flow
  └─ dialog service       confirmDialog() and friends → ConfirmDialog
```

| I need to…                                       | Use                                             |
| ------------------------------------------------ | ----------------------------------------------- |
| Ask yes or no, delete, discard, or show a result | `ConfirmDialog`, or `confirmDialog()` from code |
| Ask for a reason with the answer                 | `ConfirmDialog` with a field inside             |
| Create or edit something                         | `FormDialog` with `formId` and `hasUnsavedChanges`          |
| Show details                                     | `FormDialog` without `formId`                   |
| Do a few steps                                   | `FormDialog` with `subheader` and `footer`      |
| Do a long, multi-step form                       | `FullscreenWizard`                              |
| Show filters, history or a side panel            | `FilterSheet` or `Sheet`                        |
| Show a photo, a PDF or an editor                 | `Dialog`                                        |
| Say that something was saved                     | A toast, not a dialog                           |

**Changes the kit needs: four, all small.** ConfirmDialog look, ConfirmDialog `icon`, `footerStart` on phones, and a grid layout for OptionPickerDialog (only if decision 3 keeps it). No new component, no new package.

**Rules that keep it one system**

1. No MUI, Bootstrap, Radix or hand-built backgrounds for a modal.
2. No module-specific modal shells. A module gives the content, the kit gives the shell.
3. Layers come from the tokens, never from a number in a screen.
4. Every form in a dialog passes `hasUnsavedChanges`.

## Not checked

- Nothing was opened in a browser. Items marked ⚠️ come from reading the code.
- Dialogs were counted where the code writes them, not how often users see them.
- The bodies of large dialogs were read for structure, not line by line.
- No tests, build or Storybook run: nothing in the app changed.

## Appendix: every usage

Paths are shortened as in section 6. Sizes in "Move to" are suggestions.

### A. Still on MUI, React-Bootstrap or framer-motion (108)

#### GlassDialog, MUI version (57)

| File                                                                            | What it is for                              | Move to                           | Keep / watch                                                                                            |
| ------------------------------------------------------------------------------- | ------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `modules/common/components/attendance/AttendanceCorrectionDialog.tsx:54`        | Raise or edit an attendance correction      | FormDialog                        | Focus trap is switched off today; body is a shared form. Old select popups                              |
| `modules/common/components/MultiSelectWithInlineCreate.tsx:284`                 | Add a new option while filling a form       | FormDialog                        | Opens on top of another dialog (z 1600). Old select popups                                              |
| `modules/faqs/FaqEditorDialog.tsx:66`                                           | Add or edit a question                      | FormDialog                        | —                                                                                                       |
| `modules/faqs/FaqSectionManagerDialog.tsx:153`                                  | Manage and reorder FAQ sections             | FormDialog                        | Drag to reorder; list and edit form in one dialog                                                       |
| `pages/company/announcement/AnnouncementFormDialog.tsx:269`                     | Create or edit an announcement              | FormDialog                        | Poster upload and preview, date fields. MUI Autocomplete popup                                          |
| `pages/company/Departments.tsx:241`                                             | Create or edit a department                 | FormDialog                        | Formik form                                                                                             |
| `pages/company/PublicHoliday.tsx:571`                                           | Add a holiday                               | FormDialog                        | Body is the shared Holiday form                                                                         |
| `pages/company/settings/ChartVisibilitySettings.tsx:209`                        | Choose visible cards                        | Remove                            | Exported but not rendered anywhere; `ChartVisibilityModal` is the one in use                            |
| `pages/company/settings/DeductionRules.tsx:264`                                 | Break deduction rules                       | FormDialog                        | Drag to reorder. MUI select popups                                                                      |
| `pages/company/settings/RolesAndPermissions.tsx:480`                            | Create a role                               | FormDialog                        | Body is AddNewRole                                                                                      |
| `pages/company/settings/SandwhichLeave.tsx:311`                                 | Add or edit a sandwich rule                 | FormDialog `sections`             | Opens inside the rules dialog. Old select popups                                                        |
| `pages/company/settings/SandwhichLeave.tsx:519`                                 | Rule audit history                          | FormDialog (read-only)            | Opens inside the rules dialog                                                                           |
| `pages/company/settings/SandwhichLeave.tsx:730`                                 | Sandwich leave rules workspace              | FormDialog `2xl`                  | Hosts three other dialogs; injects its own style tag                                                    |
| `pages/company/settings/SandwhichLeave.tsx:876`                                 | Delete a rule                               | ConfirmDialog `delete`            | Hand-built delete question                                                                              |
| `pages/dashboard/CustomizeDashboard.tsx:52`                                     | Choose dashboard cards                      | FormDialog                        | One of 4 card-visibility dialogs                                                                        |
| `pages/dashboard/PendingRequestsTable.tsx:1015`                                 | Approval status                             | FormDialog (read-only)            | One of 5 copies                                                                                         |
| `pages/dashboard/PendingRequestsTable.tsx:1048`                                 | Reject a request with a reason              | ConfirmDialog + reason            | Reason field, loading                                                                                   |
| `pages/dashboard/Todo.tsx:412`                                                  | Add a to-do                                 | FormDialog                        | Formik form. Same fields as the edit dialog                                                             |
| `pages/dashboard/Todo.tsx:475`                                                  | Edit a to-do                                | FormDialog                        | Merge with the add dialog                                                                               |
| `employee/attendance/AttendanceConfig/component/AddonLeavesModal.tsx:149`       | Add-on leave allowance                      | FormDialog                        | Inline editable table                                                                                   |
| `employee/attendance/AttendanceConfig/component/LeavePolicyModal.tsx:291`       | Leave auto-allocation policy                | FormDialog `sections`             | 390 lines, 10 fields, live totals; the old visual benchmark                                             |
| `employee/attendance/AttendanceConfig/component/LeaveTypesBalanceModal.tsx:181` | Leave types and balance                     | FormDialog                        | Inline editable table, 264 lines                                                                        |
| `employee/calendar/views/PublicHolidayListTwo.tsx:1219`                         | Edit a holiday                              | FormDialog                        | Same form as Add                                                                                        |
| `employee/calendar/views/PublicHolidayListTwo.tsx:1239`                         | Add a holiday                               | FormDialog                        | Merge with Edit                                                                                         |
| `employee/calendar/views/RenameHoliday.tsx:570`                                 | Edit a holiday                              | FormDialog                        | Same form as Add                                                                                        |
| `employee/calendar/views/RenameHoliday.tsx:607`                                 | Add a holiday                               | FormDialog                        | Merge with Edit                                                                                         |
| `employee/companies/companies/components/CompaniesRating.tsx:216`               | Rate a company                              | FormDialog `sm`                   | MUI star Rating                                                                                         |
| `employee/companies/companies/components/LeadReferralAnalytics.tsx:652`         | Referrers behind one bar                    | FormDialog (read-only)            | —                                                                                                       |
| `employee/companies/contacts/components/GoogleContactsImportDialog.tsx:577`     | Import Google contacts                      | FormDialog `footer`               | Steps, progress bar, connection errors, search                                                          |
| `employee/company-profile/PickerDialog.tsx:153`                                 | Pick items for the company profile          | FormDialog `footer`               | Search, multi-pick, order                                                                               |
| `employee/components/AccessTabsDialog.tsx:90`                                   | Choose which tabs a person can open         | FormDialog `sm`                   | —                                                                                                       |
| `employee/components/birthdaycard/BirthdayCardDialog.tsx:195`                   | Preview, download and share a birthday card | Dialog + BrandHeader              | Picture preview, download, WhatsApp share                                                               |
| `employee/components/DepartmentConfigureForm.tsx:139`                           | Create or edit a department                 | FormDialog                        | Second department dialog; see `Departments.tsx`                                                         |
| `employee/components/idcard/EmployeeIdCardDialog.tsx:143`                       | Preview, download and share an ID card      | Dialog + BrandHeader              | Picture preview, download, WhatsApp share                                                               |
| `employee/courtesy-desk/components/DriveCreate.tsx:218`                         | New gift run                                | FormDialog                        | Opens a second dialog to pick people. MUI select popups                                                 |
| `employee/courtesy-desk/components/DriveCreate.tsx:399`                         | Pick individual people                      | FormDialog `lg`                   | Opens inside New gift run                                                                               |
| `employee/courtesy-desk/components/DriveCreate.tsx:562`                         | Edit a gift run                             | FormDialog                        | Asks to confirm before saving. MUI select popups                                                        |
| `employee/courtesy-desk/components/DriveDetail.tsx:1669`                        | Add people to a gift run                    | FormDialog `lg`                   | PersonPicker                                                                                            |
| `employee/courtesy-desk/components/GiftConfigOptionModal.tsx:82`                | Create or edit a gift option                | FormDialog `sm`                   | Colour picker popup                                                                                     |
| `employee/courtesy-desk/components/PeopleGroupUpdateView.tsx:314`               | Add people to a group                       | FormDialog `lg`                   | PersonPicker                                                                                            |
| `employee/documents/components/DocumentPreviewDialog.tsx:63`                    | Preview a document                          | Dialog + BrandHeader              | One of 3 document previews; Media Viewer may cover it                                                   |
| `employee/entity/detail/sections/DeliverablesSection.tsx:262`                   | Add a stage                                 | FormDialog `sm`                   | —                                                                                                       |
| `employee/entity/detail/sections/DeliverablesSection.tsx:304`                   | Add a deliverable                           | FormDialog `sm`                   | TaskPathSelect popup                                                                                    |
| `employee/leads/configuration/components/StageDeliverableList.tsx:294`          | Create or edit a deliverable                | FormDialog `sm`                   | TaskPathSelect popup                                                                                    |
| `employee/leads/lead/LeadBulkImport.tsx:325`                                    | Import leads from CSV                       | FormDialog `subheader` + `footer` | Stepper, wide table (1536px), upload                                                                    |
| `employee/leads/lead/LeadNoteDialog.tsx:265`                                    | Lead reminder                               | FormDialog `sm`                   | Colour picker popup                                                                                     |
| `employee/leads/lead/legacy-migration/LegacyMigrationWizard.tsx:222`            | Bring in old leads                          | FormDialog `subheader` + `footer` | Stepper, wide match table, saved runs                                                                   |
| `employee/MeetingDialog.tsx:88`                                                 | Create or edit a meeting or site visit      | FormDialog `modal={false}`        | First step is a chooser; size changes per step; focus trap off for react-select; asks before discarding |
| `employee/recruitment/RecruitmentSearchDialog.tsx:59`                           | Search candidates                           | FormDialog `footer={null}`        | Search box and result list                                                                              |
| `employee/tasks/components/BoardBackgroundDialog.tsx:209`                       | Task board background                       | FormDialog                        | Live preview, upload, sliders, colour picker                                                            |
| `employee/tasks/components/NotifyOnWhatsAppDialog.tsx:112`                      | Send a WhatsApp note                        | FormDialog `sm`                   | Opens WhatsApp                                                                                          |
| `employee/tasks/components/ProjectTeamDialog.tsx:238`                           | Manage a project team                       | FormDialog                        | Search, add and remove in place                                                                         |
| `employee/tasks/components/TaskFormDialog.tsx:612`                              | Create a task or schedule a meeting         | FormDialog `modal={false}`        | 506 lines; choose step, then task or meeting form; MUI Autocomplete                                     |
| `employee/timesheet/components/TimeLogDetailDialog.tsx:149`                     | Time log details                            | FormDialog (read-only)            | —                                                                                                       |
| `employee/timesheet/employeetimesheet/component/NewTimeLogForm.tsx:589`         | Add or edit a time log                      | FormDialog                        | Formik, automatic duration, overlap block, attachments; MUI Autocomplete                                |
| `employee/wizard/forms/PhotoEditorModal.tsx:423`                                | Crop and adjust a photo                     | Dialog + BrandHeader              | react-easy-crop needs its size after the open animation                                                 |
| `pages/my-team/Approvals/domains/GenericDetail.tsx:50`                          | Request details in My Approvals             | FormDialog (read-only)            | —                                                                                                       |

#### GlassDialog, Tailwind version (10)

| File                                                                             | What it is for                       | Move to                    | Keep / watch                                                           |
| -------------------------------------------------------------------------------- | ------------------------------------ | -------------------------- | ---------------------------------------------------------------------- |
| `modules/common/components/AssignToProjectsDialog.tsx:165`                       | Add a person to projects             | FormDialog `footer`        | Fixed search, scrolling list, progress while saving                    |
| `modules/common/components/EmployeeSelectionDialog.tsx:106`                      | Pick employees                       | FormDialog `footer`        | KitMap says: use Person Picker instead                                 |
| `modules/common/components/ManagerHandoverDialog.tsx:154`                        | Choose who takes over from a manager | FormDialog `modal={false}` | WtSelect popups                                                        |
| `employee/attendance/admin/views/overview/AllLeaveRequest.tsx:421`               | Approval status                      | FormDialog (read-only)     | One of 5 copies                                                        |
| `employee/attendance/admin/views/overview/LeaveManagementRequests.tsx:379`       | Revoke leave with a reason           | ConfirmDialog + reason     | Same job as `AllLeaveRequest.tsx:449`                                  |
| `employee/attendance/admin/views/overview/OpenAttendanceRequests.tsx:566`        | Approval status                      | FormDialog (read-only)     | One of 5 copies                                                        |
| `employee/attendance/personal/views/information/Rules.tsx:239`                   | Edit attendance and leave rules      | FormDialog `sm`            | Formik form                                                            |
| `employee/attendance/personal/views/my-leaves/ConvertLeavesModal.tsx:343`        | Convert leaves (encash or transfer)  | FormDialog `footer`        | 565 lines; own header and steps; exports the same name as the next one |
| `employee/attendance/personal/views/my-leaves/EncashTransferLeavesModal.tsx:148` | Encash or transfer leaves            | FormDialog `footer`        | 348 lines; own header                                                  |
| `employee/attendance/personal/views/my-leaves/Leaves.tsx:324`                    | Approval status                      | FormDialog (read-only)     | One of 5 copies                                                        |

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

#### Old confirm dialogs (9)

| File                                                              | Built with              | What it is for                  | Move to                 | Keep / watch                                                                                 |
| ----------------------------------------------------------------- | ----------------------- | ------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------- |
| `app/components/IdleLogoutGuard.tsx:227`                          | ConfirmDialog (MUI)     | Session is about to end         | ConfirmDialog `warning` | Text counts down while open; Esc and Cancel mean different things; must stay on top (z 2000) |
| `pages/company/settings/RolesAndPermissions.tsx:89`               | ConfirmDialog (MUI)     | Give or remove a role           | ConfirmDialog + select  | Custom icon; role select inside the dialog                                                   |
| `pages/company/settings/RolesAndPermissions.tsx:107`              | ConfirmDialog (MUI)     | Confirm a role change           | ConfirmDialog `warning` | Back returns to the previous dialog; loading text                                            |
| `pages/company/settings/RolesAndPermissions.tsx:469`              | ConfirmDialog (MUI)     | Delete a role                   | ConfirmDialog `delete`  | Loading text                                                                                 |
| `employee/courtesy-desk/components/DriveCreate.tsx:655`           | ConfirmDialog (MUI)     | Confirm a gift run update       | ConfirmDialog           | Opens over the edit dialog                                                                   |
| `employee/courtesy-desk/components/PeopleGroupUpdateView.tsx:344` | ConfirmDialog (MUI)     | Confirm a group update          | ConfirmDialog           | —                                                                                            |
| `employee/courtesy-desk/components/PersonPicker.tsx:519`          | ConfirmDialog (MUI)     | Remove members                  | ConfirmDialog `delete`  | Opens inside a dialog                                                                        |
| `employee/wizard/NewEmployeeWizard.tsx:1545`                      | ConfirmDiscardDialog    | Leave onboarding?               | ConfirmDialog `discard` | Goes away with the wizard host                                                               |
| `hooks/useDeleteConfirmation.tsx:84`                              | DeleteConfirmationModal | Delete an option that is in use | ConfirmDialog + select  | Moves records to another option before deleting; shows the server refusal                    |

#### Raw MUI Dialog and Drawer, React-Bootstrap Modal (10)

| File                                                                        | Built with | What it is for                       | Move to                          | Keep / watch                                                                                |
| --------------------------------------------------------------------------- | ---------- | ------------------------------------ | -------------------------------- | ------------------------------------------------------------------------------------------- |
| `_metronic/layout/components/NotificationsBell.tsx:151`                     | RB Modal   | Notifications side panel             | Sheet                            | Slides from the side; Clear all; a second notifications UI exists (`NotificationPanel.tsx`) |
| `employee/attendance/personal/views/overview/MarkAttendance.tsx:1025`       | MUI Dialog | Check in on a map                    | FormDialog `footer`              | Google map; own header; dead `attendance-modal` class                                       |
| `employee/increment/components/IncrementDetailDialog.tsx:27`                | MUI Dialog | Increment details                    | FormDialog (read-only)           | —                                                                                           |
| `employee/MeetingAttendeesDialog.tsx:210`                                   | MUI Dialog | Record meeting attendance            | FormDialog `sm`                  | —                                                                                           |
| `employee/MeetingRemindersDialog.tsx:206`                                   | MUI Dialog | Meeting reminders                    | FormDialog `sm`                  | —                                                                                           |
| `employee/meetings/tabs/MeetingsConfigureTab.tsx:472`                       | MUI Dialog | Add or edit a meeting option         | FormDialog `sm`                  | —                                                                                           |
| `employee/meetings/tabs/MeetingsConfigureTab.tsx:517`                       | MUI Dialog | Add or edit a meeting option         | FormDialog `sm`                  | —                                                                                           |
| `employee/salary/admin/MonthlySalary.tsx:799`                               | MUI Dialog | Open one salary in the payroll table | FormDialog `2xl` `modal={false}` | Hosts the whole SalaryView, which opens dialogs of its own; z 1040; focus trap off          |
| `employee/salary/admin/views/salary-configuration/DeductionMaster.tsx:1357` | MUI Drawer | Deduction change history             | Sheet                            | 278 lines of list rendering                                                                 |
| `employee/tasks/components/TaskFilterDrawer.tsx:125`                        | MUI Drawer | Filter tasks                         | FilterSheet (kit)                | 15 menu items across selects                                                                |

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

### B. Already on Base UI (161)

#### Kit Dialog and AlertDialog used directly (19)

| File                                                               | Built with  | What it is for                     | Move to                     | Keep / watch                                                  |
| ------------------------------------------------------------------ | ----------- | ---------------------------------- | --------------------------- | ------------------------------------------------------------- |
| `modules/common/components/PerOrgPrefixSettings.tsx:641`           | Dialog      | How auto-numbering works           | FormDialog (read-only) `sm` | Info only                                                     |
| `modules/common/components/SecurityPin/SecurityPinHost.tsx:91`     | Dialog      | Ask for the security PIN           | Dialog (stays)              | Opens over any dialog; other dialogs must not steal its focus |
| `modules/project-gallery/GalleryDialogs.tsx:117`                   | Dialog      | Delete photos                      | ConfirmDialog `delete`      | Hand-built copy of ConfirmDialog                              |
| `modules/project-gallery/GalleryDialogs.tsx:174`                   | Dialog      | Create an album                    | FormDialog `sm`             | No discard question today                                     |
| `modules/project-gallery/GalleryDialogs.tsx:235`                   | Dialog      | Pick a cover photo                 | Dialog (stays)              | Picture grid                                                  |
| `modules/project-gallery/MediaViewer.tsx:78`                       | Dialog      | View photos, videos and files      | Dialog (stays)              | Full-size viewer with its own controls                        |
| `pages/billing/project/BillDialogs.tsx:349`                        | Dialog      | Raise a proforma                   | FormDialog `lg`             | 208 lines, tabs. No discard question today                    |
| `pages/billing/project/BillDialogs.tsx:703`                        | Dialog      | Record a payment                   | FormDialog `lg`             | No discard question today                                     |
| `pages/billing/project/BillDialogs.tsx:968`                        | Dialog      | Split a payment across bills       | FormDialog `lg`             | Live allocation meter. No discard question today              |
| `pages/billing/project/BillDocumentDialog.tsx:41`                  | Dialog      | View or edit a bill document       | Dialog (stays)              | Hosts a whole page                                            |
| `pages/billing/project/ProformaApprovalDialog.tsx:69`              | AlertDialog | Approve or reject a proforma       | ConfirmDialog               | Hand-built from AlertDialog parts                             |
| `employee/companies/companies/components/CompanyCatalogue.tsx:427` | Dialog      | Rename a catalogue                 | FormDialog `sm`             | —                                                             |
| `employee/companies/companies/components/CompanyCatalogue.tsx:459` | Dialog      | Delete a catalogue                 | ConfirmDialog `delete`      | Hand-built copy of ConfirmDialog                              |
| `employee/meetings/MomPdfPreviewDialog.tsx:71`                     | Dialog      | Preview minutes as PDF             | Dialog (stays)              | PDF pages, download, share                                    |
| `employee/meetings/SiteReportPreviewDialog.tsx:71`                 | Dialog      | Preview a site report              | Dialog (stays)              | Page preview, download, share                                 |
| `employee/meetings/tabs/MeetingsOverviewTab.tsx:486`               | Dialog      | Mark yourself absent with a reason | ConfirmDialog + reason      | —                                                             |
| `employee/MeetingViewModal.tsx:103`                                | Dialog      | Meeting details                    | FormDialog (read-only) `sm` | Loading and not-found states                                  |
| `components/common/share/ShareDialog.tsx:340`                      | Modal       | Share a link or file               | Done 30 Dec: Modal `MD`     | Shared component with 6 stories                               |
| `components/meetings/SeriesScope.tsx:48`                           | Dialog      | This meeting, or the whole series? | ConfirmDialog + radio       | Returns a promise                                             |

#### Kit ConfirmDialog (15)

| File                                                                  | Question                                    | Move to       | Variant |
| --------------------------------------------------------------------- | ------------------------------------------- | ------------- | ------- |
| `modules/common/components/SecurityPin/SecurityPinResetButton.tsx:33` | Reset their security PIN?                   | Already right | delete  |
| `modules/platform/PlatformHomePage.tsx:612`                           | Disable this operator?                      | Already right | warning |
| `modules/platform/PlatformHomePage.tsx:628`                           | Reset authenticator?                        | Already right | warning |
| `modules/platform/PlatformSettingsPage.tsx:796`                       | Deactivate this plan?                       | Already right | delete  |
| `modules/platform/PlatformSupportPage.tsx:572`                        | Cancel this request? / End support session? | Already right | warning |
| `modules/platform/PlatformTenantDetailPage.tsx:584`                   | Suspend …?                                  | Already right | warning |
| `modules/platform/PlatformTenantDetailPage.tsx:594`                   | Reactivate …?                               | Already right | confirm |
| `modules/platform/PlatformTenantDetailPage.tsx:603`                   | Resend Owner password-setup email?          | Already right | confirm |
| `modules/project-spec/SpecTemplatesSection.tsx:100`                   | Delete …?                                   | Already right | delete  |
| `pages/admin/settings/DeveloperMfaPanel.tsx:502`                      | Remove MFA for …?                           | Already right | delete  |
| `employee/attendance/admin/views/overview/AllLeaveRequest.tsx:449`    | Revoke this leave?                          | Already right | delete  |
| `employee/components/OnboardingsInProgress.tsx:90`                    | Cancel onboarding of …?                     | Already right | delete  |
| `employee/recruitment/InterviewsPanel.tsx:544`                        | Cancel this interview?                      | Already right | warning |
| `employee/recruitment/PipelineView.tsx:571`                           | Move to …?                                  | Already right | confirm |
| `employee/reimbursement/views/SubmissionsTable.tsx:479`               | Editing will reset approval                 | Already right | warning |

#### Kit FullscreenWizard, OptionPickerDialog, Sheet, FilterSheet, and StatDetailModal (14)

| File                                                                   | Built with            | What it is for                     | Move to                     | Keep / watch                                    |
| ---------------------------------------------------------------------- | --------------------- | ---------------------------------- | --------------------------- | ----------------------------------------------- |
| `modules/common/components/BiometricDevicesModal/index.tsx:733`        | Sheet                 | Punches from a biometric device    | Sheet                       | Done                                            |
| `pages/dashboard/DashboardDailyAttendanceOverview.tsx:1708`            | StatDetailModal       | People behind an attendance figure | FormDialog (read-only) `xl` | Search and sort in the header; Back             |
| `employee/attendance/admin/views/overview/Overview.tsx:1486`           | StatDetailModal       | People behind an attendance figure | FormDialog (read-only) `xl` | Search and sort in the header; Back to category |
| `employee/companies/companies/components/CompaniesBranchForm.tsx:420`  | FullscreenWizardModal | Add or edit a client branch        | FullscreenWizard            | Done                                            |
| `employee/companies/companies/components/NewCompanyForm.tsx:1013`      | FullscreenWizardModal | Add or edit a company              | FullscreenWizard            | Done                                            |
| `employee/companies/companies/components/SubCompanryForm.tsx:720`      | FullscreenWizardModal | Add or edit a sub-company          | FullscreenWizard            | Done                                            |
| `employee/companies/contacts/components/ClientContactsForm.tsx:707`    | FullscreenWizardModal | Add or edit a contact              | FullscreenWizard            | Done                                            |
| `employee/courtesy-desk/components/DrivesList.tsx:426`                 | FilterSheet (adapter) | Filter gift runs                   | FilterSheet (kit)           | Already draws the kit sheet; swap the import    |
| `employee/courtesy-desk/components/GiftRunFilterSheet.tsx:43`          | FilterSheet (adapter) | Filter recipients                  | FilterSheet (kit)           | Same                                            |
| `employee/courtesy-desk/components/PeopleGroupsList.tsx:302`           | FilterSheet (adapter) | Filter people groups               | FilterSheet (kit)           | Same                                            |
| `employee/entity/detail/ProjectStatusControl.tsx:114`                  | OptionPickerDialog    | Change project status              | OptionPickerDialog (kit)    | Done; date and checkbox under the options       |
| `employee/leads/lead/LeadWizardModal.tsx:2893`                         | FullscreenWizardModal | Add or edit a lead                 | FullscreenWizard            | Done                                            |
| `employee/reimbursement/components/payment/PaymentDetailDrawer.tsx:54` | Sheet                 | Payment details                    | Sheet                       | Done                                            |
| `modules/audit/VersionHistory.tsx:42`                                  | Sheet                 | Compare two versions               | Sheet                       | Done                                            |

#### Kit FormDialog (113)

| File                                                                                                  | Title                                                    | Size             | Uses                                                              |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ---------------- | ----------------------------------------------------------------- |
| `modules/accounts/components/settings/cards/SignInMethod.tsx:133`                                     | Change Password                                          | default          | form, asks before discarding                                      |
| `modules/common/components/BiometricDevicesModal/index.tsx:592`                                       | Biometric devices                                        | xl               | no `formId`: Close button only, `tone` (no effect)                |
| `modules/common/components/BiometricDevicesModal/index.tsx:647`                                       | Edit device / Add device                                 | default          | form, asks before discarding, `tone` (no effect)                  |
| `modules/common/components/BiometricDevicesModal/index.tsx:779`                                       | Backfill past punches                                    | sm               | form, `tone` (no effect)                                          |
| `modules/common/components/BranchEmployeesModal/index.tsx:61`                                         | Employees of a branch                                    | lg               | no `formId`: Close button only, `tone` (no effect)                |
| `modules/common/components/FormSchemaManager/index.tsx:318`                                           | Manage form fields                                       | 2xl              | form, asks before discarding, `footerStart`, `tone` (no effect)   |
| `modules/common/components/Graphs.tsx:2337`                                                           | Approval Status                                          | lg               | no `formId`: Close button only                                    |
| `modules/common/components/SecurityPin/SecurityPinRowChip.tsx:80`                                     | PIN for one row                                          | sm               | no `formId`: Close button only                                    |
| `modules/common/components/SecurityPin/SupportAccessPolicyChip.tsx:55`                                | Support Access                                           | default          | no `formId`: Close button only                                    |
| `modules/employee/salary/AddEditIncrementDialog.tsx:247`                                              | Edit Increment / Add Increment                           | default          | form, asks before discarding                                      |
| `modules/platform/PlatformHomePage.tsx:451`                                                           | Invite Sent / Invite Operator                            | default          | form, asks before discarding                                      |
| `modules/platform/PlatformHomePage.tsx:561`                                                           | Edit Operator                                            | default          | form, asks before discarding                                      |
| `modules/platform/PlatformSettingsPage.tsx:377`                                                       | Disable Authenticator                                    | default          | form, asks before discarding                                      |
| `modules/platform/PlatformSettingsPage.tsx:411`                                                       | Change Password                                          | default          | form, asks before discarding                                      |
| `modules/platform/PlatformSettingsPage.tsx:708`                                                       | Edit Plan / New Plan                                     | default          | form, asks before discarding                                      |
| `modules/platform/PlatformSupportPage.tsx:402`                                                        | New Support Session                                      | default          | form, asks before discarding, `tone` (no effect)                  |
| `modules/platform/PlatformSupportPage.tsx:505`                                                        | Activate Session                                         | default          | form, asks before discarding                                      |
| `modules/platform/PlatformSupportPage.tsx:533`                                                        | View As                                                  | default          | form, asks before discarding                                      |
| `modules/platform/PlatformTenantCreateWizard.tsx:644`                                                 | Create Tenant                                            | 2xl              | own footer, asks before discarding, subheader, `tone` (no effect) |
| `modules/platform/PlatformTenantDetailPage.tsx:519`                                                   | Edit Organization                                        | default          | form, asks before discarding                                      |
| `modules/project-spec/SpecHeadingDialog.tsx:56`                                                       | Edit a specification heading                             | lg               | form, asks before discarding                                      |
| `modules/project-spec/SpecTemplateDialog.tsx:99`                                                      | Edit specification template / New specification template | xl               | form, asks before discarding                                      |
| `pages/admin/settings/DeveloperMfaPanel.tsx:420`                                                      | Set up MFA                                               | default          | no `formId`: Close button only                                    |
| `pages/admin/settings/DeveloperMfaPanel.tsx:436`                                                      | Disable MFA                                              | sm               | form, asks before discarding, `tone` (no effect)                  |
| `pages/admin/settings/DeveloperMfaPanel.tsx:468`                                                      | Use recovery code                                        | sm               | form, asks before discarding                                      |
| `pages/billing/billing-tracker/BillingTrackerTaskDialog.tsx:137`                                      | Assign a Task                                            | sm               | form, asks before discarding                                      |
| `pages/billing/billing-tracker/TrackerActions.tsx:143`                                                | Note                                                     | sm               | form, asks before discarding, `footerStart`                       |
| `pages/billing/configure/BillingConfigurePage.tsx:234`                                                | Edit Status                                              | sm               | form, asks before discarding                                      |
| `pages/billing/configure/TaxRateSections.tsx:270`                                                     | Add or edit a tax rate                                   | sm               | form, asks before discarding                                      |
| `pages/company/Branches.tsx:779`                                                                      | Edit branch / New branch                                 | 2xl              | form, asks before discarding, section nav, `tone` (no effect)     |
| `pages/company/Designation.tsx:243`                                                                   | Edit Designation / New Designation                       | sm               | form, asks before discarding                                      |
| `pages/company/OnboardingDocs.tsx:284`                                                                | Edit Onboarding Document / New Onboarding Document       | sm               | form, asks before discarding                                      |
| `pages/company/organization/OrganizationFormModal.tsx:159`                                            | Add organization                                         | lg               | form, asks before discarding                                      |
| `pages/company/organization/OrganizationProfileForm.tsx:297`                                          | Set up organization profile / Edit organization profile  | 2xl              | form, asks before discarding, section nav                         |
| `pages/company/organization/OrganizationProfilePage.tsx:58`                                           | Branches                                                 | xl               | no `formId`: Close button only, `tone` (no effect)                |
| `pages/company/settings/ChartVisibilityModal.tsx:20`                                                  | Customize Cards Visibility                               | xl               | no `formId`: Close button only                                    |
| `pages/company/settings/RoleAccessEditor.tsx:214`                                                     | Some people have their own setting                       | lg               | own footer, asks before discarding, `tone` (no effect)            |
| `employee/attendance/admin/views/overview/PeriodAttendanceSummary.tsx:476`                            | Attendance of one person                                 | xl               | no `formId`: Close button only                                    |
| `employee/attendance/AttendanceConfig/component/AppearanceModal.tsx:15`                               | Appearance Settings                                      | xl               | no `formId`: Close button only                                    |
| `employee/attendance/AttendanceConfig/component/DailyShiftTimeModal.tsx:29`                           | Daily Shift Time                                         | 2xl              | no `formId`: Close button only                                    |
| `employee/attendance/AttendanceConfig/component/OtherSettingsModal.tsx:18`                            | Attendance Settings                                      | lg               | no `formId`: Close button only                                    |
| `employee/attendance/personal/views/overview/employee-attendance-calendar/AttendanceDayDialog.tsx:33` | Attendance on one day                                    | sm               | own footer                                                        |
| `employee/attendance/personal/views/overview/PunchIdentityDialog.tsx:120`                             | Verify it’s you                                          | sm or lg         | own footer                                                        |
| `employee/companies/companies/components/NoteModal.tsx:67`                                            | Notes                                                    | sm               | form, asks before discarding                                      |
| `employee/companies/companyConfig/components/CompanyConfigForm.tsx:201`                               | New / Edit company setting                               | sm               | form, asks before discarding                                      |
| `employee/companies/companyOverview/components/CompanyChartSettingsModal.tsx:17`                      | Company Chart Settings                                   | lg               | no `formId`: Close button only                                    |
| `employee/companies/companyOverview/components/Map.tsx:941`                                           | Report Location Issue                                    | sm               | form, asks before discarding, `tone` (no effect)                  |
| `employee/components/AppSettingsModal.tsx:632`                                                        | App Settings                                             | 2xl              | no `formId`: Close button only                                    |
| `employee/components/AppSettingsModal.tsx:649`                                                        | App Settings                                             | 2xl              | form, asks before discarding                                      |
| `employee/components/AttendanceFaceEnrollmentButton.tsx:69`                                           | Enroll attendance face                                   | lg               | no `formId`: Close button only                                    |
| `employee/components/OnboardingsInProgress.tsx:59`                                                    | Onboarding in progress                                   | lg               | no `formId`: Close button only                                    |
| `employee/CustomCalendar.tsx:275`                                                                     | Create New Holiday                                       | lg               | no `formId`: Close button only                                    |
| `employee/EmployeeAccessTab.tsx:449`                                                                  | Change role to …?                                        | default          | own footer                                                        |
| `employee/EmployeeAccessTab.tsx:466`                                                                  | Save access changes?                                     | default          | own footer                                                        |
| `employee/entity/detail/sections/TeamsSection.tsx:943`                                                | Change Execution Team / Assign Execution Team            | default, then xl | own footer, asks before discarding                                |
| `employee/kpis/common/LeaderBoardCore.tsx:1438`                                                       | Full Leaderboard                                         | lg               | no `formId`: Close button only, subheader                         |
| `employee/kpis/common/LeaderBoardCore.tsx:1470`                                                       | No Late                                                  | lg               | no `formId`: Close button only, subheader                         |
| `employee/kpis/common/LeaderBoardCore.tsx:1643`                                                       | Factor rankings                                          | lg               | no `formId`: Close button only, subheader                         |
| `employee/kpis/common/LeaderBoardCore.tsx:1684`                                                       | How KPI Score Works                                      | lg               | no `formId`: Close button only                                    |
| `employee/leads/configuration/components/MeetingScheduleModal.tsx:230`                                | New / Edit Meeting Schedule                              | xl               | form, asks before discarding                                      |
| `employee/leads/configuration/components/PaymentPlanModal.tsx:192`                                    | New / Edit Payment Plan                                  | lg               | form, asks before discarding                                      |
| `employee/leads/lead/DetailsModal.tsx:63`                                                             | New Project                                              | xl               | no `formId`: Close button only                                    |
| `employee/leads/overview/components/modals/ManageTargetModal.tsx:121`                                 | … Goals Configuration                                    | default          | form, asks before discarding, subheader                           |
| `employee/loans/admin/views/KPISettings.tsx:572`                                                      | Edit Factor                                              | default          | form, asks before discarding                                      |
| `employee/loans/admin/views/KPISettings.tsx:683`                                                      | Add Factor                                               | default          | form, asks before discarding                                      |
| `employee/loans/personal/components/PaymentChangeRequest.tsx:239`                                     | Skip Installment Payment / Custom Installment Payment    | lg               | form, asks before discarding                                      |
| `employee/loans/personal/components/PendingLoanTable.tsx:148`                                         | Loan Application Form                                    | lg               | no `formId`: Close button only                                    |
| `employee/loans/personal/views/LoanDetails.tsx:526`                                                   | Skip Installment Payment / Custom Installment Payment    | lg               | form, asks before discarding                                      |
| `employee/loans/personal/views/monthly/Monthly.tsx:337`                                               | Skip Installment Payment / Custom Installment Payment    | lg               | form, asks before discarding                                      |
| `employee/loans/personal/views/PersonalLoan.tsx:333`                                                  | Loan Application Form                                    | lg               | no `formId`: Close button only                                    |
| `employee/loans/personal/views/Rules.tsx:198`                                                         | Edit Loan Rule / New Loan Rule                           | sm               | form, asks before discarding                                      |
| `employee/meetings/AddAgendaItemsDialog.tsx:60`                                                       | Add Agenda Items                                         | lg               | form, asks before discarding, `modal={false}`                     |
| `employee/meetings/MeetingRecordsDialog.tsx:66`                                                       | Site Report                                              | lg               | no `formId`: Close button only, `modal={false}`                   |
| `employee/meetings/MeetingRecordsDialog.tsx:107`                                                      | Minutes Of Meeting                                       | 2xl              | no `formId`: Close button only, `modal={false}`                   |
| `employee/projects/configure/components/ProjectConfigForm.tsx:245`                                    | New / Edit project setting                               | sm               | form, asks before discarding                                      |
| `employee/recruitment/AddToRoleDialog.tsx:68`                                                         | Add to a Role                                            | sm               | form                                                              |
| `employee/recruitment/ApplicationsDrillDown.tsx:77`                                                   | Applications behind a figure                             | xl               | no `formId`: Close button only                                    |
| `employee/recruitment/CandidateDrawer.tsx:187`                                                        | Candidate details                                        | xl               | no `formId`: Close button only                                    |
| `employee/recruitment/InterviewsPanel.tsx:455`                                                        | Reschedule Interview / Schedule Interview                | default          | form                                                              |
| `employee/recruitment/InterviewsPanel.tsx:558`                                                        | Interview Scorecard                                      | sm               | form                                                              |
| `employee/recruitment/PipelineView.tsx:587`                                                           | Move to a stage                                          | sm               | own footer                                                        |
| `employee/recruitment/PipelineView.tsx:644`                                                           | Interviews                                               | lg               | no `formId`: Close button only                                    |
| `employee/recruitment/PipelineView.tsx:658`                                                           | Offer                                                    | default          | no `formId`: Close button only                                    |
| `employee/recruitment/PostingsView.tsx:319`                                                           | Posting preview                                          | xl               | no `formId`: Close button only                                    |
| `employee/recruitment/RecruitmentVersionHistoryDialog.tsx:29`                                         | Version history                                          | default          | no `formId`: Close button only                                    |
| `employee/recruitment/ScorecardTemplateSection.tsx:262`                                               | New / Edit scorecard                                     | default          | form                                                              |
| `employee/reimbursement/components/payment/RecordPaymentModal.tsx:153`                                | Confirm payment run / Confirm payment                    | default          | own footer                                                        |
| `employee/reimbursement/components/QueryConversation.tsx:434`                                         | Conversation                                             | default          | no `formId`: Close button only                                    |
| `employee/reimbursement/components/ReimbursementFormDialog.tsx:133`                                   | Reimbursement form                                       | lg               | form, asks before discarding                                      |
| `employee/reimbursement/components/ResubmitConfirmDialog.tsx:42`                                      | Resubmit for approval / Save changes                     | default          | own footer                                                        |
| `employee/reimbursement/components/VersionHistoryDialog.tsx:229`                                      | Version history                                          | default          | no `formId`: Close button only                                    |
| `employee/reimbursement/shared/ReimbursementBatchShared.tsx:145`                                      | Reject with a reason                                     | sm               | form, `tone` (no effect)                                          |
| `employee/reimbursement/shared/ReimbursementBatchShared.tsx:665`                                      | Submission details                                       | xl               | own footer                                                        |
| `employee/reimbursement/views/admin/Settings.tsx:287`                                                 | Edit Reimbursement Category / New Reimbursement Category | default          | form, asks before discarding                                      |
| `employee/reimbursement/views/SubmissionsTable.tsx:405`                                               | Submission details                                       | xl               | no `formId`: Close button only                                    |
| `employee/salary/admin/PayrollRunExclusionsDialog.tsx:66`                                             | Employees not paid in this run                           | lg               | no `formId`: Close button only                                    |
| `employee/salary/admin/views/salary-configuration/CustomRules.tsx:268`                                | Edit a custom rule                                       | default          | form, asks before discarding                                      |
| `employee/salary/admin/views/salary-configuration/deduction-rules/DeductionFormDialog.tsx:53`         | Deduction rule form                                      | (passed in)      | form, asks before discarding                                      |
| `employee/salary/admin/views/salary-configuration/GrossPayDistribution.tsx:344`                       | Edit Distribution Category / New Distribution Category   | default          | form, asks before discarding                                      |
| `employee/salary/personal/views/my-salary/DeductionDistributionModal.tsx:408`                         | Modify Deductions                                        | lg               | no `formId`: Close button only                                    |
| `employee/tasks/calender/component/TeamForm.tsx:445`                                                  | Edit Team / Add New Team                                 | lg               | own footer                                                        |
| `employee/tasks/calender/component/TeamForm.tsx:744`                                                  | Add Team Member                                          | default          | own footer                                                        |
| `employee/tasks/configure/components/TaskConfigForm.tsx:294`                                          | New / Edit task setting                                  | sm or default    | form, asks before discarding                                      |
| `employee/tasks/employeTeamLevel/components/FormModal/FormModal.tsx:156`                              | Employee level or team form                              | lg               | form, asks before discarding, `footerStart`                       |
| `pages/my-team/Delegations/DelegationsTable.tsx:136`                                                  | Create Delegation                                        | lg               | form, asks before discarding                                      |
| `components/calendar/AppearanceSettingForm.tsx:81`                                                    | Appearance setting                                       | default          | form, asks before discarding                                      |
| `components/common/icon-picker/IconPickerModal.tsx:170`                                               | Choose Lucide Icon                                       | lg               | own footer                                                        |
| `components/meetings/MeetingsArchive.tsx:181`                                                         | Archive                                                  | default          | no `formId`: Close button only                                    |
| `components/meetings/MeetingsDayDialog.tsx:76`                                                        | Meetings on one day                                      | default          | own footer                                                        |
| `components/meetings/ProjectMeetingAnalytics.tsx:231`                                                 | Total meeting cost                                       | lg               | no `formId`: Close button only                                    |
| `modules/payroll/components/modals/GrossDistributionModal.tsx:38`                                     | Modify Gross Distribution                                | lg               | no `formId`: Close button only                                    |
| `modules/payroll/components/modals/PaymentModal.tsx:180`                                              | Edit Transaction / Record Payroll Payout                 | xl               | no `formId`: Close button only                                    |
| `modules/payroll/components/modals/PayrollLockDialog.tsx:128`                                         | Lock or unlock payroll                                   | sm               | form                                                              |
