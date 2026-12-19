# Icon System Audit

Audited 19 Dec 2026 on `feat/mustafa/button-fixes`. Phase 1: no code changed.

✅ = confirmed in the code or measured · ⚠️ = assumption, not verified

Counts leave out tests and stories. "Sites" means places in the code; "files" means files that contain them.

## 1. Summary

- One icon library is the standard: **Lucide**. Every icon name the app uses (KT, `bi-*`, `fa-*`) goes through one table, `registry.ts`, to a Lucide icon. ✅
- Three components draw a name from that table: `AppIcon`, `KTIcon` (an old alias) and the kit's `DynamicIcon`. ✅
- Only two screens save an icon the admin picks: **Calendar → Configure** and **Reimbursement → Settings**. Both use the same `IconPickerModal`. FAQ sections save an icon from a short fixed list. ✅
- The saved value is read in **4 separate places**, each with its own "`kt:` or image URL" check. Any new format, `lucide:` included, must reach all four. ✅
- Four old icon fonts still load on every page (Bootstrap Icons, FontAwesome, Line Awesome, Socicon). Two of them have no uses at all. ✅

## 2. How it works today

```
Fixed icon in code   →  import { Wallet } from "lucide-react"                (404 files)

Icon name (string)   →  registry.ts: KT / bi-* / fa-* name → Lucide icon
                          ├─ AppIcon      sized by Metronic fs-* classes
                          ├─ KTIcon       old alias that forwards to AppIcon
                          └─ DynamicIcon  kit version, sized by Tailwind

Saved icon (data)    →  "kt:<name>"   → registry → Lucide
                        "https://…"   → <img> (Iconify picture or the S3 default)

Picking an icon      →  IconPickerModal
                          ├─ System tab:  44 fixed names from the registry
                          └─ Iconify tab: searches api.iconify.design, saves the picture's URL
```

## 3. Icon libraries in use

| Library | How it loads | Usage | Status |
|---|---|---|---|
| Lucide (`lucide-react` ^1.14, 1.18.0 installed) | npm, only used icons are bundled | 404 files import it; every registry name draws through it | Standard ✅ |
| Iconify (web service) | `fetch` + `<img>` from `api.iconify.design` | Picker search + saved icon URLs | In use ✅ |
| Bootstrap Icons font | `src/_metronic/assets/sass/style.react.scss` line 6 | 363 `bi bi-*` sites in 50 files (45 outside the Metronic demo widgets) | Old, still loaded ✅ |
| FontAwesome font | same file, line 3 | 33 sites in 12 files | Old, still loaded ✅ |
| Line Awesome font | same file, line 4 | 0 uses found | Loaded, never used ✅ |
| Socicon font | same file, line 2 | 0 uses; `main.css` needs a rule to stop it drawing on `[data-icon]` | Loaded, never used ✅ |
| MUI icons (`@mui/icons-material`) | npm | 184 sites in 48 files | Old ✅ |
| Keenicons (KT) font | Removed from `main.tsx` | Names still used and served by the registry; font files still on disk (1.4 MB, unreferenced) | Font removed ✅ |
| Picture icons (SVG/PNG files) | `src/_metronic/assets/miscellaneousicons` (24), `sidepanelicons` (99); `react-inlinesvg` in 5 files | 41 files import them | Separate: sidebar and decorative ✅ |

## 4. Shared components

| Component | File | Job | Used by |
|---|---|---|---|
| Registry (`iconFor`) | `src/ds/lib/icons/registry.ts` + `biToKeenicon.ts` | Turns ~320 names into Lucide icons | The three components below |
| `AppIcon` | `src/app/modules/common/components/ui/AppIcon.tsx` | Draws a registry name, sized by `fs-*` | 367 sites / 128 files |
| `KTIcon` | `src/_metronic/helpers/components/KTIcon.tsx` | Old alias, forwards to `AppIcon` | 666 sites / 211 files |
| `DynamicIcon` (kit) | `src/ds/ui/dynamic-icon.tsx` | Draws a registry name, sized by Tailwind · story `Foundations/Dynamic Icon` | 89 sites / 67 files |
| Brand marks | `src/ds/lib/icons/brandIcons.tsx` (re-exported by `ui/brandIcons.tsx`) | WhatsApp, Facebook, Twitter as inline SVG | Registry + 2 files |
| `IconPickerModal` | `src/app/pages/employee/reimbursement/views/admin/IconPickerModal.tsx` | Search and pick: 44 system names or any Iconify icon | Reimbursement Settings, Calendar Configure · 3 unit tests · no story |
| `IconPicker` (MUI) | `src/app/modules/common/components/ui/SwatchPicker.tsx` | Pick from a short fixed list | FAQ sections (15 names) · no story |
| `IconPicker` (kit) | `src/ds/patterns/pickers.tsx` | Same job, kit version | 0 importers · no story |
| `KTSVG` | `src/_metronic/helpers/components/KTSVG.tsx` | Inline SVG file | 0 uses |

