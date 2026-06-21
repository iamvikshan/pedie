import { describe, expect, mock, test, beforeEach, beforeAll } from "bun:test"

beforeAll(async () => {
  await mock.module("@lib/security/rateLimit", () => ({
    createRateLimiter: () => ({
      limit: () =>
        Promise.resolve({ success: true, limit: 10, remaining: 9, reset: 0 }),
    }),
  }))
})

beforeAll(async () => {
  await mock.module("@lib/auth", () => ({
    getUser: mock(() => ({ id: "admin-1", email: "a@b.com" })),
    isAdmin: mock(() => true),
  }))
})

beforeAll(async () => {
  await mock.module("@lib/auth/admin", () => ({
    isUserAdmin: mock(() => true),
    getUserRole: mock(() => Promise.resolve("admin")),
  }))
})

beforeAll(async () => {
  await mock.module("@lib/data/audit", () => ({
    logAdminEvent: mock(),
  }))
})

const mockCreateProduct = mock()
const { productCreateSchema, listingCreateSchema } = await import("@data/admin")

beforeAll(async () => {
  await mock.module("@data/admin", () => ({
    productCreateSchema,
    listingCreateSchema,
    createProduct: mockCreateProduct,
    getAdminProducts: mock(() => ({
      data: [],
      total: 0,
      page: 1,
      totalPages: 0,
    })),
  }))
})

/* eslint-disable @typescript-eslint/no-explicit-any */
const mockFrom = mock((_table: string): any => ({
  select: () => ({
    eq: () => ({ single: () => ({ data: { name: "Apple" }, error: null }) }),
  }),
}))

beforeAll(async () => {
  await mock.module("@lib/supabase/admin", () => ({
    createAdminClient: () => ({ from: mockFrom }),
  }))
})

beforeAll(async () => {
  await mock.module("@lib/slug", () => ({
    productSlug: (b: string, n: string) =>
      `${b}-${n}`
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-+|-+$/g, "")
        .trim(),
    slugify: (s: string) =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-+|-+$/g, "")
        .trim(),
  }))
})

const { POST: productsPost } = await import("@/app/api/admin/products/route")

function jsonReq(url: string, body: Record<string, unknown>): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

describe("Admin Validation", () => {
  beforeEach(() => {
    mockCreateProduct.mockReset()
  })

  test("rejects missing required fields", async () => {
    const res = await productsPost(
      jsonReq("http://localhost/api/admin/products", { name: "Phone" }),
    )
    expect(res.status).toBe(400)
  })

  test("rejects non-numeric price in listing schema", async () => {
    const { listingCreateSchema } = await import("@data/admin")
    const result = listingCreateSchema.safeParse({
      product_id: "p-1",
      price_kes: "not-a-number",
      condition: "new",
    })
    expect(result.success).toBe(false)
  })

  test("accepts valid product data", async () => {
    mockCreateProduct.mockResolvedValueOnce({ id: "prod-1", name: "iPhone 15" })

    const res = await productsPost(
      jsonReq("http://localhost/api/admin/products", {
        brand_id: "brand-1",
        name: "iPhone 15",
        description: "Great phone",
      }),
    )
    expect(res.status).toBe(201)
  })
})
