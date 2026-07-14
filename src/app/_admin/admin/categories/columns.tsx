"use client"

import type { Category } from "@app-types/banned/inventory"
import type { ColumnDef } from "@tanstack/react-table"
import { useRouter } from "next/navigation"

import { createSelectColumn } from "@/app/_admin/admin/_components/table-utils"
import { Button } from "@components/ui/button"

const CategoryActionsCell = ({ category }: { category: Category }) => {
  const router = useRouter()
  return (
    <div className='flex gap-2'>
      <Button
        href={`/admin/categories/${category.id}`}
        variant='ghost'
        className='text-sm text-primary hover:underline'
      >
        Edit
      </Button>
      <Button
        type='button'
        variant='ghost'
        className='text-sm text-error hover:underline'
        onClick={() => {
          void (async () => {
            if (confirm("Delete this category?")) {
              try {
                const response = await fetch(
                  `/api/admin/categories/${category.id}`,
                  {
                    method: "DELETE",
                  },
                )
                if (response.ok) {
                  router.refresh()
                } else {
                  alert("Failed to delete category")
                }
              } catch (error) {
                console.error("Delete category failed:", error)
                alert("Network error deleting category")
              }
            }
          })()
        }}
      >
        Delete
      </Button>
    </div>
  )
}

export const categoryColumns: ColumnDef<Category>[] = [
  createSelectColumn<Category>(),
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => (
      <span className='font-medium'>{row.getValue("name")}</span>
    ),
  },
  {
    accessorKey: "slug",
    header: "Slug",
    cell: ({ row }) => (
      <span className='font-mono text-xs text-ink-muted'>
        {row.getValue("slug")}
      </span>
    ),
  },
  {
    accessorKey: "sort_order",
    header: "Sort Order",
    cell: ({ row }) => row.getValue("sort_order") ?? "—",
  },
  {
    id: "actions",
    header: "",
    cell: ({ row }) => <CategoryActionsCell category={row.original} />,
    enableSorting: false,
  },
]
