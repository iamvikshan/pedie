import { beforeEach, describe, expect, mock, test, beforeAll } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"

// ── Mocks ──────────────────────────────────────────────────────────────────

const mockRedirect = mock(() => {
  throw new Error("NEXT_REDIRECT")
})

beforeAll(async () => {
  await mock.module("next/navigation", () => ({
    redirect: mockRedirect,
    useRouter: mock(() => ({})),
    usePathname: mock(() => "/admin"),
    useSearchParams: mock(() => new URLSearchParams()),
    useServerInsertedHTML: mock(() => null),
  }))
})

beforeAll(async () => {
  await mock.module("next/link", () => ({
    default: mock(({ children, href, ...props }: Record<string, unknown>) => {
      return React.createElement(
        "a",
        { href: href as string, ...props },
        children as React.ReactNode,
      )
    }),
  }))
})

const mockRequireAuth = mock(() => Promise.resolve({ id: "user-1" }))
const mockGetProfile = mock(() =>
  Promise.resolve({ id: "user-1", full_name: "Admin" }),
)

beforeAll(async () => {
  await mock.module("@lib/auth", () => ({
    requireAuth: mockRequireAuth,
    getUser: mock(() => Promise.resolve(null)),
    getProfile: mockGetProfile,
    isAdmin: mock(() => Promise.resolve(false)),
  }))
})

const mockIsUserAdmin = mock(() => Promise.resolve(true))
const mockGetUserRole = mock(() => Promise.resolve("admin"))

beforeAll(async () => {
  await mock.module("@lib/auth/admin", () => ({
    isUserAdmin: mockIsUserAdmin,
    getUserRole: mockGetUserRole,
  }))
})

// Mock the sidebar as a simple component
beforeAll(async () => {
  await mock.module("@/app/(admin)/admin/_components/sidebar", () => ({
    AdminSidebar: mock(() =>
      React.createElement("nav", { "data-testid": "admin-sidebar" }, "Sidebar"),
    ),
  }))
})

const AdminLayout = (await import("@/app/(admin)/admin/layout")).default

// ── Tests ──────────────────────────────────────────────────────────────────

describe("Admin Layout", () => {
  beforeEach(() => {
    mockRedirect.mockReset()
    mockRedirect.mockImplementation(() => {
      throw new Error("NEXT_REDIRECT")
    })
    mockRequireAuth.mockReset()
    mockRequireAuth.mockResolvedValue({ id: "user-1" })
    mockGetProfile.mockReset()
    mockGetProfile.mockResolvedValue({ id: "user-1", full_name: "Admin" })
    mockIsUserAdmin.mockReset()
    mockIsUserAdmin.mockResolvedValue(true)
    mockGetUserRole.mockReset()
    mockGetUserRole.mockResolvedValue("admin")
  })

  test("renders layout for admin user", async () => {
    mockIsUserAdmin.mockResolvedValue(true)

    const element = await AdminLayout({
      children: React.createElement("div", null, "Admin Content"),
    })
    const html = renderToString(element)

    expect(html).toContain("Admin Content")
    expect(html).toContain("Sidebar")
  })

  test("redirects non-admin user to /", () => {
    mockIsUserAdmin.mockResolvedValue(false)
    mockGetUserRole.mockResolvedValue("user")

    expect(
      AdminLayout({
        children: React.createElement("div", null, "Content"),
      }),
    ).rejects.toThrow("NEXT_REDIRECT")

    expect(mockRedirect).toHaveBeenCalledWith("/")
  })

  test("redirects unauthenticated user", () => {
    mockRequireAuth.mockImplementation(() => {
      throw new Error("NEXT_REDIRECT")
    })

    expect(
      AdminLayout({
        children: React.createElement("div", null, "Content"),
      }),
    ).rejects.toThrow("NEXT_REDIRECT")
  })
})
