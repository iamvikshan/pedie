"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { requireAdminAction } from "@/lib/auth/adminActionGuard"

// ----------------------------------------------------------------------------
// STATE MUTATION ACTIONS
// ----------------------------------------------------------------------------

export async function approveDraftAction(id: string) {
  await requireAdminAction()
  const supabase = await createClient()

  const { error } = await supabase
    .from("offers")
    .update({ status: "active" })
    .eq("id", id)

  if (error) {
    console.error("Approve Error:", error)
    throw new Error("Failed to approve draft offer.")
  }

  revalidatePath("/admin/listings")
  return { success: true }
}

export async function deleteListingAction(id: string) {
  await requireAdminAction()
  const supabase = await createClient()

  const { error } = await supabase.from("offers").delete().eq("id", id)

  if (error) {
    console.error("Delete Error:", error)
    throw new Error("Failed to delete offer.")
  }

  revalidatePath("/admin/listings")
  return { success: true }
}
