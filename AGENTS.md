# Overview

Follow these guidelines when generating or modifying code for this project.

## Directory Structure

1. Routes are stored in `app`.
2. Application components are stored in `components`. Design-system components are stored in `ds`.
3. Shadcn UI components are stored in `ds/ui`, and reusable design-system patterns in `ds/patterns`. Application-level shared components are stored in `components/common`.
4. Custom hooks are stored in `hooks`.
5. Shared utilities are stored in `lib`.
6. `lib/constants` — store application-wide constants (strings, keys, feature flags).
7. `lib/utils` — pure utility functions and helpers (no side effects).
8. `lib/api` — API clients, request builders, and network utilities.
9. Store common constants, utils, api in `common/<name>.ts` file inside the respective directory.
10. Store feature-specific constants in `<feature>/<name>.ts` file inside the respective directory.
11. Static assets are stored in `public`.
12. Global styles and SCSS modules are stored in `styles`.
13. Add index files only when they improve imports or discoverability. Avoid unnecessary barrel files.

## Naming Conventions

1. Use `PascalCase` for component, interface, type, and enum names.
2. Use `camelCase` for variables, functions, hooks, and props.
3. Use `PascalCase` for `.tsx` files. Exception: everything in `ds/` follows shadcn's `kebab-case`, including stories and tests (`date-picker-field.tsx`, `date-picker-field.stories.tsx`).
4. Use `kebab-case` for `.ts` file.
5. Use `CONSTANT_CASE` for constants and enum keys.
6. Use `kebab-case` for all folders.

## Rule zero — reuse before you write. This applies to everyone, every task.

**1. Cross-check the codebase before writing anything.** Not just UI — services, hooks, utils,
schemas, queries, scripts. Grep for the concept, for similar names, for the canonical pattern.
If the search is wide, map it properly before typing.

**2. If it does not exist, build it GLOBAL and reusable FIRST, then consume it.** Never inline a
one-off in a page intending to extract it later. Later does not come, and the second copy is
written by someone who never knew the first existed.

**3. If a shared thing is missing what you need, add it to the shared thing.** Do not work around
it locally — that is precisely how the second implementation gets written.

**4. No messy code, and nothing done blindly.** Verify against the tree. A claim in a doc, a
comment, or a green typecheck is not proof; check the thing itself.

## Import Patterns

1. Use alias imports (`@/*`) for all imports except files in the same directory or a child (sub) directory.
2. Group imports into **exactly three blocks**.
3. Import order must be:
   1. Built-in packages and third-party libraries.
   2. Components.
   3. Everything else (hooks, lib, services, types, constants, styles, etc.).
4. Do not add section comments between import groups.

## Common Guidelines

1. Do **not** use `any`.
2. Use interfaces for component props.
3. Reuse existing types whenever possible.
4. Prefer type inference when it improves readability.
5. Use Tailwind CSS utility classes whenever possible.
6. Do **not** use arbitrary Tailwind values such as `text-[32px]`, `z-[100]`, `grid-cols-[1fr_2fr]`, `bg-[#fff]`, `text-[#1A1A1A]`, `border-[#E5E7EB]`, `rgb(...)`, or `hsl(...)`,etc.
7. Write self-explanatory code instead of relying on comments.
8. Keep every source code file at **600 lines or fewer**. If a file exceeds 600 lines, refactor the code where possible. If it cannot be reasonably refactored, bifurcate it into separate files.

## Utility Functions

1. Always use the existing `cn` utility whenever conditional class names are required.
2. Do not manually concatenate class names using template literals or string concatenation if `cn` can be used.
3. Reuse existing utility functions before creating new ones.

## API Interaction

1. Follow the existing API interaction pattern throughout the project.
2. Always initialize a default error message before making an API call.
3. Always initialize `isError` as `true`.
4. Use a single `message` variable for both success and error messages.
5. Assign `response.data?.message` to `message` after receiving the API response.
6. Use `response.data?.success` to determine whether the operation was successful.
7. Set `isError = false` only when `response.data?.success` is `true`.
8. Do not create a separate `successMessage` variable when the API provides `response.data?.message`.
9. Use `isAxiosError()` to safely extract error messages from API responses.
10. Display success and error toasts only inside the `finally` block.
11. Always reset loading/submitting states inside the `finally` block.
12. Use the existing toast implementation in the file/project. Do not introduce a new toast abstraction unless explicitly instructed.
13. Follow the pattern below unless explicitly instructed otherwise.

