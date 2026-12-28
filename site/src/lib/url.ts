import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * View state lives in the URL, so any view can be shared or reloaded.
 * `set` merges; null or '' removes. Choices replace by default; pass push for steps worth
 * returning to with Back.
 */
export function useUrlState() {
  const [params, setParams] = useSearchParams()
  const set = useCallback(
    (patch: Record<string, string | number | null>, push = false) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [key, value] of Object.entries(patch)) {
            if (value === null || value === '') next.delete(key)
            else next.set(key, String(value))
          }
          return next
        },
        { replace: !push, preventScrollReset: true },
      )
    },
    [setParams],
  )
  return [params, set] as const
}

export const listParam = (params: URLSearchParams, key: string) =>
  (params.get(key) ?? '').split(',').filter(Boolean)
