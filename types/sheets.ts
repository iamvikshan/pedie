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

/**
 * Represents the raw string data extracted directly from Google Sheets cells.
 * All values are optional strings because spreadsheet cells can be empty or unformatted.
 */
export interface SheetRow {
  sku?: string // Optional: Used to update existing, DB generates new ones if blank
  brand?: string // e.g., "Apple" (maps to products.brand_id)
  model?: string // e.g., "iPhone 15 Pro" (maps to products.name)
  category?: string // e.g., "Smartphones" (maps to categories.name/slug)

  // Listing specifics
  condition_grade?: string // 'new', 'premium', 'excellent', 'good', 'acceptable'
  storage?: string // e.g., "256GB"
  color?: string // e.g., "Natural Titanium"
  color_family?: string // e.g., "Natural" (for UI filters)
  ram?: string // e.g., "8GB"
  battery_health?: string // e.g., "100"

  // Pricing & Finance (Strings from Sheets like "KES 120,000" or "120000")
  cost_kes?: string // Internal Pedie cost
  local_price_kes?: string // Brand new retail price (CRITICAL for V2.1 Type B 'save_w_pedie_pct' math)
  price_kes?: string // Pedie's standard refurbished price
  sale_price_kes?: string // Pedie's discounted price (CRITICAL for V2.1 Type A 'discount_pct' math)

  // Rich Text / Arrays (Usually comma or newline separated in Sheets)
  notes?: string
  includes?: string // e.g., "Cable, Brick"
  images?: string // e.g., "url1.jpg, url2.jpg"

  // Metadata
  source?: string // e.g., "SWP", "PED"
  source_url?: string
  status?: string // 'draft', 'active', etc.
  listing_type?: string // 'standard', 'preorder'
  admin_notes?: string
}
