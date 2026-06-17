import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@app-types/database'
import type { sheets_v4 } from 'googleapis'
import { fetchSheetData } from './client'
import { SHEETS_TAB } from '@/config'
import { sheetCategoryRowSchema } from '@app-types/schemas'

export async function syncCategoriesFromSheet(
  sheetsClient: sheets_v4.Sheets,
  spreadsheetId: string,
  supabase: SupabaseClient<Database>
): Promise<{ created: number; updated: number; errors: number }> {
  try {
    const rows = await fetchSheetData(
      sheetsClient,
      spreadsheetId,
      SHEETS_TAB.categories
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

      const parsedResult = sheetCategoryRowSchema.safeParse(data)
      if (!parsedResult.success) {
        errors++
        continue
      }
      const validated = parsedResult.data

      const { data: existing } = await supabase
        .from('categories')
        .select('id')
        .eq('slug', validated.slug)
        .limit(1)
        .maybeSingle()

      // V2.1 FIX: Removed 'icon' property from payload
      const categoryPayload = {
        name: validated.name,
        slug: validated.slug,
        description: validated.description ?? null,
        image: validated.image_url ?? null,
        parent_id: validated.parent_id ?? null,
        is_active: validated.is_active !== 'false',
        sort_order: validated.sort_order
          ? parseInt(validated.sort_order, 10) || 0
          : 0,
      }

      if (existing) {
        const { error } = await supabase
          .from('categories')
          .update(categoryPayload)
          .eq('id', existing.id)
        if (error) errors++
        else updated++
      } else {
        const { error } = await supabase
          .from('categories')
          .insert(categoryPayload)
        if (error) errors++
        else created++
      }
    }
    return { created, updated, errors }
  } catch {
    return { created: 0, updated: 0, errors: 0 }
  }
}

export async function syncCategoriesToSheet(
  sheetsClient: sheets_v4.Sheets,
  spreadsheetId: string,
  supabase: SupabaseClient<Database>
): Promise<{ rows: number; errors: number }> {
  // V2.1 FIX: Removed 'icon' from select
  const { data: categories, error } = await supabase
    .from('categories')
    .select('name, slug, description, image, parent_id, is_active, sort_order')
    .order('sort_order')

  if (error || !categories) return { rows: 0, errors: 1 }

  // V2.1 FIX: Updated header list to reflect the removal of 'Icon'
  const categoriesHeaders = [
    'Name',
    'Slug',
    'Description',
    'Image URL',
    'Parent ID',
    'Is Active',
    'Sort Order',
  ]
  const rows: string[][] = [
    categoriesHeaders,
    ...categories.map(c => [
      c.name,
      c.slug,
      c.description ?? '',
      c.image ?? '',
      c.parent_id ?? '',
      String(c.is_active),
      String(c.sort_order),
    ]),
  ]

  try {
    await sheetsClient.spreadsheets.values.update({
      spreadsheetId,
      range: SHEETS_TAB.categories,
      valueInputOption: 'RAW',
      requestBody: { values: rows },
    })
    return { rows: categories.length, errors: 0 }
  } catch {
    return { rows: 0, errors: 1 }
  }
}
