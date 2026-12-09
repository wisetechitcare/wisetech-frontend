import { useCallback, useEffect, useRef, useState } from "react"

export interface ServerSearchPage<T> {
  items: T[]
  /** The server holds more matches than it sent. */
  hasMore: boolean
}

/**
 * The state behind a `SearchSelect` in server-search mode (`onSearch`): one page of matches for what was typed.
 *
 * - `search(q)` is for keystrokes — debounced, so typing "kurla" is one request, not five.
 * - `load(q)` is immediate — for the first page and for "the filters around this field changed".
 * - A newer request aborts the one before it, and a late response is dropped, so a slow answer for "ku" can
 *   never overwrite the answer for "kurla".
 *
 * `fetchPage` is read through a ref, so it may close over the current filters without being a dependency; the
 * caller calls `load()` when those filters change.
 */
export function useServerSearch<T>(
  fetchPage: (query: string, signal: AbortSignal) => Promise<ServerSearchPage<T>>,
  delay = 250,
) {
  const [items, setItems] = useState<T[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(false)

  const fetchRef = useRef(fetchPage)
  fetchRef.current = fetchPage
  const controller = useRef<AbortController | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cancelPending = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    controller.current?.abort()
    controller.current = null
  }, [])

  const load = useCallback((query = "") => {
    cancelPending()
    const ctrl = new AbortController()
    controller.current = ctrl
    setLoading(true)
    fetchRef.current(query, ctrl.signal)
      .then((page) => {
        if (ctrl.signal.aborted) return
        setItems(page.items)
        setHasMore(page.hasMore)
      })
      .catch(() => {
        // An aborted or failed search leaves the previous page in place; the field stays usable.
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false)
      })
  }, [cancelPending])

  const search = useCallback((query: string) => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => load(query), delay)
  }, [load, delay])

  const clear = useCallback(() => {
    cancelPending()
    setItems([])
    setHasMore(false)
    setLoading(false)
  }, [cancelPending])

  useEffect(() => cancelPending, [cancelPending])

  return { items, hasMore, loading, search, load, clear }
}
