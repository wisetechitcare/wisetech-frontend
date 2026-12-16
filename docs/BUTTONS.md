# Buttons

**The final Button is the shared one: `src/components/common/button/`** (decided 2026-12-07). The older
`src/ds/ui/button.tsx` and its wrappers (`WtButton`, `WtIconButton`, `ActionIconButton`, `WtCloseButton`) are
**frozen**: no new imports (lint rule `wisetech/no-frozen-button`). Existing files move over in batches, and the
old code is deleted when nothing imports it. The sections from "Contract" down describe the frozen Button.

## Shared Button and IconButton

New code uses `src/components/common/button/` (Storybook: **Components / Buttons / Button**, **Components / Buttons / Icon Button**),
built on Base UI with its own CVA in `button-variants.ts` (nothing imported from `src/ds/ui/button.tsx`), matching the kit Button's look.

```tsx
import Button from "@/components/common/button/Button";
import IconButton from "@/components/common/button/IconButton";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";

<Button variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} startIcon={<Download />} loading={isExporting}>Export</Button>
<IconButton icon={<Pencil />} label="Edit" tooltip />
```

| Prop | Button | IconButton |
|---|---|---|
| `variant` | `ButtonVariant`: `PRIMARY` (default), `SECONDARY`, `OUTLINE`, `GHOST`, `TINTED`, `INVERTED`, `DESTRUCTIVE`, `SUCCESS`, `LINK` | same; default `GHOST` |
| `size` | `ButtonSize`: `XS`, `SM`, `MD` (default), `LG` | same, as squares |
| icons | `startIcon`, `endIcon` | `icon` (required) |
| `label` | — | required: the accessible name and the tooltip text |
| `tooltip` | — | shows `label` on hover and keyboard focus |
| `loading` | spinner in place of the start icon, or centred over the label; the width never changes | spinner in place of the icon |
| other | `disabled`, `className` and every native button attribute | same |

## Contract

| Prop | Values | Notes |
|---|---|---|
| `variant` | `default` · `destructive` · `success` · `outline` · `inverted` · `secondary` · `ghost` · `link` · `tinted` | **`default` for every main action: default always** (there is no navy primary). `outline` is Cancel / secondary; `tinted` is the row/card icon action, toned with the `--tint` CSS variable |
| `size` | `default` (40px) · `sm` · `xs` · `lg` (44px) · `icon` · `icon-sm` · `icon-xs` · `icon-lg` | icon sizes need an accessible name (`aria-label`) |
| `glow` | boolean | one hero action per surface; never two side by side |
| `loading` | boolean | disabled + `aria-busy` + spinner (icon sizes swap the glyph for it) |
| `type` | `button` (default) · `submit` · `reset` | set `submit` explicitly on form submit buttons |

Icons: put the Lucide/KT icon inside with `data-icon="inline-start"` or `"inline-end"`. Navigation is a link,
not a button: put `buttonVariants(...)` on a real `<a>` / router `Link`.

WtButton mapping: tone `accent` (default)/`danger`/`success` → `default`/`destructive`/`success` (the navy `primary` tone was retired 2026-10-28),
`ghost` → `outline`, `inverted` → `inverted`, `size="medium"` → `lg`, `flat={false}` → `glow`.

Legacy "primary" buttons (Bootstrap `btn-primary`, MUI `color="primary"`, react-bootstrap `variant="primary"`) all migrate to `default`.

## Not buttons (allowed as they are)

