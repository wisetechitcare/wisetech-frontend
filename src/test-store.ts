import { configureStore, type ReducersMapObject } from '@reduxjs/toolkit';
import { DEFAULT_TENANT_PACKS } from '@constants/entitlements';
import type { RootState } from '@redux/store';

/**
 * THE test store. One store shape for every render test — not one per test file.
 *
 * WHAT WENT WRONG WITHOUT IT. Twelve test files each hand-rolled their own store, and each one
 * declared only the slices that file happened to need:
 *
 *   configureStore({ reducer: { employee: () => ({ currentEmployee: { id: 'emp-me' } }) } })
 *   configureStore({ reducer: () => ({}) })
 *   configureStore({ reducer: { authz: (s = {}) => s } })
 *
 * Every one of those is a guess at the store's shape, frozen at the moment the file was written.
 * So the day `useCurrency` started reading `state.auth.currentUser?.id` — a correct read; `auth`
 * is the first slice in the root reducer and always exists in the real app — eight unrelated test
 * files died with `Cannot read properties of undefined (reading 'currentUser')`, and the failures
 * surfaced as missing buttons and empty dialogs rather than as a store problem. The next selector
 * added to any shared hook would have done it again.
 *
 * The production code is NOT the thing to fix there. `s.auth.currentUser?.id` is honest: a store
 * without an `auth` slice is a broken store, and making the hook defensive (`s.auth?.`) would hide
 * exactly that. A test store that lies about the app's shape is the bug.
 *
 * SO: every slice in the root reducer exists here, always, at its real initial value. A test that
 * cares about one overrides it; a test that does not never has to know it exists.
 *
 * WHY THE TYPE TIE MATTERS. `DEFAULTS` is keyed on `keyof RootState` with no key optional, so
 * adding a slice to `redux/slices/index.ts` fails `tsc --noEmit` here until it is given a test
 * default. That is the whole point: the shape cannot drift again. `RootState` is imported as a
 * TYPE, so this module has no runtime dependency on `@redux/store` and is unaffected by the
 * `vi.mock('@redux/store', …)` that several of these files install for module-level readers.
 *
 * NOT AUTHENTICATED BY DEFAULT. `auth.currentUser.id` is `''`, exactly as the real slice starts.
 * That keeps `useCurrency`'s country-directory query disabled, so a render test never fires an
 * unmocked HTTP call for the geo directory and currency falls back to INR. A test that needs a
 * signed-in viewer says so: `makeTestStore({ auth: { currentUser: { id: 'u-1' } } })`.
 */

/** Arrays are replaced wholesale; objects merge key by key. */
type DeepPartial<T> = T extends (infer U)[]
    ? DeepPartial<U>[]
    : T extends object
      ? { [K in keyof T]?: DeepPartial<T[K]> }
      : T;

/** What a test may override — any slice, any depth, nothing required. */
export type TestStoreState = { [K in keyof RootState]?: DeepPartial<RootState[K]> };

/**
 * Every slice, at the value its own `initialState` starts from. `{}` where nothing reads into the
 * slice deeply enough to care — the slice still EXISTS, which is the part that was missing.
 *
 * The three filled in below are the ones selectors dereference without optional chaining
 * (`state.auth.currentUser.isAdmin` and `state.employee.currentEmployee.id` appear ~11 times
 * between them), so `{}` would move the same crash one level down.
 */
const DEFAULTS: { [K in keyof RootState]: DeepPartial<RootState[K]> } = {
    auth: {
        redirectToDashboard: false,
        jwtToken: '',
        currentUser: {
            id: '',
            emailId: '',
            firstName: '',
            lastName: '',
            isAdmin: false,
            isActive: false,
            dateOfBirth: '',
        },
    },
    employee: { currentEmployee: { id: '' } },
    authz: {
        tier: null,
        access: {},
        keys: [],
        records: {},
        deniedTabs: [],
        // Reused, not restated: the BE's "missing entitlements means all on" default. A screen
        // behind a module pack therefore renders in tests, the same as for a legacy tenant.
        packs: { ...DEFAULT_TENANT_PACKS },
        isLoading: false,
        error: null,
    },
    company: {},
    attendance: {},
    chartSettings: {},
    leaves: {},
    locations: {},
    attendanceStats: {},
    customColors: {},
    rolesAndPermissions: {},
    appSettings: {},
    loan: {},
    featureConfiguration: {},
    allEmployees: {},
    userAgent: {},
    timer: {},
    salaryData: {},
    leaderboardCache: {},
};

const SLICE_KEYS = Object.keys(DEFAULTS) as (keyof RootState)[];

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/** Deep for plain objects, replace for everything else — so `{ auth: { currentUser: { id } } }`
 *  keeps the rest of `currentUser` instead of blanking it. */
const mergeSlice = (base: unknown, override: unknown): unknown => {
    if (override === undefined) return base;
    if (!isPlainObject(base) || !isPlainObject(override)) return override;
    const merged: Record<string, unknown> = { ...base };
    for (const [key, value] of Object.entries(override)) merged[key] = mergeSlice(merged[key], value);
    return merged;
};

/**
 * A store holding every slice, with `overrides` merged in.
 *
 * Each slice is an identity reducer seeded with its value, not `preloadedState` over the real
 * reducers: a render test asserts what the UI does with a given state, never how the state got
 * there, and this way the store costs nothing to build and pulls in no slice's thunks or services.
 * A test that needs real reducer behaviour should use the real `rootReducer` directly.
 */
export function makeTestStore(overrides: TestStoreState = {}) {
    const reducer = Object.fromEntries(
        SLICE_KEYS.map((key) => {
            const slice = mergeSlice(DEFAULTS[key], overrides[key]);
            return [key, (current: unknown = slice) => current];
        }),
        // Deliberate: each reducer returns a PARTIAL slice, which is the whole point of a test
        // store. Components are typed against the full `RootState`, so the store presents as one.
    ) as unknown as ReducersMapObject<RootState>;

    return configureStore({ reducer });
}
