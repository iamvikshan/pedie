import { describe, expect, mock, test, beforeAll } from "bun:test"

function chainable(resolveValue: { data: unknown; error: unknown }) {
  const chain: Record<string, unknown> = {
    select: mock(() => chain),
    eq: mock(() => chain),
    order: mock(() => chain),
    range: mock(() => chain),
    then: (resolve: (val: unknown) => void) => {
      resolve(resolveValue)
    },
  }
  return chain
}

let fromHandler: (table: string) => unknown

beforeAll(async () => {
  await mock.module("@lib/supabase/server", () => ({
    createClient: mock(() =>
      Promise.resolve({
        from: mock((table: string) => fromHandler(table)),
      }),
    ),
  }))
})

import { getReviewsByProductGroup } from "./reviews"

describe("Reviews Data Functions", () => {
  describe("getReviewsByProductGroup", () => {
    test("selects from reviews with approved status", async () => {
      let calledTable = ""
      fromHandler = table => {
        calledTable = table
        return chainable({ data: [], error: null })
      }

      const res = await getReviewsByProductGroup("pg-123")
      expect(calledTable).toBe("reviews")
      expect(res).toEqual({ data: [], total: 0 })
    })

    test("returns empty array on error", async () => {
      fromHandler = () => chainable({ data: null, error: { message: "err" } })

      const res = await getReviewsByProductGroup("pg-123")
      expect(res).toEqual({ data: [], total: 0 })
    })
  })
})
