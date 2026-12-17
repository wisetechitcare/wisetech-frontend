# The WiseTech UI kit — read this before writing any component

**The rule: search here first. If it exists, use it. If it doesn't, build it *here*, not in your feature.**

> **Direction (ADR-001, amended 2026-10-27):** this kit *is* the WiseTech design system — owned code, moving onto
> Base UI primitives (React Aria for date, time and number fields) + Tailwind v4 behind the same public API.
> The v2 components live in `src/ds` and are catalogued in Storybook (`pnpm storybook`). Screens import UI from this barrel only.
> Rules and roadmap: [`docs/DESIGN_SYSTEM_DECISION.md`](../../../../../../docs/DESIGN_SYSTEM_DECISION.md).

This file exists because that rule kept being broken — not out of disagreement,
but because "the existing component" had no index. People searched one folder,
found nothing, and wrote their own. The result was four close buttons, three
dropdowns, nine hand-rolled icon buttons and a filter control living inside a
payroll page that three other features imported across.

## North star (enterprise SaaS)

**One Design System → one public API.** Product UI is **MUI-powered** (forms,
dialogs, selects, tables, a11y, density). **Tailwind** is for layout and
utilities on the **same tokens** — not a second Field/Select/Button library.

| Do | Don't |
|----|--------|
| Import labelled controls from this barrel (`WtField`, `WtFieldFormik`, …) | Invent a TW form kit or hand-roll `TextField`+`MenuItem` |
| Use `ui/tw` only on screens already on that twin (e.g. calendar chrome) | Expand `ui/tw` with parallel form controls |
| Align new work to shared tokens / theme | Hardcode surface hex; grow dual APIs forever |

Direction: finish DRY on this kit; shrink `ui/tw` duplicates over time.

## Where things are

| Path | What it is |
|---|---|
| `@app/modules/common/components/ui` | **The barrel. Import from here.** MUI-based **product** kit. |
| `…/ui/tw/` | Tailwind twin (zero MUI) — **narrow**; layout/calendar primitives. Same names, *different props* — do not grow. |
| `@app/modules/common/inputs/` | Legacy Formik adapters (`DropdownInput`, …) — prefer `WtFieldFormik`. |
| `@app/theme/wisetechTheme.ts` | MUI theme. `githubDark.ts` is the dark palette SSOT. |

⚠️ **The two kits are not interchangeable.** `WtIconButton` takes a numeric
`size` in `tw/` and MUI's `sx` in the MUI kit. Pick the kit your screen is
already on and stay in it. **New settings/config/forms use this MUI kit** —
that is what `LeavePolicyModal` and `SandwhichLeave`, the visual benchmarks,
are built from.

## Component index — use these, do not reinvent

| Need | Use | Never |
|---|---|---|
| Button (any labelled CTA) | **`WtButton`** — see recipe matrix below | raw MUI `<Button>`, Bootstrap `btn-*`, `<button className="btn">`, ad-hoc hex CTAs, a second “global” button |
| Icon action | `WtIconButton` | a hand-rolled `<button>` with `place-items-center` |
| Edit / delete / share on a row, card or chip | `ActionIconButton` (`size="sm"` in chips; `tone="success"` for share/send; `icon=` for a non-font glyph). Hover = kit `tintedIconSurfaceSx` (aside darken-to-icon-colour) — same as `WtIconButton` | a `bi bi-pencil` / `fab fa-whatsapp` in a bare `<button>`; per-screen hover sx |
| Brand logo glyph (WhatsApp…) | `WhatsAppIcon` from `brandIcons` | `KTIcon iconName="whatsapp"` — the duotone font paints its first layer at 40% opacity, so the mark washes out |
| Close (×) | `WtCloseButton` (`ui/tw/WtCloseButton`) | a `&times;` in an `IconButton` |
| **Any labelled input** (text, number, textarea, select) | **`WtField`** | `InputLabel` + `Select`/`TextField` assembled by hand |
| Labels that rest **inside** the empty field and float up on focus/value (placeholder-as-label) | Wrap the form in **`<FloatingLabels>`** — `WtField`, `TextInput`, `DropDownInput`, `MultiSelectWithInlineCreate`, `WtPhoneField` and the map search follow it; wrap any other control in **`FloatingLabelFrame`** | a per-screen CSS transform on `.MuiInputLabel-root`, or a hand-rolled absolutely-positioned label |
| **Labelled select in a Formik form** | **`WtFieldFormik`** | inventing Formik + select glue, or new wrappers |
| **An amount of money** (salary, fee, expense) | **`WtMoneyField`** (a `WtField` with the currency inside the frame and a live money read-back) | a number box with the unit in its label — "CTC (LPA)", "Lakhs per year" |
| Toolbar filter | `ToolbarFilterSelect` + `FILTER_TONES` (a `WtField` adapter) | a bespoke `<select>` or `FormControl` |
| Multi-select + “+ Add” | `MultiSelectWithInlineCreate` (`externalCreate` when parent owns the modal; uses `addOption` under the hood) | raw `react-select` multi |
| “+ Add …” on any labelled select | `addOption={{ onAdd, label? }}` (`WtAddOption`) | a hand-rolled button beside the field |
| Currency glyph / code / formatter | `CurrencySymbol` + `useCurrency()` (`hooks/useCurrency`) | `KTIcon iconName="dollar"`, a typed-in `₹`, or `{ style: 'currency', currency: 'INR' }` inline |
| **Avatar** (employee, user, contact, attendee, company logo) | **`SmartAvatar`** (`@/ds/ui/smart-avatar`) — THE avatar: pass the photo/logo as `src` (empty/broken falls back to initials), the full `name`, the id as `seed`; `decorative` when the name is printed beside it; `fit="contain"` for logos. `avatarInitials(name)` is the one initials rule | MUI `Avatar`, Metronic `symbol` / `symbol-label` initials tiles, gender cartoons (`getAvatar` fallbacks, `media/svg/avatars/*`, `blank.png`, `300-*.jpg`), `ui-avatars.com` (sends names to a third party) |
| Tooltip / hint on hover | **`Tooltip`** / `InfoTooltip` (`@/ds/ui/tooltip`); wrap a DISABLED button in a `<span tabIndex={0}>`; empty `content` shows nothing | MUI or react-bootstrap `Tooltip`, or a bubble built by hand |
| Small panel opened from a control (filter, quick add) | **`Popover`** (`@/ds/ui/popover`) | MUI `Popover`, or an absolutely-positioned box with its own outside-click listener |
| Hover on a tinted tile / card | `hoverTileSx(trio, dark)` | another `'&:hover': { transform: 'translateY(-2px)' }` — 61 files have their own |
| Dropdown ENGINE (multi / creatable / avatar) | `WtSelect` — **inside adapters only** | `react-select` from a feature file |
| Legacy Formik select (avatar / colour / +Add) | `DropdownInput` — **do not expand**; prefer `WtFieldFormik` | a third labelled API |
| Header company/branch switcher | `SelectInput` (thin `WtSelect` adapter) | a new select component |