```ts
let message = "Something went wrong. Please try again.";
let isError = true;

try {
  const response = await apiCall();

  message = response.data?.message || message;

  if (response.data?.success) {
    isError = false;

    // success logic
  }
} catch (error) {
  if (isAxiosError(error)) {
    message = error.response?.data?.message || message;
  }
} finally {
  if (isError) {
    toast.error(message);
  } else {
    toast.success(message);
  }

  setIsSubmitting(false);
}
```

## Enums

1. Use enums whenever a value represents a fixed set of predefined options.
2. Avoid hardcoded string literals throughout the application.
3. Reuse existing enums before creating new ones.

## React State

1. Always explicitly specify the generic type when using React state.
2. Do not rely on implicit type inference for `useState`.

Example:

```ts
const [mobileNumber, setMobileNumber] = useState<string>("");
```

## Reusable Components

1. Always reuse existing common components before creating new ones.
2. Do not use native HTML elements if an equivalent reusable component already exists.
3. Prefer the shared components documented in `docs/Cleaning-docs/COMPONENT_USAGE.md`: application-level ones in `components/common`, design-system ones in `ds/ui` and `ds/patterns`.
4. Create a new reusable component only if the existing components cannot satisfy the requirement without unnecessary modifications.

### Currency — it follows the BRANCH, never a hardcoded glyph
Single source of truth: `src/utils/currency.ts` + `src/hooks/useCurrency.ts`. Resolution order is the branch's own `Branches.currency`, then the currency of the branch's country (from the geo directory, which carries one for all 250), then INR.

## Storybook

1. Always check Storybook before creating any new UI component.
2. Check existing components, variants, props, and examples available in Storybook.
3. Always prefer using existing Storybook components instead of creating duplicate components.
4. Extend existing components or use their available variants whenever possible.
5. Do not create duplicate UI components or functionality that already exists in Storybook.
6. Create a new component only when the required component or functionality is not available in Storybook and cannot be achieved by extending an existing component.

## Conventions
- Forms: Formik or react-hook-form (both present) — match whatever the surrounding page already uses; don't mix within one form.
- Notifications: `@/ds/ui/sonner` (`toast.*`) or kit helpers `toast` / `confirmDialog` / `alertDialog` (`ui/feedback.ts` — toast bridges to sonner). Confirm via Patterns/Confirm Dialog. Do not add react-toastify or SweetAlert.
- Heavy libs (PDF, charts, maps, xlsx) are code-split via `manualChunks` in `vite.config.ts`. Prefer lazy-loading heavy routes/components; don't import a vendor bundle into a hot common path.

## Code Reusability

1. Before creating any new component, hook, utility, enum, type, interface, or constant, always check whether an existing implementation can be reused.
2. Extend existing code whenever possible instead of creating duplicate implementations.
3. Avoid duplicating business logic, validation logic, utility functions, and UI components.

## Design System — FINAL (ADR-001)

**The design system is final.** Kit: `src/ds/ui` (Base UI + Tailwind v4, shadcn `base-maia`), `src/ds/patterns`. Storybook (`pnpm storybook`, port 6006) is the catalogue.

**Read before any UI decision — in this order:**
1. **`src/storybook/docs/Introduction.mdx`** — token roles, Title Case titles, UPPERCASE structural headings, floating labels, icon placement (cards right / rows left / dialogs left).
2. **`src/storybook/docs/KitMap.mdx`** — legacy → kit mapping SSOT. Every `Wt*`, `Glass*`, `ToneChip`, `MaterialTable` has a kit replacement here.
3. **The component's `*.stories.tsx`** — use the variant/recipe shown. Never pick a variant yourself.
4. **`docs/Cleaning-docs/COMPONENT_USAGE.md`** — shared components index.

### Button — the one exception to the `src/ds` kit (decided 2026-12-07)

**The final Button is `src/components/common/button/`** (`Button`, `IconButton`; Storybook **Components / Buttons**).

1. Use it in all new code. Icons go in `startIcon` / `endIcon`, never as children. `IconButton` takes `icon` and a required `label`; set `tooltip`.
2. `src/ds/ui/button` and the wrappers `WtButton`, `WtIconButton`, `ActionIconButton`, `WtCloseButton` are **frozen**: no new imports (lint rule `wisetech/no-frozen-button`). Files move over in batches; the old code is deleted only when nothing imports it, and `pnpm run lint:button:baseline` shrinks the list.
3. Never delete the shared Button or fold it into `src/ds` as a "duplicate".
4. Not decided yet: how files inside `src/ds` (dialog, table, calendar, `RowAction`…) move, because the kit would then depend on app code. Leave them and keep using those components. Open items: `docs/FUTURE_ENHANCEMENTS.md` → "Moving to the shared Button". Rules: `docs/BUTTONS.md`.
