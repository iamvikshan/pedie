import { describe, expect, mock, test, beforeAll } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"

// ── Mocks ──────────────────────────────────────────────────────────────────

beforeAll(async () => {
  await mock.module("@data/admin", () => ({
    getNewsletterSubscribers: mock(() =>
      Promise.resolve({
        data: [
          {
            id: "sub-1",
            email: "alice@example.com",
            created_at: "2025-06-01T10:00:00Z",
          },
          {
            id: "sub-2",
            email: "bob@example.com",
            created_at: "2025-06-02T10:00:00Z",
          },
        ],
        total: 2,
        page: 1,
        totalPages: 1,
      }),
    ),
    exportNewsletterCSV: mock(() =>
      Promise.resolve(
        "email,created_at\nalice@example.com,2025-06-01T10:00:00Z",
      ),
    ),
  }))
})

beforeAll(async () => {
  await mock.module("next/link", () => ({
    default: mock(({ children, href, ...props }: Record<string, unknown>) =>
      React.createElement(
        "a",
        { href: href as string, ...props },
        children as React.ReactNode,
      ),
    ),
  }))
})

beforeAll(async () => {
  await mock.module("next/navigation", () => ({
    useRouter: () => ({ push: mock(), refresh: mock() }),
    useSearchParams: () => new URLSearchParams(),
  }))
})

// Import AFTER mocking
const { newsletterColumns } =
  await import("../../../src/app/(admin)/admin/newsletter/columns")
const { NewsletterExportButton } =
  await import("@components/admin/newsletter-export-button")

// ── Tests ──────────────────────────────────────────────────────────────────

describe("Admin Newsletter", () => {
  describe("Newsletter Columns", () => {
    test("defines expected columns", () => {
      const columnIds = newsletterColumns.map(col => {
        const c = col as { accessorKey?: string; id?: string }
        return c.accessorKey ?? c.id
      })
      expect(columnIds).toContain("email")
      expect(columnIds).toContain("created_at")
    })

    test("has correct number of columns", () => {
      expect(newsletterColumns.length).toBe(3)
    })
  })

  describe("NewsletterExportButton", () => {
    test("renders export CSV button", () => {
      const html = renderToString(React.createElement(NewsletterExportButton))

      expect(html).toContain("Export CSV")
      expect(html).toContain("button")
    })
  })
})