**Migrating a legacy select?** Use-case → reference file table: [`docs/bootstrap-to-kit-migration.md` §3](../../../../../../docs/bootstrap-to-kit-migration.md) (Dropdown benchmarks).
| Toggle | `WtSwitch` / `WtSwitchField` | raw `<Switch>`, `.form-switch` |
| Checkbox | `WtCheckbox` / `WtCheckboxField` (`WtControlLabel` for switch+label rows). Look is also themed on `MuiCheckbox` app-wide. | inventing a second checkbox style per screen |
| Dialog | `GlassDialog` + the kit's **`BrandHeader`** (`preset="form"` / `"workspace"` for height) | react-bootstrap `<Modal>`; hand-rolled `maxHeight` vh |
| Unsaved form exits | `ConfigureFormDialog` / `WtFormDialog` with explicit `dirty`; `useUnsavedChangesGuard` for custom shells; `UnsavedChangesModal` only as a compatibility wrapper for legacy Bootstrap forms | Calling `onClose` directly for a dirty form |
| Dialog footer (Cancel + Submit) | **`GlassDialogActions`** (SSOT; or leave `ConfigureFormDialog` / `WtFormDialog`) | hand-rolled `DialogActions sx={{ px, py, borderTop }}`; Bootstrap Cancel/`btn-light` pairs |
| Dialog form card | `FormSection` + `FORM_SPACE` | local `GlassSurface` + `SectionHead` stacks with magic gaps |
| Surface / card | `GlassSurface` / `GlassCard` | `<div className="card">` |
| Right-side supporting workspace | `WtSheet` | Feature-local `Drawer` shells for filters/history |
| **Table filters** | **`FilterSheetButton`** (via MaterialTable `renderToolbarIconActions`) + **`FilterSheet`** (draft state, Reset-applies, Apply). Set `enableFilters={false}` on the table. Reference: courtesy-desk `DrivesList.tsx` | selects in `renderTopToolbarRightActions`, a filter bar above the table, MRT head filters |
| Config section | `SettingsSection` (optional `count` chip) | a `GlassSurface` with your own accent + header |
| Config masters (CRUD lists) | **`MasterListSection`** — `ConfigSectionCard` + **`ConfigColorChip`** grid (+ injected fetch/create/update/delete) | per-feature GlassCard masters grids; vertical drag-row forks |
| Compact configure value row (colour + name + actions) | **`ConfigColorChip`** + **`ConfigChipGrid`** | hand-rolled `#f7f8fa` / `#ffffff` chip tiles; forked NameChip/ColorChip |
| Reorder list engine | **`ReorderableGroup` + `DragHandle`** (also on this barrel) | up/down buttons; deep import only from `components/ReorderableGroup` |
| Row action tone from Trio | `trioToActionTone(TRIO.rose)` → `ActionIconButton` | mapping accents per screen |
| Summary stat | `StatTile` | a bespoke number-in-a-box |
| Entity detail / Review card (identity, header band, label/value rows) | `EntityIdentityHeader`, `DetailCard`, `KeyValueRow`/`KeyValueList`, `SectionDivider`, `DetailGrid` — see Entity detail below | `DetailPageComponents.tsx` in new work; a second identity header row |
| Chip / badge (status **and** meta) | `Badge` from `@/ds/ui/badge` — see chip recipe below | Private `MetaPill`, Bootstrap `badge`, hand-rolled muted pills |
| Exclusive 2–5 way **named** choice (status, period) | `SegmentedControl` | a row of outlined pills / `ToggleButtonGroup` |
| Boolean setting | `WtChoiceField variant="switch"` | Yes/No segmented controls |
| Short exclusive choice | `WtChoiceField variant="segmented"` | bespoke radio/pill groups |
| Consequential exclusive choice | `WtChoiceField variant="cards"` | cards without native radio semantics |
| More than four options | `WtFieldFormik` select/picker | a crowded segmented row |

### Choice-field recipe

`WtChoiceField` is the Formik adapter for the shared native choice primitive. Use
`switch` for booleans, `segmented` for short exclusive values, and `cards` when
the choice needs descriptions or stronger visual separation. Every option remains
a native checkbox/radio input, so keyboard navigation and screen-reader semantics
do not depend on the visual treatment.

```tsx
<WtChoiceField
  name="gender"
  label="Gender"
  variant="segmented"
  required
  editMode={isEditMode}
  options={genderOptions}
  orientation="column"
/>

<WtChoiceField
  name="tdsEnabled"
  label="Additional TDS"
  variant="switch"
  clearRevealOnDisable
  clearOnDisable={["tdsType", "tdsAmount"]}
  reveal={<TdsFields />}
/>
```

