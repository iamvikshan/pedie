export type SyncSource = 'admin' | 'sheets' | 'system'

export interface SyncReport {
  created: number
  updated: number
  deleted: number
  errors: number
  details: string[]
}

export interface ExportOptions {
  mode?: 'additive' | 'full'
  source?: SyncSource
}

export interface ExportReport {
  rows: number
  skipped: number
  errors: number
  details: string[]
  tabs?: Record<string, { rows: number; errors: number }>
}
export interface SheetRow {
  sku?: string
  brand: string
  model: string
  category: string
  condition_grade: string
  price_kes?: string
  sale_price_kes?: string
  warranty_months?: string
  ram?: string
  notes?: string
  source?: string
  source_id?: string
  source_url?: string
  status?: string
  images?: string
  listing_type?: string
  includes?: string
  admin_notes?: string
}
