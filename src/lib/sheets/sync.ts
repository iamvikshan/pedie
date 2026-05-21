import { createAdminClient } from '@lib/supabase/admin'
import { parseSheetRow } from './parser'
import { getGoogleSheetsClient, fetchSheetData } from './client'
import { findOrCreateProduct } from './products'
import { syncBrandsFromSheet, syncBrandsToSheet } from './brands'
import { syncCategoriesFromSheet, syncCategoriesToSheet } from './categories'
import { syncPromotionsFromSheet, syncPromotionsToSheet } from './promotions'
import type { Database } from '@app-types/database'
import type {
  SyncSource,
  SyncReport,
  ExportOptions,
  ExportReport,
} from '@app-types/sheets'
import { SHEETS_TAB } from '@/config'

const listingHeaders = [
  'SKU',
  'Brand',
  'Model',
  'Category',
  'Condition Grade',
  'Price (KES)',
  'Sale Price (KES)',
  'RAM',
  'Warranty (Months)',
  'Notes',
  'Source',
  'Source ID',
  'Source URL',
  'Status',
  'Images',
  'Listing Type',
  'Includes',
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

  const brandsImport = await syncBrandsFromSheet(
    sheetsClient,
    spreadsheetId,
    supabase
  )
  const categoriesImport = await syncCategoriesFromSheet(
    sheetsClient,
    spreadsheetId,
    supabase
  )
  const promotionsImport = await syncPromotionsFromSheet(
    sheetsClient,
    spreadsheetId,
    supabase
  )

  report.details.push(
    `Brands: ${brandsImport.created} created, ${brandsImport.updated} updated`
  )
  report.details.push(
    `Categories: ${categoriesImport.created} created, ${categoriesImport.updated} updated`
  )
  report.details.push(
    `Promotions: ${promotionsImport.created} created, ${promotionsImport.updated} updated`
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
  const syncedSkus = new Set<string>()

  for (let i = 1; i < rows.length; i++) {
    try {
      const parsed = parseSheetRow(rows[i], headers)
      if (!parsed) {
        report.details.push(`Row ${i + 1}: Skipped (missing required fields)`)
        continue
      }

      if (!parsed.sku) {
        report.details.push(`Row ${i + 1}: Skipped (missing SKU)`)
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
        report.details.push(`Row ${i + 1}: Skipped (invalid or missing price)`)
        report.errors++
        continue
      }

      const salePriceKes = parsed.sale_price_kes
        ? parseInt(parsed.sale_price_kes, 10)
        : null
      let discountPct: number | null = null
      if (salePriceKes && salePriceKes < priceKes) {
        discountPct = Math.round(((priceKes - salePriceKes) / priceKes) * 100)
      }

      const listingData = {
        sku: parsed.sku!,
        product_id: productId,
        condition:
          parsed.condition_grade as Database['public']['Enums']['condition_grade'],
        price_kes: priceKes,
        sale_price_kes: salePriceKes,
        discount_pct: discountPct ?? undefined,
        images: parsed.images
          ? parsed.images
              .split(',')
              .map(url => url.trim())
              .filter(Boolean)
          : undefined,
        notes: parsed.notes ? [parsed.notes] : undefined,
        source: parsed.source || undefined,
        source_url: parsed.source_url || undefined,
        listing_type:
          (parsed.listing_type as
            | 'standard'
            | 'preorder'
            | 'affiliate'
            | 'referral') || 'standard',
        status:
          (parsed.status as Database['public']['Enums']['listing_status']) ||
          'active',
        ram: parsed.ram || undefined,
        includes: parsed.includes
          ? parsed.includes
              .split(',')
              .map(s => s.trim())
              .filter(Boolean)
          : undefined,
        admin_notes: parsed.admin_notes || undefined,
      }

      let existingListingId: string | null = null
      if (parsed.sku) {
        const { data: existing } = await supabase
          .from('listings')
          .select('id')
          .eq('sku', parsed.sku)
          .limit(1)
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
          report.details.push(`Row ${i + 1}: Update failed - ${error.message}`)
        } else {
          report.updated++
          report.details.push(`Row ${i + 1}: Updated ${existingListingId}`)
        }
      } else {
        const { data: inserted, error } = await supabase
          .from('listings')
          .insert(listingData)
          .select('id, sku')
          .single()
        if (error) {
          report.errors++
          report.details.push(`Row ${i + 1}: Insert failed - ${error.message}`)
        } else if (inserted) {
          report.created++
          report.details.push(
            `Row ${i + 1}: Created new listing (SKU: ${inserted.sku})`
          )
          syncedSkus.add(inserted.sku)
        }
      }
    } catch (err) {
      report.errors++
      report.details.push(
        `Row ${i + 1}: Error - ${err instanceof Error ? err.message : String(err)}`
      )
    }
  }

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
              status:
                'archived' as Database['public']['Enums']['listing_status'],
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

  if (listings && listings.length > 0) {
    const existingSkus = new Set<string>()
    if (mode === 'additive') {
      const existingRows = await fetchSheetData(
        sheetsClient,
        spreadsheetId,
        SHEETS_TAB.listings
      )
      if (existingRows.length > 1) {
        const skuIndex = existingRows[0].findIndex(
          h => h.toLowerCase().trim() === 'sku'
        )
        if (skuIndex >= 0) {
          for (let i = 1; i < existingRows.length; i++) {
            const sku = existingRows[i][skuIndex]?.trim()
            if (sku) existingSkus.add(sku)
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
    for (const row of (junctionData ?? []) as unknown as Array<{
      product_id: string
      category: { slug: string } | null
    }>) {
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
      const effectivePrice =
        (
          listing as unknown as { effective_price_kes?: number }
        ).effective_price_kes?.toString() || ''

      sheetRows.push([
        listing.sku || '',
        product?.brand?.name || '',
        product?.name || '',
        productCategoryMap.get(listing.product_id) || '',
        (listing.condition as string) || '',
        listing.price_kes?.toString() || '',
        effectivePrice,
        listing.ram || '',
        '', // warranty_months
        Array.isArray(listing.notes) ? listing.notes.join(', ') : '',
        // V2.1 RESTORED: Map source and source_url back to the sheet
        (listing.source as string) || '',
        (listing.source_url as string) || '',
        (listing.status as string) || '',
        Array.isArray(listing.images) ? listing.images.join(',') : '',
        (listing.listing_type as string) || 'standard',
        Array.isArray(listing.includes) ? listing.includes.join(',') : '',
        listing.admin_notes || '',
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

  report.tabs!.brands = await syncBrandsToSheet(
    sheetsClient,
    spreadsheetId,
    supabase
  )
  report.tabs!.categories = await syncCategoriesToSheet(
    sheetsClient,
    spreadsheetId,
    supabase
  )
  report.tabs!.promotions = await syncPromotionsToSheet(
    sheetsClient,
    spreadsheetId,
    supabase
  )

  return report
}
