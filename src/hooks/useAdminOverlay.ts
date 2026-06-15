'use client'

import { useSearchParams, usePathname } from 'next/navigation'
import { useCallback } from 'react'

/**
 * Hook for URL-driven admin overlay states.
 * Mutates URL query parameters client-side (shallow navigation) using window.history,
 * avoiding unnecessary Server Component re-renders.
 */
export function useAdminOverlay() {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const updateUrl = useCallback(
    (params: URLSearchParams, action: 'push' | 'replace' = 'push') => {
      const queryString = params.toString()
      const url = queryString ? `?${queryString}` : pathname

      if (action === 'push') {
        window.history.pushState(null, '', url)
      } else {
        window.history.replaceState(null, '', url)
      }

      window.dispatchEvent(new PopStateEvent('popstate'))
    },
    [pathname]
  )

  const openNew = useCallback(
    (type: string) => {
      const params = new URLSearchParams(window.location.search)
      params.set('new', type)
      params.delete('edit')
      updateUrl(params, 'push')
    },
    [updateUrl]
  )

  const openEdit = useCallback(
    (id: string) => {
      const params = new URLSearchParams(window.location.search)
      params.set('edit', id)
      params.delete('new')
      updateUrl(params, 'push')
    },
    [updateUrl]
  )

  const openFilters = useCallback(() => {
    const params = new URLSearchParams(window.location.search)
    params.set('filters', 'open')
    updateUrl(params, 'push')
  }, [updateUrl])

  const closeOverlay = useCallback(
    (key: 'new' | 'edit' | 'filters' | 'all') => {
      const params = new URLSearchParams(window.location.search)
      if (key === 'all') {
        params.delete('new')
        params.delete('edit')
        params.delete('filters')
      } else {
        params.delete(key)
      }
      updateUrl(params, 'push')
    },
    [updateUrl]
  )

  const newType = searchParams.get('new')
  const editId = searchParams.get('edit')
  const filtersOpen = searchParams.get('filters') === 'open'

  return {
    newType,
    editId,
    filtersOpen,
    openNew,
    openEdit,
    openFilters,
    closeOverlay,
    isOverlayOpen: !!newType || !!editId || filtersOpen,
  }
}