`clearOnDisable` is the dependent Formik path list; `clearRevealOnDisable`
controls whether the list is applied when a switch changes from on to off.
Changed markers are opt-in through `editMode` and disappear after Formik
`resetForm`; create forms do not show them.
| Same data, different **layout** (cards / list / board) | **Typed wrappers** — `CardsListViewSwitch`, `BoardListViewSwitch`, `GridListViewSwitch`, `CardsTableViewSwitch`, `KanbanTableViewSwitch`, `DmsViewSwitch`. Glyphs **only** from `VIEW_MODE_ICONS` (same purpose → same icon). Track/cell: `viewModeSwitchTrackSx` / `viewModeSwitchButtonSx` | hand-rolled `bi-grid` / `element-11` / `btn-group` List/Cards / private `ViewToggle` |
| Icon tile | `IconBox` | a styled `<div>` around a `KTIcon` |
| List / collection cards | **`EntityCard`** (title / subtitle / status / tags / actions) inside capped **`AutoGrid`**; raw **`GlassCard`** only when the layout is not an entity | Bootstrap `card`; hand-rolled title+chip stacks; unbounded `auto-fit`+`1fr` stretch; per-page grid forks |
| Reorder (standalone) | `ReorderableGroup` + `DragHandle` | up/down buttons |
| Icon choice | `IconPicker` | an inline grid of buttons |
| Colour choice | `WtColorPicker` | `<input type="color">`, an inline swatch grid |
| Single-select modal | `OptionPickerDialog` | a bespoke option list |
| Date / time | Kit `DatePickerField` / `DateRangePickerField` / `TimePickerField` / `MonthPickerField` (`@/ds/ui`) | `<input type="date">`, `type="time"`, `type="month"` |
| Wizard | `WtStepper` | hand-rolled circles |
| Full-window wizard host | `WtWizardDialog` with an explicit `title` and `EnterpriseFormWizard` content | feature-local fullscreen shells or missing dialog labels |

| Short master create/edit dialog | **`ConfigureFormDialog`** + `WtFieldFormik` | Bootstrap `Modal` + hand-rolled C/FONT/SP fields |
| Long multi-section form dialog | **`WtFormDialog`** | a private modal layout per feature |
| Page / section loading block | **`PageLoader`** (also `@app/modules/common/utils/Loader`) | Bootstrap `spinner-border` / `react-bootstrap` Spinner |
| Inline / button busy indicator | MUI `CircularProgress` size 14–18 | a second spinner component |
| PIN / one-time code | `PinInput` (masked by default; `masked={false}` for an emailed code; `shakeKey` to shake on a wrong entry) | `<input type="password">` — the browser saves and autofills it, which defeats a PIN meant to prove who is at the keyboard |
| Toast / confirm | `toast` / `confirmDialog` / `alertDialog` | react-toastify directly; SweetAlert (removed, blocked by ESLint) |
| User data inside an `html:` string | ``safeHtml`…${name}…` `` (or `escapeHtml(v)` for a generated list) | a plain template literal — see below |
| Explanation inside a form or panel (why it is closed, what to fix first, what will happen) | `InlineNotice` (toned, `TRIO`) / `InlineHint` (quiet info line) | a Bootstrap `.alert` div with hard-coded hex, or a private `Notice` per screen |
| Employee picker | `EmployeeSelectionDialog` | a bespoke picker |
| Org filter data | `useOrgScope` | re-deriving an org list per feature |

## Icons

- Static icon: import it from `lucide-react` and size it with a px class (`size-[18px]`); never an `<Icon>` wrapper or an icon barrel.
- Icon whose name is data (DB column, persisted config): `DynamicIcon` from `@/ds/ui/dynamic-icon`; unknown names render nothing and warn in DEV.
- Shared components that accept `icon` type it `IconSource` and render it with `IconSlot` (same file). `IconSlot` is for those internals only, never call sites.
- `pnpm lint:icons:baseline` is only ever re-run to SHRINK the list.

## Buttons — one public API (`WtButton`)

Wizard close ownership: `WtWizardDialog` confirms dirty closes by default.
Use `closeGuard="host"` only when `onClose` already confirms unsaved values or
pending uploads. Employee, candidate, and job hosts use this mode; company and
contact keep the dialog guard. Browser-route blocking remains a separate guard.

Fullscreen wizard identity is progressive, not replaceable chrome:
`WtWizardDialog` defaults to the WiseTech gradient entity header, and grouped
flows retain the navy progress card, compact timeline rail, and branded section
keyline. Use `headerVariant="plain"` or `showHeader={false}` only for an
intentionally quiet editor—not as a migration shortcut.

**Global default:** compact, flat accent (`tone="accent"`, `size="small"`,
`flat`). This is the shared default for labelled actions. Opt into a larger,
high-emphasis navy CTA with `tone="primary" flat={false} size="medium"`; Cancel
remains white `ghost`. Sandwich Add Rule (`GlassDialogActions`) is the visual
benchmark. Do **not** invent a second global button, gold Cancel, or
yellow-on-navy primary. Appearance may theme other chrome; these recipes stay.

| Need | Use |
|------|-----|
| Standard action | `WtButton` (default compact, flat accent) |
| High-emphasis Create / Save / Submit | `WtButton tone="primary" flat={false} size="medium"` |
| Cancel / Close secondary | `WtButton ghost` |
| Header Add on gradient | `WtButton inverted` |
| Delete / destructive | `WtButton tone="danger"` |
| Success confirm | `WtButton tone="success"` |
| Adjacent toolbar CTAs | `WtButton` defaults already use the compact, flat recipe |
| Icon-only circle/square | `WtIconButton` / `ActionIconButton` / `WtCloseButton` |
| Dialog Cancel + Submit | **`GlassDialogActions`** (not hand-rolled `DialogActions`) |

**Never in feature code:** raw MUI `<Button>`, Bootstrap `btn` / `btn-primary` /
`btn-light`, `<button className="btn …">`, or ad-hoc `#1E3A8A` / maroon CTA hex.
Migrate remaining screens one surface per PR — see
[`docs/bootstrap-to-kit-migration.md`](../../../../../../docs/bootstrap-to-kit-migration.md) §2.

