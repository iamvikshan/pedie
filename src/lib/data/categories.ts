import { createClient } from "@lib/supabase/server"
import { z } from "zod"
import { publicCategoriesRowSchema } from "@app-types/supazod"
import type { PublicCategoriesRow } from "@app-types/supazod"

export type CategoryTreeNode = {
  id: string
  parent_id: string | null
  name: string
  slug: string
  image: string | null
  sort_order: number | null
  children: CategoryTreeNode[]
}

export const categoryTreeNodeSchema: z.ZodType<CategoryTreeNode> = z.lazy(() =>
  z.object({
    id: z.string(),
    parent_id: z.string().nullable(),
    name: z.string(),
    slug: z.string(),
    image: z.string().nullable(),
    sort_order: z.number().nullable(),
    children: z.array(categoryTreeNodeSchema),
  }),
)

export async function getCategoryTree(
  parentId?: string,
): Promise<CategoryTreeNode[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc(
    "get_category_tree",
    parentId !== undefined ? { p_parent_id: parentId } : {},
  )

  if (error) {
    console.error("Error in getCategoryTree:", error)
    return []
  }

  try {
    return z.array(categoryTreeNodeSchema).parse(data ?? [])
  } catch (err) {
    console.error("Parse error in getCategoryTree:", err)
    return []
  }
}

export async function getStorefrontCategories(): Promise<
  PublicCategoriesRow[]
> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("is_active", true)
    .order("name")

  if (error) {
    console.error("Error in getStorefrontCategories:", error)
    return []
  }

  try {
    return z.array(publicCategoriesRowSchema).parse(data)
  } catch (err) {
    console.error("Parse error in getStorefrontCategories:", err)
    return []
  }
}

export async function getCategoryBySlug(
  slug: string,
): Promise<PublicCategoriesRow | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle()

  if (error || !data) {
    if (error) console.error("Error in getCategoryBySlug:", error)
    return null
  }

  try {
    return publicCategoriesRowSchema.parse(data)
  } catch (err) {
    console.error("Parse error in getCategoryBySlug:", err)
    return null
  }
}

export async function getCategoryBreadcrumb(
  slug: string,
): Promise<{ name: string; slug: string }[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("categories")
    .select("name, slug, parent_id")
    .eq("slug", slug)
    .maybeSingle()

  if (error || !data) return []

  const trail = [{ name: data.name, slug: data.slug }]
  let currentParentId = data.parent_id

  while (currentParentId) {
    const { data: parent, error: pError } = await supabase
      .from("categories")
      .select("name, slug, parent_id")
      .eq("id", currentParentId)
      .maybeSingle()

    if (pError || !parent) break
    trail.unshift({ name: parent.name, slug: parent.slug })
    currentParentId = parent.parent_id
  }

  return trail
}
