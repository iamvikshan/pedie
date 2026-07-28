import { describe, expect, test, mock, beforeEach } from "bun:test"
import React from "react"
import { mockNextImage, render, screen, fireEvent, waitFor } from "@tests/utils"
import { PaymentRecovery } from "./payment-recovery"

// The M-Pesa retry button renders the Lipa na M-Pesa mark (next/image).
mockNextImage()

// Mock config
void mock.module("@/config", () => ({
  MPESA_ENABLED: true,
  PAYPAL_ENABLED: true,
}))

// Mock cancelOrder action
const mockCancelOrder = mock((orderId: string) => {
  if (orderId === "error-order") {
    return Promise.resolve({ success: false, error: "Failed to cancel order" })
  }
  return Promise.resolve({ success: true })
})

void mock.module("@lib/actions/orders", () => ({
  cancelOrder: mockCancelOrder,
}))

const mockRefresh = mock(() => {
  return
})
const mockPush = mock((_path: string) => {
  return
})

void mock.module("next/navigation", () => ({
  useRouter: () => ({
    refresh: mockRefresh,
    push: mockPush,
  }),
}))

describe("PaymentRecovery Component", () => {
  const dummyOrder = {
    id: "test-order-id",
    order_number: "ORD-9999",
    total_amount: 15000,
    deposit_amount: 5000,
    payment_method: "mpesa",
    contact_phone: "0712345678",
  }

  const renderPaymentRecovery = (order: typeof dummyOrder) => {
    return render(
      <PaymentRecovery
        orderId={order.id}
        orderNumber={order.order_number}
        totalAmount={order.total_amount}
        amountDueNow={order.deposit_amount}
        paymentMethod={order.payment_method}
        contactPhone={order.contact_phone}
      />,
    )
  }

  beforeEach(() => {
    mockCancelOrder.mockClear()
    mockRefresh.mockClear()
    mockPush.mockClear()
  })

  test("renders the layout with pending warning and correct totals", () => {
    renderPaymentRecovery(dummyOrder)

    expect(screen.getByText("Incomplete Payment Detected")).toBeInTheDocument()
    expect(screen.getByText("ORD-9999")).toBeInTheDocument()
    expect(screen.getByText("M-Pesa")).toBeInTheDocument()
    // Currencies are formatted using KES locale
    expect(screen.getByText(/KES\s*5,000/i)).toBeInTheDocument()
    expect(screen.getByText(/KES\s*15,000/i)).toBeInTheDocument()

    // Control buttons should be visible
    expect(
      screen.getByRole("button", { name: /retry payment/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /cancel order/i }),
    ).toBeInTheDocument()
  })

  test("clicking cancel calls the cancelOrder action and triggers refresh", async () => {
    renderPaymentRecovery(dummyOrder)

    const cancelBtn = screen.getByRole("button", { name: /cancel order/i })
    fireEvent.click(cancelBtn)

    await waitFor(() => {
      expect(mockCancelOrder).toHaveBeenCalledWith("test-order-id")
      expect(mockRefresh).toHaveBeenCalled()
    })
  })

  test("renders custom error message if cancelOrder action fails", async () => {
    const errorOrder = { ...dummyOrder, id: "error-order" }
    renderPaymentRecovery(errorOrder)

    const cancelBtn = screen.getByRole("button", { name: /cancel order/i })
    fireEvent.click(cancelBtn)

    await waitFor(() => {
      expect(screen.getByText("Failed to cancel order")).toBeInTheDocument()
    })
  })

  test("clicking retry payment opens the nested payment form", () => {
    renderPaymentRecovery(dummyOrder)

    const retryBtn = screen.getByRole("button", { name: /retry payment/i })
    fireEvent.click(retryBtn)

    // Should show "Complete Payment via M-Pesa" and phone input field
    expect(screen.getByText("Complete Payment via M-Pesa")).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/\+254 7XX/i)).toBeInTheDocument()
  })

  test("displays disabled provider message when retry is attempted on disabled gateway", () => {
    const disabledOrder = {
      ...dummyOrder,
      payment_method: "unknown_provider",
    }
    renderPaymentRecovery(disabledOrder)

    const retryBtn = screen.getByRole("button", { name: /retry payment/i })
    fireEvent.click(retryBtn)

    expect(
      screen.getByText(/payment method is currently unavailable/i),
    ).toBeInTheDocument()
  })
})
