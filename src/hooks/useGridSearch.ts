import { useState, useEffect, useTransition } from 'react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { useDebounce } from 'use-debounce'

interface UseGridSearchOptions {
  initialValue: string
  paramName?: string
  debounceMs?: number
}

/**
 * Clean grid search hook that manages local state, debounces inputs,
 * and synchronizes with next/navigation routing parameters cleanly inside transitions.
 */
export function useGridSearch({
  initialValue,
  paramName = 'search',
  debounceMs = 300,
}: UseGridSearchOptions) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()
  const [localSearch, setLocalSearch] = useState(initialValue)
  const [debouncedSearch] = useDebounce(localSearch, debounceMs)
  const [prevInitial, setPrevInitial] = useState(initialValue)

  if (initialValue !== prevInitial) {
    setPrevInitial(initialValue)
    setLocalSearch(initialValue)
  }

  useEffect(() => {
    if (debouncedSearch !== initialValue) {
      const params = new URLSearchParams(searchParams.toString())
      if (debouncedSearch) {
        params.set(paramName, debouncedSearch)
      } else {
        params.delete(paramName)
      }
      params.set('page', '1')
      startTransition(() => {
        router.replace(`${pathname}?${params.toString()}`)
      })
    }
  }, [debouncedSearch, initialValue, pathname, searchParams, router, paramName])

  return [localSearch, setLocalSearch, isPending] as const
}