`ConfigureFormDialog` / `WtFormDialog` already ship matching Cancel/Submit
`WtButton`s; leave those. New form dialogs prefer `GlassDialogActions`.

Do **not** expand `ui/tw/Buttons.tsx` — narrow twin for surfaces already on TW;
new forms stay on this MUI kit.

## Chips / badges — `Badge` from `@/ds/ui/badge` (**`ToneChip` deprecated**)

> **Migration complete (2026-12-09).** All app pages now import `Badge` from `@/ds/ui/badge`.
> `ToneChip` carries a `@deprecated` JSDoc — your IDE will show a strikethrough; no new imports.

**Use `Badge` for every status, identity and count label.** Do **not** invent a private `MetaPill`,
muted `<Box>`, or Bootstrap `badge`.

| Need | Use |
|------|-----|
| Semantic status (Approved / Draft / Absent) | `<Badge variant="success\|warning\|danger\|info\|brand\|neutral">` |
| Category / identity (leave type, department) | `<Badge variant="blue\|rose\|amber\|cyan\|purple\|indigo\|green\|slate">` |
| Admin-configured colour | `<Badge variant="custom" style={{ '--tone': hex } as React.CSSProperties}>` |
| With dot indicator | add `dot` prop |
| With icon child | add Lucide icon as first child + `className="gap-1.5"` |
| Interactive / clickable | `render={<button type="button" disabled={x} onClick={fn} />}` + `className="cursor-pointer disabled:opacity-50"` |
| Dot + label live status | `StatusBadge` (payroll) or kit `Badge` directly |

```tsx
<Badge variant="success">Published</Badge>
<Badge variant="neutral">Mumbai</Badge>
<Badge variant="cyan">Remote</Badge>
<Badge variant="custom" style={{ '--tone': '#7C3AED' } as React.CSSProperties}>Casual Leave</Badge>
```

## Cards + grids — capped `AutoGrid`

Entity list cards are **`EntityCard`** inside **`AutoGrid`**. Default tracks use
`auto-fill` with a **~400px max** and left alignment so sparse lists do not
stretch one card full-bleed. Pass `stretch` only when tiles must absorb leftover
width. Reach for raw **`GlassCard`** only when the surface is not a titled
entity (settings tiles, ad-hoc chrome).

```tsx
<AutoGrid min={320}>
  {items.map((i) => (
    <EntityCard
      key={i.id}
      icon="briefcase"
      iconTrio={TRIO.blue}
      title={i.title}
      subtitle={i.ref}
      status={{ label: i.statusLabel, tone: i.statusTone }}
      tags={[{ label: `${i.filled}/${i.headcount} filled`, tone: 'brand' }]}
      actions={canWrite ? <ActionIconButton … /> : undefined}
      onClick={canWrite ? () => open(i) : undefined}
    />
  ))}
</AutoGrid>
```

**Never:** Bootstrap `card`, a feature-local `gridTemplateColumns` fork, or a
second chip/pill next to `ToneChip` on the same card.

## Entity detail — the Employee Details look, rebuilt here

Detail screens and the wizard Review step share one look: per-section tone
(`TRIO`) + KT icon in an `IconBox`, a card header band, and label/value rows.
Rules: [`docs/wizard-ux-contract.md` §15](../../../../../../docs/wizard-ux-contract.md).

| Need | Use | Never |
|------|-----|-------|
| Entity identity (avatar + name + meta) | **`EntityIdentityHeader`** — `variant="full"` on a detail page; `variant="compact"` in a wizard rail / Review step | a second header row under the dialog header; a per-screen avatar+name block |
| Titled section card with a header band | **`DetailCard`** (tone + KT icon + heading in `HEADING_CASE_SX`) | `GlassSurface` + hand-rolled title row |
| One label/value line | **`KeyValueRow`** | `Typography` pairs with magic widths |
| A stack of label/value lines | **`KeyValueList`** | a bespoke `<dl>` / `Grid` per screen |
| Divider between groups inside a card | **`SectionDivider`** | raw `<hr>`, Bootstrap `separator` |
| Responsive grid of `DetailCard`s | **`DetailGrid`** (single column at 360px) | a feature-local `gridTemplateColumns` |

Empty values render explicit **Not provided** / **Not set** (contract §4), not `—`.

**Legacy:** `@app/modules/detail-page/DetailPageComponents.tsx` (its own
`DetailCard`, `DetailRow`, `DetailInfoGrid`, `DetailProfileBlock`, …) is
**superseded for new work**. Existing callers keep working; its 4
identity-header copies migrate to `EntityIdentityHeader` later. Do not import
it from new files, and do not confuse its `DetailCard` with the barrel's.

**No raw `backdrop-filter` outside the kit** — `glassSx` / `GlassSurface` / `GlassDialog` follow Interface Style (`data-surface` glass | material); form canvas, fields, review and tables stay opaque.

## Dialog / form shell

| Need | Use |
|------|-----|
| Short master create/edit | **`ConfigureFormDialog`** + `WtFieldFormik` |
| Long multi-section form | **`WtFormDialog`** + `WtFormSection` |
| Settings / multi-block config | `GlassDialog` + `SettingsSection` / `FormSection` + `FORM_SPACE` |
| Height preset | `GlassDialog preset="form"` \| `"workspace"` |
| Cancel + Submit footer | **`GlassDialogActions`** (SSOT) |
| Header | the kit's **`BrandHeader`** (`@/ds/patterns/brand-header`) |

**Never:** Bootstrap `Modal`, hand-rolled `DialogActions`/`maxHeight` vh, a private modal layout per feature.

## Tables (Neighbor)

