import { logAdminEvent } from "@app-types/banned/audit"
import {
  categoryCreateSchema,
  createCategory,
  getAdminCategories,
} from "@data/admin"
import { requireAdmin } from "@lib/auth/adminGuard"
import { slugify } from "@lib/slug"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard

    const categories = await getAdminCategories()
    return NextResponse.json(categories)
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    )
  }
}

export async function POST(request: Request) {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard
    const user = guard

    const body = (await request.json()) as Record<string, unknown>

    const name = body.name as string | undefined

    if (!name) {
      return NextResponse.json({ error: "name is required" }, { status: 400 })
    }

    // Normalize caller-supplied slug or auto-generate from name
    const slug = slugify((body.slug as string | undefined) ?? name)

    if (!slug) {
      return NextResponse.json(
        { error: "Could not generate a valid slug from the provided name" },
        { status: 400 },
      )
    }

    const allowed = {
      name: body.name,
      slug,
      image: body.image,
      parent_id: body.parent_id,
      sort_order: body.sort_order,
    }

    const parsed = categoryCreateSchema.safeParse(allowed)
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid category data" },
        { status: 400 },
      )
    }

    const category = await createCategory(parsed.data)
    logAdminEvent(user.id, "create", "category", category.id as string)
    return NextResponse.json(category, { status: 201 })
  } catch (error) {
    console.error("Failed to create category:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    )
  }
}
