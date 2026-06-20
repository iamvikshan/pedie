"use client"
import { Button } from "@components/ui/button"

export function NewsletterExportButton() {
  async function handleExport() {
    try {
      const res = await fetch("/api/admin/newsletter?export=csv")
      if (!res.ok) throw new Error("Export failed")
      const csv = await res.text()
      const blob = new Blob([csv], { type: "text/csv" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = "newsletter-subscribers.csv"
      a.click()
      setTimeout(() => {
        URL.revokeObjectURL(url)
      }, 100)
    } catch (error) {
      console.error("Export failed:", error)
      alert("Failed to export subscribers")
    }
  }

  return (
    <Button
      type='button'
      onClick={() => {
        void handleExport()
      }}
      variant='premium'
      size='sm'
    >
      Export CSV
    </Button>
  )
}
