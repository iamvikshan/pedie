export type SyncSource = 'admin' | 'sheets' | 'system'

export type SyncReport = {
  created: number
  updated: number
  deleted: number
  errors: number
  details: string[]
}

export type ExportOptions = {
  mode?: 'additive' | 'full'
  source?: SyncSource
}

export type ExportReport = {
  rows: number
  skipped: number
  errors: number
  details: string[]
  tabs?: Record<string, { rows: number; errors: number }>
}

import { z } from 'zod'
import { sheetRowSchema } from './schemas'

/**
 * Represents the raw string data extracted directly from Google Sheets cells.
 * Inferred dynamically from sheetRowSchema in schemas.ts to ensure single source of truth.
 */
export type SheetRow = z.infer<typeof sheetRowSchema>
