"use client"

import { createSelectColumn } from "@/app/_admin/admin/_components/table-utils"
import { useToastStore } from "@/store/toastStore"
import type { AdminReviewRow } from "@app-types/banned/crm"
import { Button } from "@components/ui/button"
import { formatUserName } from "@lib/utils/user"
import type { ColumnDef } from "@tanstack/react-table"
import { useRouter } from "next/navigation"

function renderStars(rating: number): string {
  const clamped = Math.max(0, Math.min(5, Math.round(rating)))
  return "★".repeat(clamped) + "☆".repeat(5 - clamped)
}

const ReviewActionsCell = ({ review }: { review: AdminReviewRow }) => {
  const router = useRouter()
  const addToast = useToastStore(s => s.addToast)

  const handleDelete = async () => {
    if (!confirm("Delete this review?")) return
    try {
      const res = await fetch(`/api/admin/reviews?id=${review.id}`, {
        method: "DELETE",
      })
      if (res.ok) {
        addToast({
          title: "Success",
          description: "Review deleted successfully.",
          type: "success",
        })
        router.refresh()
      } else {
        const data = await res.json().catch(() => ({}))
        addToast({
          title: "Error",
          description: data.error ?? "Failed to delete review.",
          type: "error",
        })
      }
    } catch (err) {
      addToast({
        title: "Error",
        description:
          err instanceof Error ? err.message : "Network error deleting review.",
        type: "error",
      })
    }
  }

  return (
    <Button
      type='button'
      variant='ghost'
      className='text-sm text-error hover:underline'
      onClick={() => {
        void handleDelete()
      }}
    >
      Delete
    </Button>
  )
}

export const reviewColumns: ColumnDef<AdminReviewRow>[] = [
  createSelectColumn<AdminReviewRow>(),
  {
    id: "product",
    header: "Product",
    cell: ({ row }) => {
      const product = row.original.product
      return product
        ? `${product.brand?.name ?? ""} ${product.name}`.trim() || "—"
        : "—"
    },
  },
  {
    id: "user",
    header: "User",
    cell: ({ row }) => {
      const profile = row.original.profile
      if (!profile) return "—"
      return formatUserName(profile.first_name, profile.last_name, "—")
    },
  },
  {
    accessorKey: "rating",
    header: "Rating",
    cell: ({ row }) => (
      <span className='font-mono text-warning'>
        {renderStars(row.getValue("rating"))}
      </span>
    ),
  },
  {
    accessorKey: "title",
    header: "Title",
    cell: ({ row }) => row.getValue("title") ?? "—",
  },
  {
    accessorKey: "body",
    header: "Comment",
    cell: ({ row }) => (
      <p className='max-w-md truncate text-xs text-ink-muted'>
        {row.getValue("body") || "—"}
      </p>
    ),
  },
  {
    accessorKey: "created_at",
    header: "Created",
    cell: ({ row }) => {
      const date = row.original.created_at
      return date && typeof date !== "object"
        ? new Date(date).toLocaleDateString("en-KE", {
            timeZone: "Africa/Nairobi",
          })
        : "—"
    },
  },
  {
    id: "actions",
    header: "",
    cell: ({ row }) => <ReviewActionsCell review={row.original} />,
    enableSorting: false,
  },
]
