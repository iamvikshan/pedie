import { createAdminClient } from '@lib/supabase/admin'
import { parseSheetRow } from './parser'
import { getGoogleSheetsClient, fetchSheetData } from './client'
import { findOrCreateProduct } from './products'
import { syncBrandsFromSheet, syncBrandsToSheet } from './brands'
import { syncCategoriesFromSheet, syncCategoriesToSheet } from './categories'
import { syncPromotionsFromSheet, syncPromotionsToSheet } from './promotions'
import type { Database } from '@app-types/database'
import { sheetRowSchema } from '@app-types/schemas'
import type {
  SyncSource,
  SyncReport,
  ExportOptions,
  ExportReport,
} from '@app-types/sheets'
import { SHEETS_TAB } from '@/config'

// V2.1 Architecture Headers: Perfectly aligned with the Database schema
const listingHeaders = [
  'SKU',
  'Brand',
  'Model',
  'Category',
  'Condition Grade',
  'Storage',
  'Color',
  'Color Family',
  'RAM',
  'Battery Health',
  'Cost (KES)',
  'Local Price (KES)',
  'Price (KES)',
  'Sale Price (KES)',
  'Notes',
  'Includes',
  'Images',
  'Source',
  'Source URL',
  'Status',
  'Listing Type',
  'Admin Notes',
]

