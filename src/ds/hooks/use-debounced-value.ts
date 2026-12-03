import { useState, useEffect } from "react"

/** Returns `value` after it has been stable for `delay` ms. Delay ≤ 0 passes through instantly. */
export function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    if (delay <= 0) { setDebounced(value); return }
    const id = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(id)
  }, [value, delay])
  return debounced
}
