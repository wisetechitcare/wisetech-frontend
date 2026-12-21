# Icon System Audit

Audited 19 Dec 2026 (Phase 1). Lucide picker and cleanup done 19 Dec 2026 (Phase 2) on `feat/mustafa/lucide-icon`.

**Current picker update (19 Dec 2026):** new selections use a Lucide-only picker with popular/local-name
discovery and optional Lucide stroke colour. Existing `kt:` and picture URL values remain drawable and
compatible; the Iconify search implementation is no longer exposed in the picker.

✅ = confirmed in the code or measured · ⚠️ = assumption, not verified

Counts leave out tests and stories. "Sites" means places in the code; "files" means files that contain them.

## 1. Status

**Done in Phase 2** ✅

| Change                                                                                                                                                                                                                                                 | Where                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| The kit `DynamicIcon` draws every saved icon: `kt:<name>` and bare names → registry, `lucide:<name>` → Lucide's own loader (fetched on first use), `https://…` → `<img>`. New optional `fallback` for an unknown name or a picture that fails to load. | `src/ds/ui/dynamic-icon.tsx`, format in `src/ds/lib/icons/saved-icon.ts`                |
| The shared picker is Lucide-only: it shows popular icons, searches Lucide's ~1,964 names on the device, and saves `lucide:<name>` with optional color. Existing picture URLs remain readable.                                                          | `src/components/common/icon-picker/IconPickerModal.tsx`                                 |
| Picker moved to `components/common`, takes and returns the saved string, and keeps its constants and label helper outside the component.                                                                                                               | `src/lib/constants/common/icon-picker.ts`, `src/lib/utils/common/saved-icon.ts`         |
| The 4 separate saved-icon readers now draw through `DynamicIcon`.                                                                                                                                                                                      | `CalendarConfigForm.tsx`, `CalendarConfigure.tsx`, `CustomCalendar.tsx`, `Settings.tsx` |
| The 2 copies of the "picked icon ↔ saved string" conversion are gone.                                                                                                                                                                                  | `CalendarConfigForm.tsx`, `Settings.tsx`                                                |
| Deleted: `KTSVG`, the unused kit `IconPicker`, `ReimbursementDropdown`, the Keenicons font files, the Line Awesome and Socicon font imports and the Socicon rule in `main.css`.                                                                        | —                                                                                       |
| Comments and docs that described the old state corrected.                                                                                                                                                                                              | `registry.ts`, `AppIcon.tsx`, `main.tsx`, `ui/README.md`, `COMPONENT_USAGE.md`          |
| Story for the picker: one per saved format (`Forms/Select/Icon Picker`). `Foundations/Dynamic Icon` now shows the saved formats too.                                                                                                                   | `IconPickerModal.stories.tsx`, `dynamic-icon.stories.tsx`                               |

**Deferred** (separate tasks, not started): see section 8.

## 2. How it works now

```
Fixed icon in code   →  import { Wallet } from "lucide-react"

Icon name (string)   →  registry.ts: KT / bi-* / fa-* name → Lucide icon
                          ├─ AppIcon      sized by Metronic fs-* classes
                          ├─ KTIcon       old alias that forwards to AppIcon
                          └─ DynamicIcon  kit version, sized by Tailwind

Saved icon (data)    →  DynamicIcon, the one reader
                          ├─ "kt:<name>"      → registry → Lucide
                          ├─ "lucide:<name>"  → lucide-react/dynamic (loaded on first use)
                          └─ "https://…"      → <img> (Iconify picture or the S3 default)

Picking an icon      →  IconPickerModal (value / onSelect = the saved string)
                          ├─ Popular Lucide icons
                          ├─ Names searched on the device
                          └─ Optional Lucide stroke color
```

## 3. Icon libraries in use

