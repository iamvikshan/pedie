import { describe, expect, test, mock, beforeEach, spyOn } from "bun:test"
import React, { useEffect } from "react"
import { mockNextImage, render, screen, fireEvent, waitFor } from "@tests/utils"
import { PaymentRecovery } from "./payment-recovery"
import {
  handleMpesaPollResult,
  type MpesaCheckoutPhase,
  type MpesaPaymentProps,
} from "./mpesa-payment"
import type { PaypalCheckoutPhase, PaypalPaymentProps } from "./paypal-payment"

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

void mock.module("@lib/api/orders", () => ({
  cancelOrder: mockCancelOrder,
  submitOrder: () => Promise.resolve({ success: true }),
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

  const renderPaymentRecovery = (
    order: typeof dummyOrder,
    MpesaComponent?: React.ComponentType<MpesaPaymentProps>,
    PaypalComponent?: React.ComponentType<PaypalPaymentProps>,
  ) => {
    return render(
      <PaymentRecovery
        orderId={order.id}
        orderNumber={order.order_number}
        totalAmount={order.total_amount}
        amountDueNow={order.deposit_amount}
        paymentMethod={order.payment_method}
        contactPhone={order.contact_phone}
        {...(MpesaComponent ? { MpesaComponent } : {})}
        {...(PaypalComponent ? { PaypalComponent } : {})}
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

  test("allows switching to another enabled payment method inside recovery", () => {
    const disabledOrder = {
      ...dummyOrder,
      payment_method: "unknown_provider",
    }
    renderPaymentRecovery(disabledOrder)

    fireEvent.click(screen.getByRole("button", { name: /retry payment/i }))
    expect(
      screen.getByText(/payment method is currently unavailable/i),
    ).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole("button", { name: /pay with m-pesa instead/i }),
    )
    expect(screen.getByText("Complete Payment via M-Pesa")).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/\+254 7XX/i)).toBeInTheDocument()
  })

  test("replaces retry and cancel controls with terminal alert when onTerminal fires", async () => {
    function TerminalStub({ onTerminal }: MpesaPaymentProps) {
      useEffect(() => {
        onTerminal?.("This order is no longer payable.")
      }, [onTerminal])
      return null
    }

    renderPaymentRecovery(dummyOrder, TerminalStub)
    fireEvent.click(screen.getByRole("button", { name: /retry payment/i }))

    await waitFor(() => {
      const alert = screen.getByRole("alert")
      expect(alert).toHaveTextContent("This order is no longer payable.")
    })
    expect(
      screen.queryByRole("button", { name: /retry payment/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: /cancel order/i }),
    ).not.toBeInTheDocument()
  })

  test("disables switching to PayPal while M-Pesa is sending or polling and re-enables on failure", async () => {
    let setPhase: ((phase: MpesaCheckoutPhase) => void) | undefined
    function BusyStub({ onStatusChange }: MpesaPaymentProps) {
      const [phase, updatePhase] = React.useState<MpesaCheckoutPhase>("sending")
      setPhase = updatePhase
      useEffect(() => {
        onStatusChange?.(phase)
      }, [phase, onStatusChange])
      return null
    }

    renderPaymentRecovery(dummyOrder, BusyStub)
    fireEvent.click(screen.getByRole("button", { name: /retry payment/i }))

    const switchBtn = screen.getByRole("button", {
      name: /pay with paypal instead/i,
    })
    const backBtn = screen.getByRole("button", { name: /^back$/i })
    await waitFor(() => {
      expect(switchBtn).toBeDisabled()
      expect(backBtn).toBeDisabled()
    })

    setPhase?.("polling")
    await waitFor(() => {
      expect(switchBtn).toBeDisabled()
      expect(backBtn).toBeDisabled()
    })

    setPhase?.("failed")
    await waitFor(() => {
      expect(switchBtn).not.toBeDisabled()
      expect(backBtn).not.toBeDisabled()
    })
  })

  test("restores the PayPal button and recovery controls after a cached page show", async () => {
    const fetch = spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({
        approval_url: "#paypal",
        paypal_order_id: "test-paypal-order",
      }),
    )
    try {
      renderPaymentRecovery({ ...dummyOrder, payment_method: "paypal" })
      fireEvent.click(screen.getByRole("button", { name: /retry payment/i }))
      const pay = screen.getByRole("button", { name: /^pay with paypal$/i })
      const back = screen.getByRole("button", { name: /^back$/i })
      const switchMethod = screen.getByRole("button", {
        name: /pay with m-pesa instead/i,
      })

      fireEvent.click(pay)
      await screen.findByText("Opening PayPal…")
      expect(back).toBeDisabled()
      expect(switchMethod).toBeDisabled()

      fireEvent(
        window,
        Object.assign(new Event("pageshow"), { persisted: false }),
      )
      expect(pay).toHaveTextContent("Opening PayPal…")
      expect(back).toBeDisabled()

      fireEvent(
        window,
        Object.assign(new Event("pageshow"), { persisted: true }),
      )
      expect(pay).toBeEnabled()
      expect(pay).not.toHaveTextContent("Opening PayPal…")
      expect(back).toBeEnabled()
      expect(switchMethod).toBeEnabled()
    } finally {
      fetch.mockRestore()
    }
  })

  test("disables Back and switching to M-Pesa while PayPal is creating or redirecting and re-enables on failure", async () => {
    let setPhase: ((phase: PaypalCheckoutPhase) => void) | undefined
    function PaypalBusyStub({ onStatusChange }: PaypalPaymentProps) {
      const [phase, updatePhase] =
        React.useState<PaypalCheckoutPhase>("creating")
      setPhase = updatePhase
      useEffect(() => {
        onStatusChange?.(phase)
      }, [phase, onStatusChange])
      return null
    }

    renderPaymentRecovery(
      { ...dummyOrder, payment_method: "paypal" },
      undefined,
      PaypalBusyStub,
    )
    fireEvent.click(screen.getByRole("button", { name: /retry payment/i }))

    const switchBtn = screen.getByRole("button", {
      name: /pay with m-pesa instead/i,
    })
    const backBtn = screen.getByRole("button", { name: /^back$/i })
    await waitFor(() => {
      expect(switchBtn).toBeDisabled()
      expect(backBtn).toBeDisabled()
    })

    setPhase?.("redirecting")
    await waitFor(() => {
      expect(switchBtn).toBeDisabled()
      expect(backBtn).toBeDisabled()
    })

    setPhase?.("failed")
    await waitFor(() => {
      expect(switchBtn).not.toBeDisabled()
      expect(backBtn).not.toBeDisabled()
    })
  })

  test("locks Back and PayPal switch while pendingMpesaExpiresAt is active, unlocks on expiry, and does not re-lock on PayPal switch", async () => {
    let setPhase: ((phase: MpesaCheckoutPhase) => void) | undefined
    function ResumableStub({
      initialCheckoutRequestId,
      onStatusChange,
    }: MpesaPaymentProps) {
      const [phase, updatePhase] = React.useState<MpesaCheckoutPhase>(
        initialCheckoutRequestId ? "polling" : "idle",
      )
      setPhase = updatePhase
      useEffect(() => {
        onStatusChange?.(phase)
      }, [phase, onStatusChange])
      return (
        <span data-testid='resume-id'>
          {initialCheckoutRequestId ?? "none"}
        </span>
      )
    }

    render(
      <PaymentRecovery
        orderId={dummyOrder.id}
        orderNumber={dummyOrder.order_number}
        totalAmount={dummyOrder.total_amount}
        amountDueNow={dummyOrder.deposit_amount}
        paymentMethod='mpesa'
        contactPhone={dummyOrder.contact_phone}
        pendingMpesaExpiresAt={Date.now() + 5000}
        pendingMpesaGatewayTxId='ws_CO_RELOAD_1'
        MpesaComponent={ResumableStub}
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: /retry payment/i }))
    expect(screen.getByTestId("resume-id")).toHaveTextContent("ws_CO_RELOAD_1")
    const switchBtn = screen.getByRole("button", {
      name: /pay with paypal instead/i,
    })
    const backBtn = screen.getByRole("button", { name: /^back$/i })
    expect(switchBtn).toBeDisabled()
    expect(backBtn).toBeDisabled()

    setPhase?.("failed")
    await waitFor(() => {
      expect(switchBtn).not.toBeDisabled()
      expect(backBtn).not.toBeDisabled()
    })

    // Switching to PayPal resets mpesaStatus to idle, which must NOT restore the lock
    fireEvent.click(switchBtn)
    expect(screen.getByRole("button", { name: /^back$/i })).not.toBeDisabled()
    expect(
      screen.getByRole("button", { name: /pay with m-pesa instead/i }),
    ).not.toBeDisabled()
  })

  test("unlocks reload controls automatically once pendingMpesaExpiresAt elapses", async () => {
    render(
      <PaymentRecovery
        orderId={dummyOrder.id}
        orderNumber={dummyOrder.order_number}
        totalAmount={dummyOrder.total_amount}
        amountDueNow={dummyOrder.deposit_amount}
        paymentMethod='mpesa'
        contactPhone={dummyOrder.contact_phone}
        pendingMpesaExpiresAt={Date.now() + 250}
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: /retry payment/i }))
    expect(
      screen.getByRole("button", { name: /pay with paypal instead/i }),
    ).toBeDisabled()

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /pay with paypal instead/i }),
      ).not.toBeDisabled()
      expect(screen.getByRole("button", { name: /^back$/i })).not.toBeDisabled()
    })
  })

  test("clears latchedGatewayTxId when failMpesaPolling triggers onError and unmounts MpesaPayment before status effect fires", async () => {
    const seenIds: Array<string | null | undefined> = []
    function FailOnMountStub({
      initialCheckoutRequestId,
      onSuccess,
      onError,
      onTerminal,
    }: MpesaPaymentProps) {
      seenIds.push(initialCheckoutRequestId)
      const pollRef = React.useRef<ReturnType<typeof setInterval> | null>(null)
      useEffect(() => {
        if (!initialCheckoutRequestId) return
        handleMpesaPollResult(
          {
            ResultCode: "1032",
            ResultDesc: "Request cancelled by user",
            MpesaReceiptNumber: null,
            order_status: "payment_due",
          },
          initialCheckoutRequestId,
          pollRef,
          {
            setStatus: () => undefined,
            setMessage: () => undefined,
            onSuccess,
            onError,
            onTerminal,
          },
        )
      }, [initialCheckoutRequestId, onSuccess, onError, onTerminal])
      return (
        <span data-testid='latched-id'>
          {initialCheckoutRequestId ?? "none"}
        </span>
      )
    }

    render(
      <PaymentRecovery
        orderId={dummyOrder.id}
        orderNumber={dummyOrder.order_number}
        totalAmount={dummyOrder.total_amount}
        amountDueNow={dummyOrder.deposit_amount}
        paymentMethod='mpesa'
        contactPhone={dummyOrder.contact_phone}
        pendingMpesaExpiresAt={Date.now() + 60_000}
        pendingMpesaGatewayTxId='ws_CO_FAIL_1'
        MpesaComponent={FailOnMountStub}
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: /retry payment/i }))

    await waitFor(() => {
      expect(screen.getByText("Request cancelled by user")).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole("button", { name: /retry payment/i }))
    expect(screen.getByTestId("latched-id")).toHaveTextContent("none")
    expect(seenIds).toEqual(["ws_CO_FAIL_1", null])
    expect(
      screen.getByRole("button", { name: /pay with paypal instead/i }),
    ).not.toBeDisabled()
    expect(screen.getByRole("button", { name: /^back$/i })).not.toBeDisabled()
  })

  test("clears latchedGatewayTxId when pendingMpesaExpiresAt elapses while retry view is closed", async () => {
    function CaptureIdStub({ initialCheckoutRequestId }: MpesaPaymentProps) {
      return (
        <span data-testid='expired-id'>
          {initialCheckoutRequestId ?? "none"}
        </span>
      )
    }

    render(
      <PaymentRecovery
        orderId={dummyOrder.id}
        orderNumber={dummyOrder.order_number}
        totalAmount={dummyOrder.total_amount}
        amountDueNow={dummyOrder.deposit_amount}
        paymentMethod='mpesa'
        contactPhone={dummyOrder.contact_phone}
        pendingMpesaExpiresAt={Date.now() + 40}
        pendingMpesaGatewayTxId='ws_CO_EXPIRED_1'
        MpesaComponent={CaptureIdStub}
      />,
    )

    await new Promise(resolve => setTimeout(resolve, 80))

    fireEvent.click(screen.getByRole("button", { name: /retry payment/i }))
    expect(screen.getByTestId("expired-id")).toHaveTextContent("none")
  })

  test("Brk6j: switching orderId resets state and ignores stale in-flight cancelOrder resolution", async () => {
    let resolveFirstCancel!: (
      value: { success: true } | { success: false; error: string },
    ) => void
    mockCancelOrder.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveFirstCancel = resolve
        }),
    )

    const { rerender } = render(
      <PaymentRecovery
        orderId='ord-first'
        orderNumber='PED-1'
        totalAmount={5000}
        amountDueNow={5000}
        paymentMethod='mpesa'
        contactPhone='254712345678'
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: /cancel order/i }))

    rerender(
      <PaymentRecovery
        orderId='ord-second'
        orderNumber='PED-2'
        totalAmount={3000}
        amountDueNow={3000}
        paymentMethod='paypal'
        contactPhone='254712345678'
      />,
    )

    resolveFirstCancel({ success: false, error: "Stale order error" })
    await new Promise(resolve => setTimeout(resolve, 20))

    expect(screen.queryByText("Stale order error")).not.toBeInTheDocument()
    expect(screen.getByText("PED-2")).toBeInTheDocument()
    expect(screen.getByText("PayPal")).toBeInTheDocument()
  })

  test("Brk6j: updates latchedGatewayTxId on same order when active, but never restarts expired polling", () => {
    function TxStub({ initialCheckoutRequestId }: MpesaPaymentProps) {
      return (
        <span data-testid='tx-id'>{initialCheckoutRequestId ?? "none"}</span>
      )
    }

    const activeExpiry = Date.now() + 60_000
    const { rerender } = render(
      <PaymentRecovery
        orderId='ord-same'
        orderNumber='PED-SAME'
        totalAmount={5000}
        amountDueNow={5000}
        paymentMethod='mpesa'
        contactPhone='254712345678'
        pendingMpesaExpiresAt={activeExpiry}
        pendingMpesaGatewayTxId={null}
        MpesaComponent={TxStub}
      />,
    )

    rerender(
      <PaymentRecovery
        orderId='ord-same'
        orderNumber='PED-SAME'
        totalAmount={5000}
        amountDueNow={5000}
        paymentMethod='mpesa'
        contactPhone='254712345678'
        pendingMpesaExpiresAt={activeExpiry}
        pendingMpesaGatewayTxId='ws_CO_UPDATED'
        MpesaComponent={TxStub}
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: /retry payment/i }))
    expect(screen.getByTestId("tx-id")).toHaveTextContent("ws_CO_UPDATED")

    rerender(
      <PaymentRecovery
        orderId='ord-same'
        orderNumber='PED-SAME'
        totalAmount={5000}
        amountDueNow={5000}
        paymentMethod='mpesa'
        contactPhone='254712345678'
        pendingMpesaExpiresAt={Date.now() - 10_000}
        pendingMpesaGatewayTxId='ws_CO_EXPIRED'
        MpesaComponent={TxStub}
      />,
    )
    expect(screen.getByTestId("tx-id")).not.toHaveTextContent("ws_CO_EXPIRED")
  })

  test("CuDuq: keeps controls locked until refresh settles and syncs selectedMethod when refreshed paymentMethod changes", async () => {
    function RefundRequiredStub({
      onAttemptRefundRequired,
    }: MpesaPaymentProps) {
      return (
        <button
          type='button'
          onClick={() => {
            void onAttemptRefundRequired?.()
          }}
        >
          Trigger Refund Refresh
        </button>
      )
    }

    const { rerender } = render(
      <PaymentRecovery
        orderId='ord-cross-tab'
        orderNumber='PED-CROSS'
        totalAmount={5000}
        amountDueNow={5000}
        paymentMethod='mpesa'
        contactPhone='254712345678'
        MpesaComponent={RefundRequiredStub}
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: /retry payment/i }))
    fireEvent.click(
      screen.getByRole("button", { name: /trigger refund refresh/i }),
    )

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /^back$/i })).toBeDisabled()
      expect(
        screen.getByRole("button", { name: /pay with paypal instead/i }),
      ).toBeDisabled()
    })

    rerender(
      <PaymentRecovery
        orderId='ord-cross-tab'
        orderNumber='PED-CROSS'
        totalAmount={5000}
        amountDueNow={5000}
        paymentMethod='paypal'
        contactPhone='254712345678'
        MpesaComponent={RefundRequiredStub}
      />,
    )

    await waitFor(() => {
      expect(
        screen.getByText("Complete Payment via PayPal"),
      ).toBeInTheDocument()
      expect(screen.getByRole("button", { name: /^back$/i })).toBeEnabled()
    })
  })

  test("CuDvh: pendingMpesaReconciliationLocked keeps controls locked without pendingMpesaExpiresAt", () => {
    render(
      <PaymentRecovery
        orderId='ord-rec-lock'
        orderNumber='PED-REC'
        totalAmount={5000}
        amountDueNow={5000}
        paymentMethod='mpesa'
        contactPhone='254712345678'
        pendingMpesaExpiresAt={null}
        pendingMpesaGatewayTxId='ws_CO_LOCKED'
        pendingMpesaReconciliationLocked={true}
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: /retry payment/i }))
    expect(screen.getByRole("button", { name: /^back$/i })).toBeDisabled()
    expect(
      screen.getByRole("button", { name: /pay with paypal instead/i }),
    ).toBeDisabled()
  })
})
