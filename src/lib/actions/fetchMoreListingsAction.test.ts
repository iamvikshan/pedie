import { describe, expect, mock, test, beforeAll } from "bun:test"
import { CATALOG_PAGE_SIZE } from "@lib/format/filters"

const getFilteredListings = mock(
  (
    categorySlug?: string | null,
    filters?: Record<string, unknown>,
    sort?: string,
    pagination?: { page: number; perPage: number },
  ) => {
    return Promise.resolve({
      data: [],
      total: 0,
      page: pagination?.page ?? 2,
      perPage: pagination?.perPage ?? CATALOG_PAGE_SIZE,
      totalPages: 0,
    })
  },
)

beforeAll(async () => {
  await mock.module("@data/listings", () => ({
    getFilteredListings,
  }))
})

import { fetchMoreListingsAction } from "@lib/actions/listings"

describe("fetchMoreListingsAction", () => {
  test("reuses the shared catalog page size", async () => {
    await fetchMoreListingsAction("smartphones", {}, "newest", 2)

    expect(getFilteredListings.mock.calls).toHaveLength(1)
    expect(getFilteredListings.mock.calls[0]).toEqual([
      "smartphones",
      {},
      "newest",
      { page: 2, perPage: CATALOG_PAGE_SIZE },
    ])
  })
})
