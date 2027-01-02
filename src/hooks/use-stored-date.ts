import dayjs, { Dayjs } from "dayjs";
import { Dispatch, SetStateAction, useCallback, useMemo, useState } from "react";

import { useStoredState } from "@app/hooks/useStoredState";

/**
 * `useState` for a date kept in the browser tab's session storage: it survives leaving the page and coming
 * back, and a new session opens on `fallback` again instead of on a period someone looked at days ago.
 */
function useSessionDate<T extends Dayjs | null | undefined>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  // Pinned to the first render: callers pass `dayjs()`-based values that are new objects every render, and a
  // changing fallback would make the date look changed on every render and re-run whatever depends on it.
  const [fallback] = useState<T>(initial);
  const [raw, setRaw] = useStoredState<string | null>(key, fallback ? fallback.toISOString() : null, "session");

  const value = useMemo(() => (raw ? (dayjs(raw) as T) : fallback), [raw, fallback]);

  const setValue = useCallback<Dispatch<SetStateAction<T>>>(
    (next) =>
      setRaw((previous) => {
        const current = previous ? (dayjs(previous) as T) : fallback;
        const resolved = typeof next === "function" ? next(current) : next;
        return resolved ? resolved.toISOString() : null;
      }),
    [setRaw, fallback],
  );

  return [value, setValue];
}

/** A date a screen is showing, such as the month of a table, remembered for the browser tab. */
export const useStoredDate = (key: string, initial: Dayjs) => useSessionDate<Dayjs>(key, initial);

/** The same for a date that may be unset: `empty` is `null` or `undefined`, whichever the screen uses. */
export const useStoredOptionalDate = <E extends null | undefined>(key: string, empty: E) =>
  useSessionDate<Dayjs | E>(key, empty);