| Library                                           | How it loads                                                                          | Usage                                                     | Status                                  |
| ------------------------------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------- | --------------------------------------- |
| Lucide (`lucide-react` ^1.14, 1.18.0 installed)   | npm; registry icons bundled, `lucide:` icons loaded on first use                      | 396 files import it; every registry name draws through it | Standard ✅                             |
| Iconify (web service)                             | `<img>` for saved picture URLs                                                        | Existing saved picture URLs                               | Compatibility only; no picker search ✅ |
| Bootstrap Icons font                              | `style.react.scss`                                                                    | 363 `bi bi-*` sites in 50 files                           | Old, still loaded (in use) ✅           |
| FontAwesome font                                  | `style.react.scss`                                                                    | 33 sites in 12 files                                      | Old, still loaded (in use) ✅           |
| MUI icons (`@mui/icons-material`)                 | npm                                                                                   | 184 sites in 48 files                                     | Old ✅                                  |
| Picture icons (SVG/PNG files)                     | `_metronic/assets/miscellaneousicons`, `sidepanelicons`; `react-inlinesvg` in 5 files | 41 files                                                  | Separate: sidebar and decorative ✅     |
| ~~Keenicons font~~, ~~Line Awesome~~, ~~Socicon~~ | —                                                                                     | —                                                         | Removed 19 Dec ✅                       |

## 4. Shared components

| Component            | File                                                    | Job                                                                                                    | Used by                                       |
| -------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| Registry (`iconFor`) | `src/ds/lib/icons/registry.ts` + `biToKeenicon.ts`      | Turns ~320 names into Lucide icons; still the source of truth for registry names                       | The three components below                    |
| `DynamicIcon` (kit)  | `src/ds/ui/dynamic-icon.tsx`                            | Draws a registry name or any saved icon; optional `fallback` · story `Foundations/Dynamic Icon`        | 98 sites / 69 files                           |
| `AppIcon`            | `src/app/modules/common/components/ui/AppIcon.tsx`      | Draws a registry name, sized by `fs-*`                                                                 | 367 sites / 128 files                         |
| `KTIcon`             | `src/_metronic/helpers/components/KTIcon.tsx`           | Old alias, forwards to `AppIcon`                                                                       | 671 sites / 213 files                         |
| `IconPickerModal`    | `src/components/common/icon-picker/IconPickerModal.tsx` | Browse popular Lucide icons or search names locally; optional color · story `Forms/Select/Icon Picker` | Reimbursement Settings, Calendar Configure    |
| `IconPicker` (MUI)   | `src/app/modules/common/components/ui/SwatchPicker.tsx` | Pick from a short fixed list                                                                           | FAQ sections (15 names, unchanged) · no story |
| Brand marks          | `src/ds/lib/icons/brandIcons.tsx`                       | WhatsApp, Facebook, Twitter as inline SVG                                                              | Registry + 2 files                            |

## 5. Saved icons

| Screen                                | Saved as                                                                | Picked in                             | Drawn by                                                                                                                                                                |
| ------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Calendar → Configure → Event Display  | `kt:<name>`, `lucide:<name>` or URL                                     | `IconPickerModal`                     | `DynamicIcon` in `AppearanceSettingForm.tsx` and `AppearanceSettings.tsx` (`src/components/calendar/`, also Meetings → Configure), the day icons of `CustomCalendar.tsx` |
| Reimbursement → Settings → categories | `kt:<name>`, `lucide:<name>` or URL; empty shows the S3 default picture | `IconPickerModal`                     | `DynamicIcon` in `IconAvatar` (`Settings.tsx`, falls back to the S3 default picture)                                                                                    |
| FAQs → sections                       | Bare registry name                                                      | MUI `IconPicker` (`FAQ_ICON_CHOICES`) | `FaqsBoard.tsx` — unchanged                                                                                                                                             |

**Backend** ✅ (`wisetech-backend`): `ReimbursementType.icon` is `VARCHAR(255)`, validated only as a nullable string; calendar settings are saved in `FeatureConfigurations.configuration` (JSON). The longest Lucide value, `lucide:square-centerline-dashed-horizontal`, is 42 characters, so the new format fits without a backend change.

## 6. Compatibility

| Saved value                     | Before                            | Now                                                                                                              |
| ------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `kt:<name>`                     | Drawn by 4 separate readers       | Same glyph, through `DynamicIcon` ✅                                                                             |
| Iconify URL                     | `<img>` in each reader            | Same picture, through `DynamicIcon`; a failed load shows the screen's fallback instead of a broken-image icon ✅ |
| Empty (Reimbursement)           | S3 default picture                | Same ✅                                                                                                          |
| Any other value (Reimbursement) | S3 default picture                | Same (unknown name → fallback) ✅                                                                                |
| `lucide:<name>`                 | Would have drawn a broken picture | Drawn everywhere ✅                                                                                              |
| FAQ bare names                  | Registry                          | Unchanged ✅                                                                                                     |

