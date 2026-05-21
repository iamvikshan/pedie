import { SheetRow } from '@app-types/sheets'
export const HEADER_MAP: Record<string, string> = {
  sku: 'sku',
  brand: 'brand',
  model: 'model',
  category: 'category',
  'condition grade': 'condition_grade',
  storage: 'storage',
  color: 'color',
  'color family': 'color_family',
  ram: 'ram',
  'battery health': 'battery_health',
  'cost (kes)': 'cost_kes',
  'local price (kes)': 'local_price_kes',
  'price (kes)': 'price_kes',
  'sale price (kes)': 'sale_price_kes',
  notes: 'notes',
  includes: 'includes',
  images: 'images',
  source: 'source',
  'source url': 'source_url',
  status: 'status',
  'listing type': 'listing_type',
  'admin notes': 'admin_notes',

  // Backward compat: also accept snake_case headers
  condition_grade: 'condition_grade',
  color_family: 'color_family',
  battery_health: 'battery_health',
  cost_kes: 'cost_kes',
  local_price_kes: 'local_price_kes',
  price_kes: 'price_kes',
  sale_price_kes: 'sale_price_kes',
  source_url: 'source_url',
  listing_type: 'listing_type',
  admin_notes: 'admin_notes',
}

export function cleanNumericString(value: string): string {
  if (value == null) return ''
  if (typeof value !== 'string') value = String(value)
  // Detect negative: find a minus sign before the first digit
  const firstDigitIndex = value.search(/\d/)
  const hasNegative =
    firstDigitIndex > -1
      ? value.slice(0, firstDigitIndex).includes('-')
      : value.includes('-')
  // Strip everything except digits and dots
  const raw = value.replace(/[^0-9.]/g, '')
  // Keep only the first decimal point
  const firstDot = raw.indexOf('.')
  const digits =
    firstDot === -1
      ? raw
      : raw.slice(0, firstDot + 1) + raw.slice(firstDot + 1).replace(/\./g, '')
  // Return empty string for invalid results
  if (!digits || digits === '.') return ''
  return hasNegative ? `-${digits}` : digits
}

export function parseSheetRow(
  row: string[],
  headers: string[]
): SheetRow | null {
  if (!row || row.length === 0) return null

  const data: Record<string, string> = {}
  headers.forEach((header, index) => {
    const key =
      HEADER_MAP[header.toLowerCase().trim()] ??
      header.toLowerCase().trim().replace(/\s+/g, '_')
    data[key] = row[index]?.trim() || ''
  })

  // We strictly require the conceptual product identifiers
  if (!data.brand || !data.model || !data.category) return null

  return {
    sku: data.sku || undefined,
    brand: data.brand,
    model: data.model,
    category: data.category,

    // Specs & Condition
    condition_grade: data.condition_grade || 'good',
    storage: data.storage || undefined,
    color: data.color || undefined,
    color_family: data.color_family || undefined,
    ram: data.ram || undefined,
    battery_health: data.battery_health
      ? cleanNumericString(data.battery_health) || undefined
      : undefined,

    // V2.1 Pricing Math Inputs
    cost_kes: data.cost_kes
      ? cleanNumericString(data.cost_kes) || undefined
      : undefined,
    local_price_kes: data.local_price_kes
      ? cleanNumericString(data.local_price_kes) || undefined
      : undefined,
    price_kes: data.price_kes
      ? cleanNumericString(data.price_kes) || undefined
      : undefined,
    sale_price_kes: data.sale_price_kes
      ? cleanNumericString(data.sale_price_kes) || undefined
      : undefined,

    // Metadata & Arrays
    notes: data.notes || undefined,
    includes: data.includes || undefined,
    images: data.images || undefined,
    source: data.source || undefined,
    source_url: data.source_url || undefined,
    status: data.status || undefined,
    listing_type: data.listing_type || undefined,
    admin_notes: data.admin_notes || undefined,
  }
}
