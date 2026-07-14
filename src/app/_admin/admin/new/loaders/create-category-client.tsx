"use client"

import { CategoryForm } from "@/app/_admin/admin/_components/category-form"
import { useToastStore } from "@/store/toastStore"
import type { Category } from "@app-types/banned/inventory"
import type { CategoryDataForm } from "@app-types/ui/components"
import { useRouter } from "next/navigation"

type CreateCategoryClientProps = {
  categories: Category[]
}

export function CreateCategoryClient({
  categories,
}: CreateCategoryClientProps) {
  const router = useRouter()
  const addToast = useToastStore(s => s.addToast)

  const handleFormSubmit = async (formData: CategoryDataForm) => {
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    })

    if (!res.ok) {
      let message = "Failed to create category"
      try {
        const err = (await res.json()) as { error?: string }
        message = err.error ?? message
      } catch {}
      throw new Error(message)
    }

    addToast({
      title: "Category Created",
      description: "The category was successfully created.",
      type: "success",
    })

    router.push("/admin/categories")
    router.refresh()
  }

  return (
    <CategoryForm
      mode='create'
      categories={categories}
      onSubmit={handleFormSubmit}
    />
  )
}
