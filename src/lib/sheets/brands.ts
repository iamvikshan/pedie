import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@app-types/database'
import type { sheets_v4 } from 'googleapis'
import { fetchSheetData } from './client'
import { SHEETS_TAB } from '@/config'
import { sheetBrandRowSchema } from '@app-types/schemas'

export async function syncBrandsFromSheet(
  sheetsClient: sheets_v4.Sheets,
  spreadsheetId: string,
  supabase: SupabaseClient<Database>
): Promise<{ created: number; updated: number; errors: number }> {
  try {
    const rows = await fetchSheetData(
      sheetsClient,
      spreadsheetId,
      SHEETS_TAB.brands
    )
    if (rows.length < 2) return { created: 0, updated: 0, errors: 0 }

    const firstRow = rows[0]
    if (!firstRow) return { created: 0, updated: 0, errors: 0 }
    const headers = firstRow.map(h => h.toLowerCase().trim())
    let created = 0,
      updated = 0,
      errors = 0

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i]
      if (!row) continue
      const data: Record<string, string> = {}
      headers.forEach((h, idx) => {
        data[h] = row[idx]?.trim() ?? ''
      })

      const parsedResult = sheetBrandRowSchema.safeParse(data)
      if (!parsedResult.success) {
        errors++
        continue
      }
      const validated = parsedResult.data

      const { data: existing } = await supabase
        .from('brands')
        .select('id')
        .eq('slug', validated.slug)
        .limit(1)
        .maybeSingle()

      // V2.1 FIX: Using 'website' instead of 'website_url'
      const brandPayload = {
        name: validated.name,
        slug: validated.slug,
        logo: validated.logo_url ?? null,
        website: validated.website_url ?? null,
        is_active: validated.is_active !== 'false',
        sort_order: validated.sort_order
          ? parseInt(validated.sort_order, 10) || 0
          : 0,
      }

      if (existing) {
        const { error } = await supabase
          .from('brands')
          .update(brandPayload)
          .eq('id', existing.id)
        if (error) errors++
        else updated++
      } else {
        const { error } = await supabase.from('brands').insert(brandPayload)
        if (error) errors++
        else created++
      }
    }
    return { created, updated, errors }
  } catch {
    return { created: 0, updated: 0, errors: 0 }
  }
}

export async function syncBrandsToSheet(
  sheetsClient: sheets_v4.Sheets,
  spreadsheetId: string,
  supabase: SupabaseClient<Database>
): Promise<{ rows: number; errors: number }> {
  // V2.1 FIX: Selecting 'website' instead of 'website_url'
  const { data: brands, error } = await supabase
    .from('brands')
    .select('name, slug, logo, website, is_active, sort_order')
    .order('sort_order')

  if (error || !brands) return { rows: 0, errors: 1 }

  const brandHeaders = [
    'Name',
    'Slug',
    'Logo URL',
    'Website URL',
    'Is Active',
    'Sort Order',
  ]
  const rows: string[][] = [
    brandHeaders,
    // V2.1 FIX: Use b.website to access the data
    ...brands.map(b => [
      b.name,
      b.slug,
      b.logo ?? '',
      b.website ?? '',
      String(b.is_active),
      String(b.sort_order),
    ]),
  ]

  try {
    await sheetsClient.spreadsheets.values.update({
      spreadsheetId,
      range: SHEETS_TAB.brands,
      valueInputOption: 'RAW',
      requestBody: { values: rows },
    })
    return { rows: brands.length, errors: 0 }
  } catch {
    return { rows: 0, errors: 1 }
  }
}
