import { beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"
import { act, renderHook, waitFor } from "@tests/utils"

const addOrderItem = mock((_offerId: string) =>
  Promise.resolve({ success: true as const }),
)
const removeOrderItem = mock((_orderItemId: string) =>
  Promise.resolve({ success: true as const }),
)

beforeAll(async () => {
  await mock.module("@lib/actions/orders", () => ({
    addOrderItem,
    removeOrderItem,
  }))
})

const { useBagToggle } = await import("./useBagToggle")
const { useBagContentsStore } = await import("@/store/bagContentsStore")
const { useToastStore } = await import("@/store/toastStore")

beforeEach(() => {
  addOrderItem.mockClear()
  removeOrderItem.mockClear()
  addOrderItem.mockImplementation(() => Promise.resolve({ success: true }))
  removeOrderItem.mockImplementation(() => Promise.resolve({ success: true }))
  useBagContentsStore.getState().setContents({})
  useToastStore.setState({ toasts: [] })
})

describe("useBagToggle", () => {
  /**
   * The whole reason this is a hook and not two copies of the same code. An
   * offer is added by its OWN id, but removed by the shopper's LINE for it —
   * two different identifiers for one bit of state, and swapping them is the
   * bug this pins down.
   */
  test("adds by offer id and removes by order item id", async () => {
    const { result, rerender } = renderHook(() =>
      useBagToggle("ofr_1", "iPhone 15 Pro"),
    )

    expect(result.current.inBag).toBe(false)
    act(() => {
      result.current.toggle()
    })
    await waitFor(() => {
      expect(addOrderItem).toHaveBeenCalledWith("ofr_1")
    })

    // The server action's revalidation is what refreshes the map in production;
    // here the store is set directly to stand in for it.
    act(() => {
      useBagContentsStore.getState().setContents({ ofr_1: "oi_42" })
    })
    rerender()

    expect(result.current.inBag).toBe(true)
    expect(result.current.orderItemId).toBe("oi_42")

    act(() => {
      result.current.toggle()
    })
    await waitFor(() => {
      expect(removeOrderItem).toHaveBeenCalledWith("oi_42")
    })
    expect(addOrderItem).toHaveBeenCalledTimes(1)
  })

  /**
   * Membership is read from the store and never mirrored, so a hook for an
   * offer nobody has bagged reports absence even when the bag holds others.
   */
  test("reads membership from the bag rather than keeping its own", () => {
    useBagContentsStore.getState().setContents({ ofr_other: "oi_9" })
    const { result } = renderHook(() => useBagToggle("ofr_1", "iPhone"))
    expect(result.current.inBag).toBe(false)
    expect(result.current.orderItemId).toBeUndefined()
  })

  test("confirms in the direction it acted", async () => {
    const { result } = renderHook(() => useBagToggle("ofr_1", "iPhone 15 Pro"))

    act(() => {
      result.current.toggle()
    })

    await waitFor(() => {
      expect(useToastStore.getState().toasts[0]?.title).toBe("Added to bag")
    })
    expect(useToastStore.getState().toasts[0]?.type).toBe("success")
  })

  /**
   * A failed add must SAY so. Silently swallowing it would leave the card drawn
   * as though the unit were held, which is the one thing a bag may never lie
   * about.
   */
  test("surfaces the server's reason when the add is refused", async () => {
    addOrderItem.mockImplementation(() =>
      Promise.resolve({ success: false, error: "Out of stock" } as never),
    )
    const { result } = renderHook(() => useBagToggle("ofr_1", "iPhone 15 Pro"))

    act(() => {
      result.current.toggle()
    })

    await waitFor(() => {
      expect(useToastStore.getState().toasts[0]?.type).toBe("error")
    })
    expect(useToastStore.getState().toasts[0]?.description).toBe("Out of stock")
  })

  test("names the failure after the direction that failed", async () => {
    useBagContentsStore.getState().setContents({ ofr_1: "oi_42" })
    removeOrderItem.mockImplementation(() =>
      Promise.resolve({
        success: false,
        error: "Bag already checked out",
      } as never),
    )
    const { result } = renderHook(() => useBagToggle("ofr_1", "iPhone 15 Pro"))

    act(() => {
      result.current.toggle()
    })

    await waitFor(() => {
      expect(useToastStore.getState().toasts[0]?.title).toBe("Couldn't remove")
    })
  })
})