Native `<button>`s that are tabs, switches, checkboxes, radios, menu items, options, tree items or grid cells
(they carry that `role`, or `aria-selected` / `aria-checked`), toggle buttons (`aria-pressed`: segmented
controls, filter chips), the element a kit component renders through its `render` prop
(`<Item render={<button type="button" />}>`), and everything inside `src/ds` (the kit's own parts).

## Migrating a legacy button

Behaviour never changes: handlers, `disabled` logic, permissions, form submission, tooltips, `data-bs-*` /
`data-kt-*` attributes, refs and `id`s all carry over untouched.

**Import** `import { Button } from '@/ds/ui/button'` (or keep using WtButton / WtIconButton / ActionIconButton /
WtCloseButton where the file already does, or where you need `sx`).

**Type.** The kit Button defaults to `type="button"`; a native `<button>` without `type` defaulted to
`submit`. When the legacy native button had no `type`, write `type="submit"` unless you can see it is not
inside any form (no `<form>` / Formik `<Form>` around it in the same component AND the component is not a
form section) — when in doubt, `type="submit"` is the behaviour it had. MUI and react-bootstrap buttons already
defaulted to `button`.

**Variant** — "default always": every main/positive action is `default`.

| Legacy | Kit |
|---|---|
| `btn-primary`, `btn-info`, `btn-dark`, `btn-warning`, MUI `variant="contained"` (any colour but error/success), react-bootstrap `variant="primary"` | `default` |
| `btn-danger`, MUI `color="error"` contained, react-bootstrap `danger` | `destructive` |
| `btn-success`, MUI `color="success"` contained, react-bootstrap `success` | `success` |
| `btn-light-primary`, `btn-light-info` (pale fill, coloured text) | `tinted` |
| `btn-light-danger` / `btn-light-success` / `btn-light-warning` | `tinted` + `style={{ '--tint': 'var(--cta-danger)' }}` (or `--cta-success`, `var(--warning)`) |
| `btn-secondary`, `btn-light`, `btn-white`, `btn-outline*`, `btn-bg-light`, `btn-bg-white`, MUI `variant="outlined"`, react-bootstrap `secondary` / `light` / `outline-*` | `outline` |
| MUI `variant="text"`, `btn-active-*` / `btn-color-*` text-only buttons, `btn-flush` | `ghost` |
| `btn-link`, react-bootstrap `link` | `link` |
| table/row icon buttons (`btn-icon btn-bg-light btn-active-color-*`), MUI `IconButton` | `ghost` (or `tinted` when it was coloured), icon size |

**Size**: `btn-sm` / MUI `small` → `sm`; `btn-lg` / MUI `large` → `lg`; `btn-icon` → `icon` (`btn-sm btn-icon` →
`icon-sm`, `btn-xs` / `w-25px h-25px` → `icon-xs`); otherwise `default`.

**Classes.** Drop every `btn` / `btn-*` class and every class that only styles the button itself (colours,
`fw-*`, `fs-*`, `border*`, `rounded*`, `shadow*`, padding, fixed height): the variant owns the look. Keep
layout and positioning classes (`m*`, `w-100` / `w-full`, `d-*` / responsive display, `ms-auto`, `align-self-*`,
`flex-*` placement, `position-*`, `order-*`). Same for MUI `sx`: keep layout (margins, width, flex), drop look.

**Icons.** Put icons inside with `data-icon="inline-start"` / `"inline-end"` (wrap a KTIcon in
`<span data-icon="inline-start" className="inline-flex">` ). Icon-only buttons need `aria-label` (use the
title / tooltip text).

**Loading.** Metronic's `indicator-label` / `indicator-progress` + `spinner-border` pattern, or a spinner in
`startIcon`, becomes `loading={isSubmitting}` with the plain label.

**Not a button?**
- Navigates → a link (`<Link>` / `<a>`); give it `className={buttonVariants({ variant, size })}` if it must look
  like a button.
- Tab → kit `Tabs`, or `role="tab"` + `aria-selected` on the existing element.
- Toggle / segmented control / filter chip → keep the element, add `aria-pressed`.
- Menu item in a dropdown → `role="menuitem"` (or kit `DropdownMenu`).
- Clickable row in a list (media, title, description, trailing actions or chevron) → kit `Item` rendered as a
  button (`<Item render={<button type="button" />} ...>`) using its slots, or rendered as a real `<Link>` when it
  navigates. Inside an `ItemGroup`, wrap the row in `<div role="listitem">` (Storybook: **Components / Item /
  Clickable Row**). Never a bare `div` with `onClick`.
- Day in a month calendar → `CalendarDayButton` (`src/components/common/calendar`), the common `Button` as wide as its column.
- Card, tile, drop zone or cell of an older calendar → not `Item`: keep the element as a native `<button>` with
  `data-wt-control="tile"`, `"dropzone"` or `"cell"` (see "Approved exceptions").
- Expand / collapse header → kit `Accordion` (grouped sections) or `Collapsible` (one block); see
  `docs/Cleaning-docs/COMPONENT_USAGE.md`. Until it moves, a header keeps its element with
  `data-wt-control="accordion"` + `aria-expanded`.

If a site cannot be migrated safely, leave it, and add it with the reason to "Approved exceptions" below.

## Approved exceptions

A control that is **not an ordinary action** keeps its own element and look, and says what it is with
`data-wt-control="<kind>"`. Only the kinds below are allowed, so a marker never hides a real button — Save, Cancel, Close, Edit, Delete, Prev/Next, Apply, Approve/Reject and the
like are always the kit Button.

| Kind | What it is | Required semantics |
|---|---|---|
| `tab` | a tab in a tab strip | `role="tab"` + `aria-selected`, or a `nav-link` the Bootstrap tab plugin drives |
| `segmented` / `toggle` / `chip` | a pressed-state toggle or filter chip | `aria-pressed={state}` |
| `switch` / `checkbox` | an on/off knob or a selection box | `role="switch"` + `aria-checked`, or the native control |
| `option` / `swatch` | a selectable card, colour or icon tile | `aria-pressed` when it shows a selection |
| `cell` / `stepper` | a day/month/slot cell of an older calendar (new ones use `CalendarDayButton`), a date stepper | — |
| `accordion` | a section header that expands | `aria-expanded` |
| `menuitem` / `select` | an item in a menu, a dropdown trigger | `role="menuitem"` / `aria-haspopup` |
| `row` / `tile` / `link` | a clickable list row, card or navigation text | keyboard: `pressableProps` from `ui/a11y` |
| `dropzone` / `container` / `backdrop` / `scrollbar` | an upload area, a click-through wrapper, a modal backdrop, a custom scrollbar | — |
| `shell` | Metronic app-shell chrome (aside tabs, header toggles, bottom nav) | retires with `src/_metronic` (ADR-001 Phase 5) |
| `dev` | developer-only panels (KPI test panel, menu test page) | — |

Wrappers that render the kit Button (count as canonical): `WtButton`, `WtIconButton`, `ActionIconButton`,
`WtCloseButton`, and the Tailwind twin in `ui/tw/Buttons`. Not React, so out of scope: the plain-HTML
session-failure splash in `src/main.tsx` (rendered before React mounts).
