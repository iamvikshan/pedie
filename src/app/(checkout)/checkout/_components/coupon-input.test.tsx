import { describe, expect, test, mock, beforeEach } from "bun:test"
import React from "react"
import { render, screen, fireEvent, waitFor } from "@tests/utils"
import { CouponInput } from "./coupon-input"

const mockApplyCoupon = mock((orderId: string, code: string | null) => {
  if (code === "INVALID") {
    return Promise.resolve({ success: false, error: "Coupon is invalid" })
  }
  return Promise.resolve({ success: true })
})

void mock.module("next/navigation", () => ({
  useRouter: () => ({ refresh: mock(() => {}) }),
}))

void mock.module("@lib/api/orders", () => ({
  applyCoupon: mockApplyCoupon,
}))

describe("CouponInput Component", () => {
  beforeEach(() => {
    mockApplyCoupon.mockClear()
  })

  test("renders text field and submit button when no coupon is active", () => {
    render(<CouponInput orderId='test-order-uuid' activeCoupon={null} />)
    expect(screen.getByPlaceholderText(/promo code/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /apply/i })).toBeInTheDocument()
  })

  test("renders active coupon with remove action", () => {
    render(<CouponInput orderId='test-order-uuid' activeCoupon='CHRISTMAS50' />)
    expect(screen.queryByPlaceholderText(/promo code/i)).not.toBeInTheDocument()
    expect(screen.getByText("CHRISTMAS50")).toBeInTheDocument()
  })

  test("submitting code calls applyCoupon Server Action", async () => {
    render(<CouponInput orderId='test-order-uuid' activeCoupon={null} />)
    const input = screen.getByPlaceholderText(/promo code/i)
    const button = screen.getByRole("button", { name: /apply/i })

    fireEvent.change(input, { target: { value: "CHRISTMAS50" } })
    fireEvent.click(button)

    await waitFor(() => {
      expect(mockApplyCoupon).toHaveBeenCalledWith(
        "test-order-uuid",
        "CHRISTMAS50",
      )
    })
  })

  test("displays error message on database RPC exception", async () => {
    render(<CouponInput orderId='test-order-uuid' activeCoupon={null} />)
    const input = screen.getByPlaceholderText(/promo code/i)
    const button = screen.getByRole("button", { name: /apply/i })

    fireEvent.change(input, { target: { value: "INVALID" } })
    fireEvent.click(button)

    await waitFor(() => {
      expect(screen.getByText("Coupon is invalid")).toBeInTheDocument()
    })
  })
})
