import { describe, expect, mock, test, beforeAll } from "bun:test"
import { getCategoryTree } from "./categories"

let rpcHandler: (fn: string, args: unknown) => unknown = () =>
  Promise.resolve({ data: [], error: null })

beforeAll(async () => {
  await mock.module("@lib/supabase/server", () => ({
    createClient: mock(() =>
      Promise.resolve({
        rpc: mock((fn: string, args: unknown) => rpcHandler(fn, args)),
      }),
    ),
  }))
})

describe("Categories Data Functions", () => {
  describe("getCategoryTree", () => {
    test("calls get_category_tree rpc", async () => {
      let calledArgs: { fn: string; args: Record<string, unknown> } | null =
        null
      rpcHandler = (fn, args) => {
        calledArgs = { fn, args: args as Record<string, unknown> }
        return Promise.resolve({ data: [], error: null })
      }

      const tree = await getCategoryTree()
      const args = calledArgs as {
        fn: string
        args: Record<string, unknown>
      } | null
      expect(args?.fn).toBe("get_category_tree")
      expect(args?.args).toEqual({})
      expect(tree).toEqual([])
    })

    test("passes parentId to rpc", async () => {
      let calledArgs: { fn: string; args: Record<string, unknown> } | null =
        null
      rpcHandler = (fn, args) => {
        calledArgs = { fn, args: args as Record<string, unknown> }
        return Promise.resolve({ data: [], error: null })
      }

      await getCategoryTree("parent-123")
      const args = calledArgs as {
        fn: string
        args: Record<string, unknown>
      } | null
      expect(args?.args["p_parent_id"]).toBe("parent-123")
    })
  })
})
