import { createContext, useContext, useEffect, useState } from "react";

/** A period a container wants its toggles to open on (e.g. an employee popup → "monthly").
 *  Inside it the remembered value is neither read nor overwritten. */
export const InitialPeriodContext = createContext<string | null>(null);

/** useState that remembers its value in localStorage, so a period/tab selection
 *  survives navigating away and back. `allowed` guards against a stale key from
 *  an older build restoring a mode the page no longer renders. */
export function usePersistedState<T extends string = string>(
  storageKey: string,
  initial: string,
  allowed?: readonly string[]
) {
  const forced = useContext(InitialPeriodContext);
  const override = forced && (!allowed || allowed.includes(forced)) ? forced : null;
  const [value, setValue] = useState<T>(() => {
    if (override) return override as T;
    const saved = localStorage.getItem(storageKey);
    if (!saved) return initial as T;
    return (!allowed || allowed.includes(saved) ? saved : initial) as T;
  });

  useEffect(() => {
    if (!override) localStorage.setItem(storageKey, value);
  }, [storageKey, value, override]);

  return [value, setValue] as const;
}
