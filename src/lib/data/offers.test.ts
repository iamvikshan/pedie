import { describe, expect, mock, test, beforeAll } from "bun:test"

function chainable(resolveValue: { data: unknown; error: unknown }) {
  const chain: Record<string, unknown> = {
    select: mock(() => chain),
    eq: mock(() => chain),
    or: mock(() => chain),
    limit: mock(() => chain),
    single: mock(() => Promise.resolve(resolveValue)),
    then: (resolve: (val: unknown) => void) => {
      resolve(resolveValue)
    },
  }
  return chain
}

let fromHandler: (table: string) => unknown
let rpcHandler: (fn: string, args: unknown) => unknown = () =>
  Promise.resolve({ data: [], error: null })

beforeAll(async () => {
  await mock.module("@lib/supabase/server", () => ({
    createClient: mock(() =>
      Promise.resolve({
        from: mock((table: string) => fromHandler(table)),
        rpc: mock((fn: string, args: unknown) => rpcHandler(fn, args)),
      }),
    ),
  }))
})

import { getFilteredOffers, getOfferBySku, getOfferById } from "./offers"

describe("Offers Data Functions", () => {
  describe("getFilteredOffers", () => {
    test("calls get_filtered_offers rpc and parses output", async () => {
      let calledArgs: { fn: string; args: Record<string, unknown> } | null =
        null
      rpcHandler = (fn, args) => {
        calledArgs = { fn, args: args as Record<string, unknown> }
        return Promise.resolve({ data: [], error: null })
      }
      const res = await getFilteredOffers({
        p_category_slug: "phones",
        p_limit: 10,
        p_offset: 0,
        p_sort: "price-asc",
      })
      const args = calledArgs as {
        fn: string
        args: Record<string, unknown>
      } | null
      expect(args?.fn).toBe("get_filtered_offers")
      expect(args?.args["p_category_slug"]).toBe("phones")
      expect(res).toEqual([])
    })

    test("handles rpc error gracefully", async () => {
      rpcHandler = () =>
        Promise.resolve({ data: null, error: { message: "error" } })
      const res = await getFilteredOffers({})
      expect(res).toEqual([])
    })
  })

  describe("getOfferBySku", () => {
    test("selects from vw_storefront_pdp", async () => {
      let calledTable = ""
      fromHandler = table => {
        calledTable = table
        return chainable({ data: null, error: null })
      }
      const res = await getOfferBySku("SKU-123")
      expect(calledTable).toBe("vw_storefront_pdp")
      expect(res).toBeNull()
    })
  })

  describe("getOfferById", () => {
    test("selects from vw_storefront_pdp", async () => {
      let calledTable = ""
      fromHandler = table => {
        calledTable = table
        return chainable({ data: null, error: null })
      }
      const res = await getOfferById("offer-123")
      expect(calledTable).toBe("vw_storefront_pdp")
      expect(res).toBeNull()
    })
  })
})