## 5. Saved icons: where they are picked, saved and drawn

| Screen | Saved as | Picked in | Saved by | Drawn by |
|---|---|---|---|---|
| Calendar → Configure → Event Display | `kt:<name>` or URL | `IconPickerModal` | `CalendarConfigForm.tsx` line 239 | `IconPreview` (`CalendarConfigForm.tsx` line 36, `KTIcon`) · `EventGlyph` (`CalendarConfigure.tsx` line 187, `KTIcon`) · `renderDayIcon` (`CustomCalendar.tsx` line 78, `DynamicIcon`) |
| Reimbursement → Settings → categories | `kt:<name>` or URL; empty shows an S3 default picture | `IconPickerModal` | `Settings.tsx` line 231 | `IconAvatar` (`Settings.tsx` line 69, `DynamicIcon`) |
| FAQs → sections | Bare registry name | MUI `IconPicker`, list `FAQ_ICON_CHOICES` | `FaqSectionManagerDialog.tsx` line 321 | `FaqsBoard.tsx` (`resolveIcon`) |

- **Search** exists only in `IconPickerModal`. The System tab filters its 44 names locally; the Iconify tab calls `api.iconify.design/search` (40 results, 450 ms delay after typing). ✅
- All 44 picker names and all 15 FAQ names resolve in the registry. ✅
- No other screen reads a saved icon. Searched for `kt:`, `<img src={…icon}>` and icon pickers. ✅

## 6. Duplicates and dead code

**Duplicates** ✅

| What | Where |
|---|---|
| 4 readers of the same saved value, each with its own `kt:` / `<img>` check | `IconPreview`, `EventGlyph`, `renderDayIcon`, `IconAvatar` (section 5) |
| 2 copies of "picked icon ↔ saved string" conversion, both ways | `CalendarConfigForm.tsx` lines 239–254, `Settings.tsx` lines 231 and 397–404 |
| 3 components drawing from one registry | `AppIcon`, `KTIcon`, `DynamicIcon` |
| 3 icon pickers | `IconPickerModal`, MUI `IconPicker`, kit `IconPicker` |
| Brand marks re-exported from a second file | `ui/brandIcons.tsx` |

**Dead code** (confirmed by search) ✅

| Item | Evidence |
|---|---|
| `KTSVG` | 0 uses |
| Kit `IconPicker` (`src/ds/patterns/pickers.tsx`) | 0 importers, no story |
| Line Awesome and Socicon fonts | Imported in `style.react.scss`, 0 uses |
| Keenicons font files (`src/_metronic/assets/keenicons`) | Nothing references them |
| `ReimbursementDropdown` | 0 importers (already listed under Select in the inventory) |

## 7. Current problems