| Need | Use |
|------|-----|
| Any data table | **kit `DataTable`** (`@/ds/patterns/data-table`) |
| Actions column | **`actionsColumn`** from `…/table/columns` (header defaults to **Actions**) |
| Date column (chrono sort) | **`dateColumn`** from `…/table/columns` |
| Row multi-select | `selectable` + `selectionActions` on `DataTable` |
| Export | kit **`DataTableExport`** (`@/ds/patterns/data-table-export`) |

**Never:** page-local `<Table>`; MaterialTable / MRT; blank `header: ""` on actions. Details: Neighbors section below + KitMap.

## Empty / loading / error

| Need | Use |
|------|-----|
| Empty collection / no-match | **`WtEmptyState`** (`variant="no-match"` drops create CTA) |
| Block page/section load | **`PageLoader`** |
| List placeholder skeleton | Neighbor **`Skeleton`** |
| Button / inline busy | MUI `CircularProgress` size 14–18 |
| Fetch error with retry | `WtEmptyState variant="error"` + `onAction` |

**Never:** Bootstrap `spinner-border`, mute “nothing here” copy that only restates emptiness.

## Notice / feedback

| Need | Use |
|------|-----|
| In-form explanation | **`InlineNotice`** (toned) / **`InlineHint`** (quiet) |
| Toast / confirm / alert | kit `toast` / `confirmDialog` / `alertDialog` |
| User data inside `html:` | ``safeHtml`…${name}…` `` / `escapeHtml` |

**Never:** Bootstrap `.alert`, raw react-toastify styling, SweetAlert (removed — use ConfirmDialog / showDialog), unescaped `html:` templates.

## Date / datetime / time

All from the kit (`@/ds/ui`); usage and value formats in `docs/Cleaning-docs/COMPONENT_USAGE.md`.

| Need | Use |
|------|-----|
| Date | **`DatePickerField`** |
| Date range | **`DateRangePickerField`** |
| Date + time | `DatePickerField` + `TimePickerField` side by side |
| Time | **`TimePickerField`** |
| Month | **`MonthPickerField`** |
| Fiscal year range | `FiscalYearRangeField` |

**Never:** `<input type="date">` / unthemeable OS pickers in product forms.

## Labelled inputs — never build the pairing yourself

`WtField` is the one labelled control. A label, a field, and a hint or error, laid
out once and shared by every control type, so a select and a text box on the same
row cannot disagree about height, radius, focus ring or error colour.

```tsx
<WtField label="Rating scale" value={scale} onChange={setScale}
         options={scales} hint="How each criterion is rated" />

<WtField label="Organization" icon="bank" value={org} onChange={setOrg}
         options={orgs} tone={FILTER_TONES.blue.icon} />

{/* One prop for “+ Add …” — never invent a second button beside the field */}
<WtField
  label="Category"
  options={categories}
  value={categoryId}
  onChange={setCategoryId}
  addOption={{ onAdd: openCreateCategory, label: 'Add New' }}
/>
```

**`addOption`** is the reusable create affordance (`WtAddOption`): `{ onAdd, label?, placement? }`.

**Phone:** use `WtPhoneField` for E.164 phone values. It is ESM-safe and returns the
selected country metadata so Formik adapters can split the national number and dial code
without importing `react-phone-input-2`.
Default `placement: 'menu'` puts `+ Add New` as the first list row; `'label'` puts a text button on the label row (legacy adapters). Formik forms use the same prop on `WtFieldFormik`.

**Toolbar / filter selects:** use `fullWidth={false}` on a plain (non-searchable) select — the kit sizes the closed field and its menu to the widest option label (including icon/prefix chrome) so values are not ellipsized. Override with `fitContent={false}` if you need a fixed width. Full-width form selects still lock the menu to the field width inside dialogs.

### 360° Select contract (FAANG bar)

Kit redesign is allowed when enhance-in-place cannot meet this contract. All of these share one surface for plain Select, searchable Autocomplete, and person pickers (`EmployeePickerField`):

| Aspect | Contract |
|--------|----------|
| Label | Floating Sandwich notch by default; always shrink when valued |
| Required | Visible `*` + MUI `required` |
| Placeholder | Empty closed state only — never a substitute for the label |
| Hint / error | One message slot; `error` replaces `hint`; alert role when invalid |
| Disabled / clearable / icon / prefix / tone | Same chrome rules as text fields |
| Menu | Flip + max-height inside the dialog scroll port (`dropdownBoundary`) |
| Layout | `fullWidth` → cell + ellipsis; `fullWidth={false}` → `fitContent` |

Audit: `summary/audits/SELECT_KIT_360_2026-10-15.md`.

**It renders MUI's outlined field with its floating label** — the same control the
"Add Rule" dialog in `pages/company/settings/SandwhichLeave.tsx` uses, which is the
app's reference for a labelled input. There is no second look to choose between.

**Density (SSOT):** `WT_CONTROL_HEIGHT` = **40** (default / shared rows),
`WT_CONTROL_HEIGHT_MD` = **44** (spacious). `WtField` defaults to
`size="sm"` (40px via `controlHeightSx`). Pass `size="md"` only for spacious
dialog forms. `WtButton` defaults to `size="small"` (40px), flat accent styling.
Use `size="medium"` for a spacious 44px CTA; opt into the colored glow with
`flat={false}` — do **not** invent per-page heights.
`ToolbarFilterSelect` already pins `sm`. Do not invent per-page `fontSize`
on labels or inputs — change the kit/theme instead.

**Form chrome:** multi-block dialog forms use `FormSection` + `FORM_SPACE`
(Sandwich Add Rule is the reference). Settings engines with an accent-top rule
use `SettingsSection`. Long nav forms stay on `WtFormDialog` / `WtFormSection`.

⚠️ **Never style the label.** MUI cuts the gap with a `<legend><span>` inside the
outline, and that legend renders in the DEFAULT label metrics — it does not see CSS
aimed at `.MuiInputLabel-root`. Make a label bold, uppercase, letter-spaced or
resized and it grows while its gap does not, so it lands on the border line. That is
exactly the bug this codebase paid for one file at a time: `ToolbarFilterSelect`
restated the legend metrics by hand, and `ProjectTablePage` nudged its label with
`top: '-3px'`, a number arrived at by eye and wrong at any other font size.

