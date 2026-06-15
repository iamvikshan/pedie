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

  const result: SheetRow = {
    brand: data.brand,
    model: data.model,
    category: data.category,
    condition_grade: data.condition_grade || 'good',
  }

  if (data.sku) result.sku = data.sku
  if (data.storage) result.storage = data.storage
  if (data.color) result.color = data.color
  if (data.color_family) result.color_family = data.color_family
  if (data.ram) result.ram = data.ram

  if (data.battery_health) {
    const bh = cleanNumericString(data.battery_health)
    if (bh) result.battery_health = bh
  }

  if (data.cost_kes) {
    const val = cleanNumericString(data.cost_kes)
    if (val) result.cost_kes = val
  }
  if (data.local_price_kes) {
    const val = cleanNumericString(data.local_price_kes)
    if (val) result.local_price_kes = val
  }
  if (data.price_kes) {
    const val = cleanNumericString(data.price_kes)
    if (val) result.price_kes = val
  }
  if (data.sale_price_kes) {
    const val = cleanNumericString(data.sale_price_kes)
    if (val) result.sale_price_kes = val
  }

  if (data.notes) result.notes = data.notes
  if (data.includes) result.includes = data.includes
  if (data.images) result.images = data.images
  if (data.source) result.source = data.source
  if (data.source_url) result.source_url = data.source_url
  if (data.status) result.status = data.status
  if (data.listing_type) result.listing_type = data.listing_type
  if (data.admin_notes) result.admin_notes = data.admin_notes

  return result
}