| # | Problem | |
|---|---|---|
| 1 | Saved Iconify icons load from `api.iconify.design` every time anyone views them. If the service is down or blocked, the icon breaks, and each view sends the user's browser to a third-party server. | ✅ |
| 2 | Iconify pictures have a fixed colour (`#181C32`), so they don't follow the theme. The picker tiles use `dark:invert`; the three calendar readers and Settings don't. | ✅ code · ⚠️ dark mode not checked on screen |
| 3 | The picker sits in the Reimbursement folder, but Calendar uses it too. `AGENTS.md` puts shared components in `components/common`. | ✅ |
| 4 | When an Iconify search fails, the picker says "No icons found" instead of a connection error. | ✅ |
| 5 | The picker and Settings use arbitrary Tailwind sizes (`min-h-[72px]`, `w-[76px]`, `text-[11px]`, `size-[26px]`, `size-[18px]`), which `AGENTS.md` rule 6 forbids. | ✅ |
| 6 | Comments in `registry.ts` and `AppIcon.tsx` say the Bootstrap Icons and FontAwesome fonts no longer ship. `style.react.scss` still imports both; only Keenicons was removed. | ✅ |
| 7 | Two docs disagree. `DESIGN_SYSTEM_DECISION.md` says icons are `AppIcon` names only; `dynamic-icon.tsx` and `COMPONENT_USAGE.md` import Lucide icons directly for fixed icons. | ✅ |
| 8 | No Storybook story for `IconPickerModal` or either `IconPicker`. | ✅ |

## 8. Adding Lucide: what to watch for

**Confirmed** ✅

- `lucide-react/dynamic` is already installed. It exports `DynamicIcon`, `iconNames` (1,964 names in 1.18.0) and `dynamicIconImports`. Nothing imports it yet.
- All four readers treat any value that doesn't start with `kt:` as a picture URL. A saved `lucide:wallet` would show a broken picture in three places and the S3 default picture in Settings. **Every reader must understand `lucide:` before anything is saved in that format.**
- Bare names clash. The registry maps `tag` to a flag and `badge` to an ID card, but Lucide's own `tag` and `badge` are different shapes. Saved values must keep a prefix (`kt:` or `lucide:`).
- Search matches icon names, not meanings: "wallet" finds wallets, but "money" finds nothing. Iconify's copy of Lucide behaves the same way.
- Lucide's docs list three downsides of its `DynamicIcon`: every icon is processed at build time, each icon becomes its own small file, and an icon can flash while it loads.
- The kit's `dynamic-icon.tsx` calls itself "the ONLY way" to draw an icon whose name comes from data, and the registry bundles only the names it lists, on purpose. Lucide's `DynamicIcon` would add a second way, so it needs a decision.

**Assumptions** ⚠️

- The effect on build time and bundle size hasn't been measured.
- The backend's icon field (format, length) wasn't checked; this audit covered the frontend repo only. `lucide:<name>` is shorter than the URLs saved today, so it is probably fine.
- What Lucide's `DynamicIcon` does with an unknown or renamed name isn't covered in the docs and wasn't tested.

## 9. Recommended approach (smallest change)

| Piece | Recommendation |
|---|---|
| Saved value | Keep `kt:<name>` and `https://…` (old Iconify and S3 pictures); add `lucide:<name>`. No data migration. |
| Drawing | One reader. Teach the kit `DynamicIcon` (`src/ds/ui/dynamic-icon.tsx`) all three forms: `kt:` or bare name → registry, `lucide:` → `lucide-react/dynamic`, URL → `<img>`. Replace the four local readers with it. |
| Picker | Move `IconPickerModal` to `src/components/common/`. Add a Lucide tab that searches `iconNames` locally. Let it take and return the saved string, so the two screens drop their own conversion code. |
| Iconify tab | Keep for now. Saved Iconify icons render either way (see decision 2). |
| Storybook | One story for the picker. |

**Not part of Phase 2** (separate tasks, listed so they aren't lost): renaming `KTIcon` to `AppIcon` (666 sites); moving `bi-*` (363) and `fa-*` (33) classes to `AppIcon`, then dropping both fonts; MUI icons (184 sites).

## 10. Decisions needed before Phase 2

1. May the kit `DynamicIcon` use `lucide-react/dynamic` for `lucide:` names, despite its "registry only" rule?
2. Keep the Iconify tab next to the new Lucide tab, or let Lucide replace it? Existing Iconify icons keep rendering either way.
3. Which dead code should Phase 2 delete: `KTSVG`, the kit `IconPicker`, the Line Awesome and Socicon imports (plus the Socicon rule in `main.css`), the Keenicons folder?
4. Testing: the task asks for type-checking, linting and unit tests; your standing note asks for one small targeted check, never full builds. Which applies here?

## How this was checked

Searches across `src` (tests and stories left out of the counts), reading the files named above, inspecting the installed `lucide-react` package, and live calls to the Iconify API. The app wasn't run, and no build or tests were run.