No saved data needs migrating.

**Visual changes** (to check on screen ⚠️):

| Where                                   | Change                                                                                                                                                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Calendar → Configure form, icon preview | Pictures 26px → about 23px (system glyphs unchanged). Caption "System · car" / "Online icon" → "System Icon · Car" / "Iconify · Car" / "Lucide · Piggy Bank".                                                                  |
| Calendar → Configure page, event rows   | Glyphs 17px → about 16px, pictures 15px → about 16px. An icon that cannot be drawn shows the colour dot.                                                                                                                       |
| Workspace calendar, day icons           | A broken picture shows nothing instead of a broken-image icon. Size should be unchanged (the day row sets it).                                                                                                                 |
| Reimbursement → Settings                | Same caption change as above. A broken picture shows the S3 default instead of a broken-image icon.                                                                                                                            |
| Icon picker                             | Lucide-only new selections; popular icons, local-name search, live preview, optional stroke color, and shared `Button` / `IconButton` controls. Existing saved picture URLs remain readable but are not offered for new picks. |

## 7. Remaining problems

| #   | Problem                                                                                                                                                                              |     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --- |
| 1   | Iconify pictures still load from `api.iconify.design` on every view and keep their fixed dark colour; only the picker tiles invert them in dark mode. Lucide picks follow the theme. | ✅  |
| 2   | Lucide search matches names, not meanings ("money" finds nothing); Lucide ships no tags.                                                                                             | ✅  |
| 3   | A `lucide:` icon appears a moment after the page, while its file loads.                                                                                                              | ✅  |
| 4   | The `line-awesome` and `socicon` packages are no longer imported anywhere but are still in `package.json`.                                                                           | ✅  |
| 5   | `DESIGN_SYSTEM_DECISION.md` says icons are `AppIcon` names only; `COMPONENT_USAGE.md` imports Lucide directly for fixed icons.                                                       | ✅  |
| 6   | The effect of Lucide's loader on build time and `dist` size (one small file per icon) was not measured.                                                                              | ⚠️  |

## 8. Deferred migrations (not part of Phase 2)

| Task                                                                     | Size                      |
| ------------------------------------------------------------------------ | ------------------------- |
| Rename `KTIcon` call sites to `AppIcon`                                  | 671 sites / 213 files     |
| Move raw `bi-*` classes to `AppIcon`, then drop the Bootstrap Icons font | 363 sites / 50 files      |
| Move raw `fa-*` classes to `AppIcon`, then drop the FontAwesome font     | 33 sites / 12 files       |
| Replace MUI icons                                                        | 184 sites / 48 files      |
| Remove the `line-awesome` and `socicon` packages                         | `package.json` + lockfile |
| Story for the FAQ `IconPicker`                                           | 1 story                   |

## 9. Validation (Phase 2)

| Check                                                                               | Result                                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tsc --noEmit` (one project-wide type-check)                                        | Passed ✅                                                                                                                                                                                                   |
| ESLint on the 20 changed files                                                      | 0 errors. Warnings: the legacy screens' existing ones, `autoFocus` on the picker's search boxes (as before), and `onError` on `DynamicIcon`'s `<img>` (the same warning the kit's `auth-layout.tsx` has) ✅ |
| Unit tests: `dynamic-icon.test.tsx`, `IconPickerModal.test.tsx`, `registry.test.ts` | 22 passed ✅                                                                                                                                                                                                |
| Storybook browser run of the picker and Dynamic Icon stories                        | Stopped before it finished; not validated ⚠️                                                                                                                                                                |
| Full build, full test suite, screen check in light and dark, real saved data        | Not run ⚠️                                                                                                                                                                                                  |

## How Phase 1 was checked

Searches across `src` (tests and stories left out of the counts), reading the files named above, inspecting the installed `lucide-react` package, and live calls to the Iconify API.
