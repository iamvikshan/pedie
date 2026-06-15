import { useState } from 'react'
import type { RowSelectionState } from '@tanstack/react-table'

type UseGridSelectionOptions = {
  clearTrigger?: unknown
}

/**
 * Reusable hook to manage TanStack table row selection state and compute selected items.
 */
export function useGridSelection<T>(
  data: T[],
  options?: UseGridSelectionOptions
) {
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})

  const [prevTrigger, setPrevTrigger] = useState<unknown>(options?.clearTrigger)
  if (options?.clearTrigger !== prevTrigger) {
    setPrevTrigger(options?.clearTrigger)
    setRowSelection({})
  }

  const selectedIndices = Object.keys(rowSelection).filter(
    key => rowSelection[key]
  )
  const selectedRows = selectedIndices
    .map(idx => data[Number(idx)])
    .filter((row): row is T => row !== undefined)
  const selectedCount = selectedRows.length

  const clearSelection = () => {
    setRowSelection({})
  }

  return {
    rowSelection,
    setRowSelection,
    selectedRows,
    selectedCount,
    clearSelection,
  }
}