Uppercase label *text* is fine — MUI measures the characters you pass. Uppercasing
in CSS is not. Everything else on the control may be themed; the label may not.

`labelPlacement="above"` exists only for a control passed as `children`, which cannot carry a
notch. It switches on its own, so passing it by hand is rarely right.

A long single-select takes `searchable`: it renders MUI Autocomplete with the same floating
label, height and outline as a plain select, so the two can share a row. Multi-select and
creatable stay `WtSelect`. Dates use the kit's `DatePickerField`. `WtField` owns the frame, not every
engine that can sit in it.

**`sx` is layout for the whole field** (`flex`, `minWidth`, margins) and lands on its outer
frame. Descendant selectors (`'& .MuiOutlinedInput-root'`) still reach the control.

### Money is `WtMoneyField`

```tsx
<WtMoneyField label="Offered CTC" per="year" currency={offer.currency}
              value={form.offeredCtc} onChange={(v) => setForm({ ...form, offeredCtc: v })}
              validate={(v) => annualAmountError('Offered CTC', v)} />
```

The currency sits inside the frame (`WtField`'s `prefix`), and the hint reads the number
back as money while it is typed — `12` shows `₹12 per year`, which is the moment someone
who meant "12 lakh" notices. Pass `currency` with the code the API resolved for the record
(a requisition, an offer); omit it for the viewer's own. The field knows money, not
salaries: domain rules come in through `validate` (`utils/ctc` has the salary one).

A salary is always the **full annual amount**. Never label a field in lakhs or LPA.

## Neighbors — shared components OUTSIDE this folder

**Rule zero applies one directory up too.** This index used to cover only `ui/`.
Searching the kit and finding nothing is exactly the failure this file exists to
prevent — check **Neighbors** and KitMap before writing a feature twin.

They live in `@app/modules/common/components/` (one level up from `ui/`).

| Need | Use | Never |
|---|---|---|
| **Any data table** | **kit `DataTable`** (`@/ds/patterns/data-table`) | a hand-written `<Table>`/`<TableHead>`/`<TableRow>`; MaterialTable / MRT |
| Tabbed page shell | `MaterialHeaderTab` | a bespoke `<Tabs>` row |
| Date-period tabs / nav / filter | `PeriodTabs`, `PeriodNavigator`, `PeriodFilter` | a hand-rolled month stepper |
| Export to Excel/CSV | `ExportButton` | a bespoke download handler |
| Loading placeholder | `Skeleton` | a bare `<CircularProgress>` for list content |
| Avatar with fallback initials | `SmartAvatar` | `<Avatar>` plus your own initials logic |
| Summary card | `CommonCard` | a `GlassCard` with a hand-built header |
| Employee name + avatar in a cell | `EmployeeIdentityCell` | re-assembling name and avatar per table |
| Multi-select + inline create | `MultiSelectWithInlineCreate` | raw `react-select` multi in a page |
| Person single-select | `EmployeePickerField` | a bespoke employee dropdown |
| Chart drill-down modal | `DrillDownDialog` | a raw `<Dialog>` (fixes z-index against fullscreen charts) |
| Lazy-mounted section | `LazySection` | rendering an expensive panel eagerly |
| Org filter data | `useOrgScope` (+ `toCompanyIdParam`) | re-deriving an org list / inventing company IDs |
| Hex filled status pill | `Badge variant="custom" style={{ '--tone': hex } as CSSProperties}` | a second pill component; Bootstrap `badge` |
| Employee directory search (legacy) | **`EmployeePickerField`** — **freeze** `AllEmployeesSearchDropdown` (do not expand) | new call sites of `AllEmployeesSearchDropdown` |

**Kit `DataTable` is the one to remember** (`@/ds/patterns/data-table`). Sorting, search,
column show/hide / pin / facets, export, full-screen, and `stateKey` prefs live there.
Any table written by hand starts without all of it.

Columns are kit `ColumnDef[]` in a `useMemo`. Two rules worth stating, because both have
been got wrong:

- **Sort on the value, render what you like.** Give `accessorFn` the number or date and put
  the chip in `Cell`. Sorting a rendered label orders `"9d"` after `"40d"`.
- **An actions column is not data.** Set `enableSorting`, `enableColumnFilter` and
  `enableGlobalFilter` to `false` on it, or you offer three controls that do nothing.

**If the engine is missing something you need, add it to the engine.** Do not work around
it in a page — that is how the second table gets written.

Icons are **KTIcon** (keenicons duotone). Verify a name exists before using it —
an unknown name renders as an empty box:

```bash
grep -o "ki-[a-z0-9-]*" src/_metronic/assets/keenicons/duotone/style.css | sed 's/ki-//' | sort -u
```

## Composing a settings / config engine

The benchmark is `LeavePolicyModal.tsx` and `SandwhichLeave.tsx`. Follow it:

```tsx
<GlassDialog open={open} onClose={onClose} maxWidth="md" fullWidth
  header={<BrandHeader title="…" subtitle="…" icon={<DynamicIcon name="…" />} onClose={onClose} />}>
  <Box sx={{ p: { xs: 2, sm: 2.75 }, display: 'flex', flexDirection: 'column', gap: 2 }}>

    <Grid container spacing={{ xs: 1.25, sm: 2 }}>   {/* summary row */}
      <Grid item xs={6} md={3}><StatTile … /></Grid>
    </Grid>

    <SettingsSection tone={TRIO.purple} icon="…" title="…" description="…"
                     action={<WtSwitch tone={TRIO.purple.c} … />}>
      …fields…
    </SettingsSection>

  </Box>
</GlassDialog>
```

Colour comes from `TRIO` — never a raw hex. A section's tone drives its accent
rule, its `IconBox` and its `WtSwitch` together.

## Form fields

**Public API is `WtField` / `WtFieldFormik`** — floating Sandwich notch, one
hint/error slot, theme density. Do **not** assemble raw MUI `TextField` +
`MenuItem` (or a TW `<select>`) in feature code. The reference is the Sandwich
Leave rule editor (`SandwhichLeave.tsx`).

```tsx
<WtField label="Rule name" value={v} onChange={setV}
         placeholder="e.g. Diwali Bridge" required />

<WtField label="Description" value={desc} onChange={setDesc}
         multiline minRows={2} />

<WtField label="Category" value={cat} onChange={setCat}
         options={[{ value: 'custom', label: 'Custom' }]} />
```

Rules:
- **Never** a `<label>` stacked above an input, and never a hand-styled
  `<input className="…border rounded-xl…">`. That is what made the FAQ editor
  look like a different app.
- Errors and character counters use the field's **`hint` / `error`** slot — they
  share the baseline and recolour together, instead of a separate row kept in
  sync by hand.
- Labelled selects are **`WtField` with `options`**, not `TextField select` +
  `MenuItem`.
- Two-up layouts: `Box` with
  `gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }`, so they stack on phones.
- Group a set of fields under an `Eyebrow` inside a `GlassSurface variant="thin"`,
  or use `FormSection` + `FORM_SPACE` in dialogs.
- **Mark every required field with `required`.** The kit renders the `*` on the
  label itself — never hand-write an asterisk in the label string.

### Long forms in a dialog — `WtFormDialog`

For a record with several groups of fields (a profile, a master with sections), don't
hand-build the modal. `WtFormDialog` gives you the header, a section navigator that
tracks the scroll and flags sections with errors, and a sticky footer with
unsaved-changes status and Cancel / Save. It is a real `<form>`.

```tsx
<Formik initialValues={…} validationSchema={…} onSubmit={save}>
  {(f) => (
    <WtFormDialog
      open={open} onClose={close} title="Edit vendor" subtitle={f.values.name}
      sections={[{ id: 'v-basic', title: 'Basic', icon: 'bi bi-briefcase' },
                 { id: 'v-bank',  title: 'Bank',  icon: 'bi bi-bank', invalid: !!f.errors.ifsc }]}
      onSubmit={(e) => { e.preventDefault(); f.handleSubmit(); }}
      dirty={f.dirty} saving={saving}
    >
      <WtFormSection id="v-basic" title="Basic" icon="bi bi-briefcase" tone="#1E3A8A">
        <WtField label="Name" required value={f.values.name} onChange={(v) => f.setFieldValue('name', v)} />
        <WtField label="Phone" value={…} onChange={…} />
        <WtFormSpan><WtField label="Address" multiline minRows={2} … /></WtFormSpan>
      </WtFormSection>
      <WtFormSection id="v-bank" title="Bank" icon="bi bi-bank" tone="#16A34A">…</WtFormSection>
    </WtFormDialog>
  )}
</Formik>
```

- Section `id`s must match the nav items' `id`s. Fewer than 3 sections → no nav.
- `WtFormSection` lays children out two-up (`columns` to change); `WtFormSpan` takes a full row.
- Images (logo, stamp, signature): `WtImageField` — preview, drag-and-drop, Change / Remove,
  type and size checks. Pass `upload={(file) => Promise<url>}`; it doesn't know your endpoint.
- Reference: `pages/company/organization/OrganizationProfileForm.tsx`.

## Capitalisation

Headlines and button labels are title-cased by the KIT, not by call sites:
the kit's **`BrandHeader`**, `SettingsSection`, `SectionHead`, `ListHeader` and
`WtButton` (both twins) all run their text through `toTitleCase` (or the kit's
own title-case class). Write labels naturally — `"add question"` renders as
"Add Question".

**A structural heading then renders UPPERCASE.** `BrandHeader` applies its
`heading-case` Tailwind class, and `ListHeader`, `SectionHead`,
`SettingsSection` and `ConfigSectionCard` spread `HEADING_CASE_SX` over the
title, so a dialog header, page header or section lead-in reads as
"BIOMETRIC DEVICES". Stat captions, eyebrows and column headers were already
uppercase and stay that way.

The uppercasing is **CSS, over a title-cased string** — never an uppercased
string. The accessible name stays "Biometric Devices" (a screen reader announces
the words instead of spelling the capitals), copying a heading pastes normally,
find-in-page still matches, and the style is reversible in one constant. An
uppercased string throws the original casing away for good.

Three things stay title-cased, deliberately:

| Not uppercased | Why |
|---|---|
| Buttons (`WtButton`) | Capitals flatten the word outline the eye matches on, so labels read slower and truncate sooner — and a destructive action should not shout. Material dropped all-caps buttons in v3 for the same reason. |
| Input labels | MUI measures the label to cut the notch in the outline and never sees CSS, so an uppercased label outgrows its gap and lands on the border. See the warning above. |
| Card / tile titles carrying CONTENT | A device name, a person, a navigation destination is data, not a region name. `NavCard` keeps title case. |

Where a screen renders its own region title rather than using a kit header,
spread `HEADING_CASE_SX` so it matches.

`WtIconButton` is deliberately NOT wrapped: its children are a glyph, not a label.

Any word already carrying a capital is left exactly as written, so `FAQ`, `HR`,
`KPI` and user-entered names survive untouched. Minor words (of, and, the, to)
stay lowercase unless they open or close the headline.

Not `text-transform: capitalize` — that capitalises every word ("Rules Of The
Road"), cannot lift lowercase text into an acronym, and leaves copied text in
the original case.

## Colour

`WtColorPicker` — the kit palette plus a custom colour, in one control. It
supersedes `TonePicker` (palette only) and the raw `<input type="color">` that
the Public Holiday and Appearance forms still use with banned Bootstrap classes.

The custom swatch opens the browser's colour picker. Deliberate: it gives a
real gradient + eyedropper on every platform, works on touch, is keyboard
accessible, and adds nothing to the bundle. The popup is OS chrome and does not
follow the app theme — accepted, because unlike `<input type="date">` it neither
formats data by locale nor hides its value, so the mismatch is cosmetic and
lasts only while picking.

Stored values are either a palette name (`blue`) or a hex (`#1E3A8A`). A palette
name is preferred where it fits, because it carries the kit's coordinated
`{fg, bg, border}` triple; a hex derives its own tint with the same alphas.

## Two traps that have bitten this codebase

**1. Metronic squares your corners.** `style.react.scss` / `style.scss` are
imported globally in `main.tsx` and carry Bootstrap's *unlayered* button rules,
which outrank Tailwind's utility layer. A Tailwind radius on a `<button>` silently
loses. Use the important modifier: `rounded-full!`, `rounded-[10px]!`. This is why
`WtCloseButton` and `WtIconButton` carry it.

**2. Tailwind v4 puts `!` at the END.** `rounded-full!`, not `!rounded-full`.
The v3 prefix form is not the canonical syntax here.

## Adding to the kit

1. It must be generic — no feature types, no feature copy, no feature imports.
2. Theme-aware (light **and** dark) and responsive from 360px.
3. Real semantics: a control that selects needs `role`/`aria-checked`; a
   trigger needs a `<button>`; anything collapsible needs `aria-expanded`.
4. Document *why* it exists and what it replaces — the paragraph above each
   export in this folder is the pattern.
5. Export it from `index.ts` with a one-line comment, and **add a row to the
   table above.** An undocumented kit component gets reinvented.


## Selects — public API vs engines

**Public API for labelled forms:** `WtField` / `WtFieldFormik` (plain MUI Select or searchable Autocomplete, including avatar/description options). **Toolbar:** `ToolbarFilterSelect` → **`WtField`** (`fullWidth={false}`, `fitContent`). **Person single:** `EmployeePickerField` → floating `WtField` searchable.

**`WtSelect`** is the **rich-list engine** (grouped / creatable / colour / windowed): menu portalled to `<body>`, placement + `maxMenuHeight` capped to the dialog scroll port (same `dropdownBoundary` SSOT as Autocomplete/plain Select), z-index above MUI dialogs, windowing past ~80 options.

| Context | Use | Engine |
|---|---|---|
| Labelled form / filter | `WtField` / `WtFieldFormik` | MUI Select or Autocomplete |
| Toolbar filter | `ToolbarFilterSelect` | **`WtField`** plain select |
| Person single-select | `EmployeePickerField` | `WtField` searchable + avatar options |
| Legacy Formik (do not expand) | `DropdownInput` | `WtSelect` |
| Standalone / redux-bound | `SelectInput` | `WtSelect` |
| Country / state field | `LocationDropdown` | `WtSelect` |
| Address from a map pin | `SmartLocationPicker` | Leaflet + Nominatim |
| Reimbursement type field | `ReimbursementDropdown` | `WtField` / `WtSelect` |

Two engines remain correct — Sandwich MUI for labelled density, react-select for rich/windowed lists — with **one** menu-boundary SSOT. Do not invent a third.

`DropdownInput` keeps only what is genuinely its own — the Formik binding, the label row,
the "+ Add" affordance, and the option renderers (colour dot / avatar / titled row). Menu
behaviour, control styling, windowing and ARIA come from the engine. Its appearance is now
driven by **kit tokens, not the vendored Metronic `.react-select-styled` SCSS**, in line
with the MUI + Tailwind standard.

**Do not add a fourth wrapper.** If a screen needs something none of them do, add the prop
to `WtSelect` and let the wrapper pass it through. This codebase already grew nine select
wrappers — two of them (`DropdownInput` and `FormikDropdownInput`) were both Formik +
react-select, i.e. the same component twice — which is exactly how dropdowns ended up
opening downward into nothing on some screens and behind the dialog on others.

`FormikDropdownInput` has since been **deleted**; its six call sites moved to
`DropdownInput`. It always painted a status circle on every option, defaulting to amber,
so lists whose options carried no colour showed a uniform dot that meant nothing. Colour is
now shown only where it carries meaning, via `showColor`.

## `html:` strings — escape at the interpolation, always

React escapes `{value}` in JSX for you. The moment a string leaves JSX — SweetAlert's
`html:`, `dangerouslySetInnerHTML`, a Leaflet `divIcon` — that protection is gone and
the browser parses whatever you hand it as markup. SweetAlert2 says so in its own
typings: *"SweetAlert2 does NOT sanitize this parameter."*

Four dialogs shipped this bug: an employee name, a branch name, an organization name
and a server error message, each interpolated straight into `html:`. A name of
`<img src=x onerror=…>` then executes in the browser of whoever opens the dialog —
planted once, fired later, usually at someone with more access.

```tsx
// NO — the natural thing to type, and the unsafe thing to type
html: `Delete <b>${org.name}</b>?`

// YES — same markup, every ${…} escaped, nothing to remember
html: safeHtml`Delete <b>${org.name}</b>?`
```

Both arms of a ternary need it. A literal with no interpolation is fine as-is — static
markup carries no user data.

**Generating a list** is the one case `safeHtml` cannot express, because the `<li>` tags
are yours and a tagged template would escape them into visible text. Escape the parts
and join, then silence the lint rule on that line with a comment saying why:

```tsx
// eslint-disable-next-line no-restricted-syntax
html: `<ul>${rows.map((r) => `<li>${escapeHtml(r.message)}</li>`).join('')}</ul>`,
```

Two safety nets sit behind this, and neither is a reason to skip `safeHtml`: the kit's
`toast` / `alertDialog` / `confirmDialog` run every `html` through DOMPurify, and ESLint
rejects an untagged interpolating template assigned to `html:`. Escaping at the
interpolation is still the one that shows intent at the call site.
