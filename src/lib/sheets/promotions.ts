import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@app-types/database'
import type { sheets_v4 } from 'googleapis'
import { fetchSheetData } from './client'
import { SHEETS_TAB } from '@/config'
import { sheetPromotionRowSchema } from '@app-types/schemas'

export async function syncPromotionsFromSheet(
  sheetsClient: sheets_v4.Sheets,
  spreadsheetId: string,
  supabase: SupabaseClient<Database>
): Promise<{ created: number; updated: number; errors: number }> {
  try {
    const rows = await fetchSheetData(
      sheetsClient,
      spreadsheetId,
      SHEETS_TAB.promotions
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

      const parsedResult = sheetPromotionRowSchema.safeParse(data)
      if (!parsedResult.success) {
        errors++
        continue
      }
      const validated = parsedResult.data

      // V2.1: Removed 'type' from lookup as it no longer exists
      const { data: existing } = await supabase
        .from('promotions')
        .select('id')
        .eq('name', validated.name)
        .limit(1)
        .maybeSingle()

      // V2.1: Adjusted payload to match existing columns only
      const promoPayload = {
        name: validated.name,
        listing_sku: validated.listing_sku ?? null,
        discount_amount_kes: validated.discount_amount_kes
          ? parseInt(validated.discount_amount_kes, 10) || null
          : null,
        starts_at: validated.starts_at ?? new Date().toISOString(),
        ends_at:
          validated.ends_at ??
          new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        is_active: validated.is_active !== 'false',
      }

      if (existing) {
        const { error } = await supabase
          .from('promotions')
          .update(promoPayload)
          .eq('id', existing.id)
        if (error) errors++
        else updated++
      } else {
        const { error } = await supabase.from('promotions').insert(promoPayload)
        if (error) errors++
        else created++
      }
    }
    return { created, updated, errors }
  } catch {
    return { created: 0, updated: 0, errors: 0 }
  }
}

export async function syncPromotionsToSheet(
  sheetsClient: sheets_v4.Sheets,
  spreadsheetId: string,
  supabase: SupabaseClient<Database>
): Promise<{ rows: number; errors: number }> {
  // V2.1: Selecting only columns that exist in your current schema
  const { data: promotions, error } = await supabase
    .from('promotions')
    .select(
      'name, listing_sku, discount_amount_kes, starts_at, ends_at, is_active'
    )

  if (error ?? !promotions) return { rows: 0, errors: 1 }

  const promotionsHeaders = [
    'Name',
    'Listing SKU',
    'Discount Amount (KES)',
    'Starts At',
    'Ends At',
    'Is Active',
  ]
  const rows: string[][] = [
    promotionsHeaders,
    ...promotions.map(p => [
      p.name || '',
      p.listing_sku ?? '',
      p.discount_amount_kes?.toString() ?? '',
      p.starts_at || '',
      p.ends_at || '',
      String(p.is_active),
    ]),
  ]

  try {
    await sheetsClient.spreadsheets.values.update({
      spreadsheetId,
      range: SHEETS_TAB.promotions,
      valueInputOption: 'RAW',
      requestBody: { values: rows },
    })
    return { rows: promotions.length, errors: 0 }
  } catch {
    return { rows: 0, errors: 1 }
  }
}
