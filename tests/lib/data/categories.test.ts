/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, mock, test, beforeAll } from "bun:test"
import {
  getCategories,
  getCategoryBySlug,
} from "../../../src/lib/data/categories"

// Mock the server client
const createMockQueryBuilder = (data: any, error: any = null) => {
  const builder: any = {
    select: () => builder,
    eq: () => builder,
    neq: () => builder,
    in: () => builder,
    not: () => builder,
    order: () => builder,
    limit: () => builder,
    single: () =>
      Promise.resolve({ data: Array.isArray(data) ? data[0] : data, error }),
    maybeSingle: () =>
      Promise.resolve({ data: Array.isArray(data) ? data[0] : data, error }),
    then: (resolveFn: any) => Promise.resolve({ data, error }).then(resolveFn),
  }
  return builder
}

beforeAll(async () => {
  await mock.module("@lib/supabase/server", () => ({
    createClient: mock(() =>
      Promise.resolve({
        from: mock(table => {
          if (table === "categories") {
            return createMockQueryBuilder([
              { id: "1", name: "Phones", slug: "phones" },
            ])
          }
          return createMockQueryBuilder([])
        }),
      }),
    ),
  }))
})

describe("Categories Data Functions", () => {
  test("getCategories returns an array of categories", async () => {
    const categories = await getCategories()
    expect(Array.isArray(categories)).toBe(true)
    expect(categories.length).toBe(1)
    expect(categories[0]?.name).toBe("Phones")
  })

  test("getCategoryBySlug returns a category", async () => {
    const category = await getCategoryBySlug("phones")
    expect(category).not.toBeNull()
    expect(category?.name).toBe("Phones")
  })
})
