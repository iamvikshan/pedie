import { createClient } from "@lib/supabase/server"
import { z } from "zod"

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