export async function syncFromSheets(
  source: SyncSource = 'sheets'
): Promise<SyncReport> {
  console.log(`Starting Google Sheets Sync triggered by: ${source}`)

  const report: SyncReport = {
    created: 0,
    updated: 0,
    deleted: 0,
    errors: 0,
    details: [],
  }
  const spreadsheetId = process.env.GS_SPREADSHEET_ID

  if (!spreadsheetId) throw new Error('Missing GS_SPREADSHEET_ID env var')

  const sheetsClient = getGoogleSheetsClient()
  const supabase = createAdminClient()

  const [brandsImport, categoriesImport, promotionsImport] = await Promise.all([
    syncBrandsFromSheet(sheetsClient, spreadsheetId, supabase),
    syncCategoriesFromSheet(sheetsClient, spreadsheetId, supabase),
    syncPromotionsFromSheet(sheetsClient, spreadsheetId, supabase),
  ])

  report.details.push(
    `Brands: ${brandsImport.created.toString()} created, ${brandsImport.updated.toString()} updated`
  )
  report.details.push(
    `Categories: ${categoriesImport.created.toString()} created, ${categoriesImport.updated.toString()} updated`
  )
  report.details.push(
    `Promotions: ${promotionsImport.created.toString()} created, ${promotionsImport.updated.toString()} updated`
  )

  const rows = await fetchSheetData(
    sheetsClient,
    spreadsheetId,
    SHEETS_TAB.listings
  )
  if (rows.length < 2) {
    report.details.push('No data rows found in sheet')
    return report
  }

  const headers = rows[0]
  if (!headers) return report
  const syncedSkus = new Set<string>()

  for (let i = 1; i < rows.length; i++) {
    try {
      const row = rows[i]
      if (!row) continue
      const parsed = parseSheetRow(row, headers)
      if (!parsed) {
        report.details.push(
          `Row ${(i + 1).toString()}: Skipped (missing required fields)`
        )
        continue
      }

      const parsedResult = sheetRowSchema.safeParse(parsed)
      if (!parsedResult.success) {
        report.details.push(
          `Row ${(i + 1).toString()}: Skipped (schema validation failed: ${parsedResult.error.message})`
        )
        report.errors++
        continue
      }
      if (!parsed.brand || !parsed.model || !parsed.category) {
        report.details.push(
          `Row ${(i + 1).toString()}: Skipped (missing brand, model, or category)`
        )
        report.errors++
        continue
      }
      if (!parsed.sku) {
        report.details.push(`Row ${(i + 1).toString()}: Skipped (missing SKU)`)
        report.errors++
        continue
      }

      syncedSkus.add(parsed.sku)

      const productId = await findOrCreateProduct(
        supabase,
        parsed.brand,
        parsed.model,
        parsed.category.toLowerCase().replace(/\s+/g, '-')
      )

      const priceKes = parsed.price_kes ? parseInt(parsed.price_kes, 10) : 0
      if (priceKes === 0 || Number.isNaN(priceKes)) {
        report.details.push(
          `Row ${(i + 1).toString()}: Skipped (invalid or missing price)`
        )
        report.errors++
        continue
      }

      const salePriceKes = parsed.sale_price_kes
        ? parseInt(parsed.sale_price_kes, 10)
        : null
      // V2.1 Payload: Feeding the exact columns needed for Type A and Type B Math
      const listingData = {
        sku: parsed.sku,
        product_id: productId,
        condition:
          parsed.condition_grade as Database['public']['Enums']['condition_grade'],
        storage: parsed.storage ?? null,
        color: parsed.color ?? null,
        color_family: parsed.color_family ?? null,
        battery_health: parsed.battery_health
          ? parseInt(parsed.battery_health, 10)
          : null,
        landed_cost: parsed.cost_kes ? parseInt(parsed.cost_kes, 10) : null,
        msrp: parsed.local_price_kes
          ? parseInt(parsed.local_price_kes, 10)
          : null,
        retail_price: priceKes,
        sale_price: salePriceKes,
        images: parsed.images
          ? parsed.images
              .split(',')
              .map(url => url.trim())
              .filter(Boolean)
          : null,
        notes: parsed.notes ? [parsed.notes] : null,
        includes: parsed.includes
          ? parsed.includes
              .split(',')
              .map(s => s.trim())
              .filter(Boolean)
          : null,
        source: parsed.source ?? null,
        source_url: parsed.source_url ?? null,
        listing_type:
          (parsed.listing_type as
            | 'standard'
            | 'preorder'
            | 'affiliate'
            | 'referral'
            | undefined) ?? 'standard',
        status:
          (parsed.status as
            | Database['public']['Enums']['listing_status']
            | undefined) ?? 'active',
        admin_notes: parsed.admin_notes ?? null,
        checkout_price:
          salePriceKes !== null && salePriceKes > 0 ? salePriceKes : priceKes,
      }

      let existingListingId: string | null = null
      if (parsed.sku) {
        const { data: existing } = await supabase
          .from('listings')
          .select('id')
          .eq('sku', parsed.sku)
          .maybeSingle()
        if (existing) existingListingId = existing.id
      }

      if (existingListingId) {
        const { error } = await supabase
          .from('listings')
          .update(listingData)
          .eq('id', existingListingId)
        if (error) {
          report.errors++
          report.details.push(
            `Row ${(i + 1).toString()}: Update failed - ${error.message}`
          )
        } else {
          report.updated++
          report.details.push(
            `Row ${(i + 1).toString()}: Updated ${existingListingId}`
          )
        }
      } else {
        const { data: inserted, error } = await supabase
          .from('listings')
          .insert(listingData)
          .select('id, sku')
          .single()
        if (error) {
          report.errors++
          report.details.push(
            `Row ${(i + 1).toString()}: Insert failed - ${error.message}`
          )
        } else {
          report.created++
          report.details.push(
            `Row ${(i + 1).toString()}: Created new listing (SKU: ${inserted.sku})`
          )
          syncedSkus.add(inserted.sku)
        }
      }
    } catch (err) {
      report.errors++
      report.details.push(
        `Row ${(i + 1).toString()}: Error - ${err instanceof Error ? err.message : String(err)}`
      )
    }
  }

  // Archive missing SKUs
  const { data: allListings } = await supabase
    .from('listings')
    .select('id, sku')
  if (allListings) {
    for (const listing of allListings) {
      if (!syncedSkus.has(listing.sku)) {
        const { error: deleteError } = await supabase
          .from('listings')
          .delete()
          .eq('id', listing.id)
        if (deleteError) {
          const { error: updateError } = await supabase
            .from('listings')
            .update({
              status: 'archived',
            })
            .eq('id', listing.id)
          if (updateError) report.errors++
          else report.deleted++
        } else {
          report.deleted++
        }
      }
    }
  }

  return report
}

