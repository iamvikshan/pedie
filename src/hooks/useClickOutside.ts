'use client'

import { useEffect, type RefObject } from 'react'

/**
 * Calls `onClickOutside` when a mousedown event occurs outside
 * the element referenced by `ref`. Handles detached DOM nodes
 * (e.g., React portals) via an `isConnected` guard.
 */
export function useClickOutside(
  ref: RefObject<HTMLElement | null>,
  onClickOutside: () => void,
  enabled = true
) {
  useEffect(() => {
    if (!enabled) return

    const handler = (e: MouseEvent) => {
      const target = e.target as Node
      if (!target.isConnected) return
      if (ref.current && !ref.current.contains(target)) {
        onClickOutside()
      }
    }

    document.addEventListener('mousedown', handler)
    return () => {
      document.removeEventListener('mousedown', handler)
    }
  }, [ref, onClickOutside, enabled])
}
