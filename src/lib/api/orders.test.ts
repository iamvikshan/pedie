import { describe, expect, test } from "bun:test"
import {
  addOrderItem,
  applyCoupon,
  cancelOrder,
  claimGuestOrders,
  removeOrderItem,
  resendPaymentReceipt,
  submitOrder,
  updateDraftContact,
  updateDraftShipping,
} from "./orders"

describe("orders API client", () => {
  test("exports all order client operations", () => {
    expect(typeof addOrderItem).toBe("function")
    expect(typeof removeOrderItem).toBe("function")
    expect(typeof updateDraftContact).toBe("function")
    expect(typeof updateDraftShipping).toBe("function")
    expect(typeof applyCoupon).toBe("function")
    expect(typeof submitOrder).toBe("function")
    expect(typeof cancelOrder).toBe("function")
    expect(typeof claimGuestOrders).toBe("function")
    expect(typeof resendPaymentReceipt).toBe("function")
  })
})