export async function syncToSheets(
  options: ExportOptions = {}
): Promise<ExportReport> {
  const mode = options.mode ?? 'additive'
  const report: ExportReport = {
    rows: 0,
    skipped: 0,
    errors: 0,
    details: [],
    tabs: {},
  }

  const spreadsheetId = process.env.GS_SPREADSHEET_ID
  if (!spreadsheetId) throw new Error('Missing GS_SPREADSHEET_ID env var')

  const supabase = createAdminClient()
  const sheetsClient = getGoogleSheetsClient()

  const { data: listings, error } = await supabase
    .from('listings')
    .select('*, products:product_id(name, slug, brand:brands(name, slug))')
    .order('created_at')

  if (error) throw new Error(`Failed to fetch listings: ${error.message}`)

  if (listings.length > 0) {
    const existingSkus = new Set<string>()
    if (mode === 'additive') {
      const existingRows = await fetchSheetData(
        sheetsClient,
        spreadsheetId,
        SHEETS_TAB.listings
      )
      if (existingRows.length > 1) {
        const firstRow = existingRows[0]
        if (firstRow) {
          const skuIndex = firstRow.findIndex(
            h => h.toLowerCase().trim() === 'sku'
          )
          if (skuIndex >= 0) {
            for (let i = 1; i < existingRows.length; i++) {
              const row = existingRows[i]
              if (!row) continue
              const sku = row[skuIndex]?.trim()
              if (sku) existingSkus.add(sku)
            }
          }
        }
      }
    }

    const productIds = [
      ...new Set(listings.map(l => l.product_id).filter(Boolean)),
    ]
    const { data: junctionData } = await supabase
      .from('product_categories')
      .select('product_id, category:categories(slug)')
      .in('product_id', productIds)
      .eq('is_primary', true)

    const productCategoryMap = new Map<string, string>()
    for (const row of (junctionData ?? []) as unknown as {
      product_id: string
      category: { slug: string } | null
    }[]) {
      if (row.category?.slug)
        productCategoryMap.set(row.product_id, row.category.slug)
    }

    const sheetRows: string[][] = mode === 'full' ? [listingHeaders] : []

    for (const listing of listings) {
      if (mode === 'additive' && existingSkus.has(listing.sku)) {
        report.skipped++
        continue
      }

      const product = listing.products as unknown as {
        name: string
        brand: { name: string } | null
      } | null

      // V2.1 Fix: Map exactly to the 22 indices in listingHeaders
      sheetRows.push([
        listing.sku,
        product?.brand?.name ?? '',
        product?.name ?? '',
        productCategoryMap.get(listing.product_id) ?? '',
        listing.condition,
        listing.storage ?? '',
        listing.color ?? '',
        listing.color_family ?? '',
        '', // RAM was dropped from listings schema
        listing.battery_health?.toString() ?? '',
        listing.landed_cost?.toString() ?? '',
        listing.msrp?.toString() ?? '',
        listing.retail_price.toString(),
        listing.sale_price?.toString() ?? '',
        Array.isArray(listing.notes) ? listing.notes.join(', ') : '',
        Array.isArray(listing.includes) ? listing.includes.join(', ') : '',
        Array.isArray(listing.images) ? listing.images.join(',') : '',
        listing.source ?? '',
        listing.source_url ?? '',
        listing.status,
        listing.listing_type,
        listing.admin_notes ?? '',
      ])
      report.rows++
    }

    if (sheetRows.length > 0 && mode === 'full') {
      await sheetsClient.spreadsheets.values.update({
        spreadsheetId,
        range: SHEETS_TAB.listings,
        valueInputOption: 'RAW',
        requestBody: { values: sheetRows },
      })
    } else if (sheetRows.length > 0 && mode === 'additive') {
      if (existingSkus.size === 0) sheetRows.unshift(listingHeaders)
      await sheetsClient.spreadsheets.values.append({
        spreadsheetId,
        range: SHEETS_TAB.listings,
        valueInputOption: 'RAW',
        requestBody: { values: sheetRows },
      })
    }
  }

  report.tabs ??= {}
  report.tabs.brands = await syncBrandsToSheet(
    sheetsClient,
    spreadsheetId,
    supabase
  )
  report.tabs.categories = await syncCategoriesToSheet(
    sheetsClient,
    spreadsheetId,
    supabase
  )
  report.tabs.promotions = await syncPromotionsToSheet(
    sheetsClient,
    spreadsheetId,
    supabase
  )

  return report
}
