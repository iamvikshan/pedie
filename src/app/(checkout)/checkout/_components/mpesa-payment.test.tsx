import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  mock,
  spyOn,
  test,
} from "bun:test"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"

import { mockNextImage } from "@tests/utils"

mockNextImage()

const submitOrder = mock(() =>
  Promise.resolve({ success: true as const, orderId: "order-1" }),
)
const onError = mock()

beforeAll(async () => {
  await mock.module("@lib/api/orders", () => ({ submitOrder }))
  await mock.module("@lib/payments/mpesa", () => ({
    formatPhoneForDaraja: mock((phone: string) => phone),
  }))
})

beforeEach(() => {
  submitOrder.mockClear()
  onError.mockClear()
  spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({ error: "Order not found" }, { status: 404 }),
  )
})

describe("MpesaPayment", () => {
  test("renders the route error before parsing the success schema", async () => {
    const { MpesaPayment } = await import("./mpesa-payment")
    render(
      <MpesaPayment
        amount={2500}
        order_id='11111111-1111-4111-8111-111111111111'
        phone='254712345678'
        onSuccess={mock()}
        onError={onError}
      />,
    )

    fireEvent.click(
      screen.getByRole("button", { name: /pay kes 2,500 with m-pesa/i }),
    )

    await waitFor(() => {
      expect(screen.getByText("Order not found")).toBeInTheDocument()
    })
    expect(onError).toHaveBeenCalledWith("Order not found")
    expect(document.body.textContent).not.toContain("CheckoutRequestID")
  })

  test("routes paid_refund_required away from confirmation even when Daraja ResultCode is 0", async () => {
    const { handleMpesaPollResult } = await import("./mpesa-payment")
    const setStatus = mock()
    const setMessage = mock()
    const onSuccess = mock()
    const onTerminal = mock()
    const pollRef = { current: null }

    handleMpesaPollResult(
      {
        ResultCode: "0",
        ResultDesc: "The service request is processed successfully.",
        MpesaReceiptNumber: null,
        order_status: "paid_refund_required",
      },
      "ws_CO_LATE",
      pollRef,
      { setStatus, setMessage, onSuccess, onError, onTerminal },
    )

    expect(onSuccess).not.toHaveBeenCalled()
    expect(setStatus).toHaveBeenCalledWith("terminal")
    expect(onError).not.toHaveBeenCalled()
    expect(onTerminal).toHaveBeenCalledWith(
      "Your payment was received but the order can no longer be completed. Our team will review it for a refund.",
    )
  })

  test("routes refunded orders away from confirmation even when Daraja ResultCode is 0", async () => {
    const { handleMpesaPollResult } = await import("./mpesa-payment")
    const setStatus = mock()
    const setMessage = mock()
    const onSuccess = mock()
    const onTerminal = mock()
    const pollRef = { current: null }

    handleMpesaPollResult(
      {
        ResultCode: "0",
        ResultDesc: "The service request is processed successfully.",
        MpesaReceiptNumber: null,
        order_status: "refunded",
      },
      "ws_CO_REFUNDED",
      pollRef,
      { setStatus, setMessage, onSuccess, onError, onTerminal },
    )

    expect(onSuccess).not.toHaveBeenCalled()
    expect(setStatus).toHaveBeenCalledWith("terminal")
    expect(onError).not.toHaveBeenCalled()
    expect(onTerminal).toHaveBeenCalledWith("This order is no longer payable.")
  })

  test("treats settlement_status=settled with null receipt as success instead of failing", async () => {
    const { handleMpesaPollResult } = await import("./mpesa-payment")
    const setStatus = mock()
    const setMessage = mock()
    const onSuccess = mock()
    const onTerminal = mock()
    const pollRef = { current: null }

    handleMpesaPollResult(
      {
        ResultCode: "0",
        ResultDesc: "The service request is processed successfully.",
        MpesaReceiptNumber: null,
        order_status: "processing",
        settlement_status: "settled",
      },
      "ws_CO_NO_RCPT",
      pollRef,
      { setStatus, setMessage, onSuccess, onError, onTerminal },
    )

    expect(onTerminal).not.toHaveBeenCalled()
    expect(setStatus).toHaveBeenCalledWith("success")
    expect(onSuccess).toHaveBeenCalledWith("ws_CO_NO_RCPT")
  })

  test("routes settlement_status=refund_required away from confirmation even on payment_due with ResultCode 0", async () => {
    const { handleMpesaPollResult } = await import("./mpesa-payment")
    const setStatus = mock()
    const setMessage = mock()
    const onSuccess = mock()
    const onTerminal = mock()
    const pollRef = { current: null }

    handleMpesaPollResult(
      {
        ResultCode: "0",
        ResultDesc: "The service request is processed successfully.",
        MpesaReceiptNumber: null,
        order_status: "payment_due",
        settlement_status: "refund_required",
      },
      "ws_CO_SUP_REFUND",
      pollRef,
      { setStatus, setMessage, onSuccess, onError, onTerminal },
    )

    expect(onSuccess).not.toHaveBeenCalled()
    expect(setStatus).toHaveBeenCalledWith("terminal")
    expect(onTerminal).toHaveBeenCalledWith(
      "Your payment was received but the order can no longer be completed. Our team will review it for a refund.",
    )
  })

  test("emits idle, sending, and polling via onStatusChange during real STK push", async () => {
    const { MpesaPayment } = await import("./mpesa-payment")
    const onStatusChange = mock()
    spyOn(globalThis, "fetch").mockResolvedValueOnce(
      Response.json({ CheckoutRequestID: "ws_CO_STATUS_1" }, { status: 200 }),
    )

    const { unmount } = render(
      <MpesaPayment
        amount={2500}
        order_id='11111111-1111-4111-8111-111111111111'
        phone='254712345678'
        onSuccess={mock()}
        onError={onError}
        onStatusChange={onStatusChange}
      />,
    )

    await waitFor(() => {
      expect(onStatusChange).toHaveBeenCalledWith("idle")
    })

    fireEvent.click(
      screen.getByRole("button", { name: /pay kes 2,500 with m-pesa/i }),
    )

    await waitFor(() => {
      expect(onStatusChange).toHaveBeenCalledWith("sending")
      expect(onStatusChange).toHaveBeenCalledWith("polling")
    })
    unmount()
  })

  test("emits failed via onStatusChange when STK push fails", async () => {
    const { MpesaPayment } = await import("./mpesa-payment")
    const onStatusChange = mock()

    const { unmount } = render(
      <MpesaPayment
        amount={2500}
        order_id='11111111-1111-4111-8111-111111111111'
        phone='254712345678'
        onSuccess={mock()}
        onError={onError}
        onStatusChange={onStatusChange}
      />,
    )

    fireEvent.click(
      screen.getByRole("button", { name: /pay kes 2,500 with m-pesa/i }),
    )

    await waitFor(() => {
      expect(onStatusChange).toHaveBeenCalledWith("sending")
      expect(onStatusChange).toHaveBeenCalledWith("failed")
    })
    unmount()
  })

  test("resumes polling on mount when initialCheckoutRequestId is provided", async () => {
    const { MpesaPayment } = await import("./mpesa-payment")
    const onStatusChange = mock()
    const onSuccess = mock()
    let scheduledPoll: (() => void) | undefined
    const origSetInterval = globalThis.setInterval
    const intervalSpy = spyOn(globalThis, "setInterval").mockImplementation(((
      fn: () => void,
      ms?: number,
    ) => {
      if (ms === 5000) {
        scheduledPoll = fn
        return origSetInterval(() => undefined, 60_000)
      }
      return origSetInterval(fn, ms)
    }) as typeof setInterval)
    const fetchSpy = spyOn(globalThis, "fetch")
    fetchSpy.mockClear()
    fetchSpy.mockResolvedValueOnce(
      Response.json(
        {
          ResultCode: "0",
          MpesaReceiptNumber: "RCPT_RESUME_1",
          order_status: "processing",
          settlement_status: "settled",
        },
        { status: 200 },
      ),
    )

    try {
      const { unmount } = render(
        <MpesaPayment
          amount={2500}
          order_id='11111111-1111-4111-8111-111111111111'
          phone='254712345678'
          initialCheckoutRequestId='ws_CO_RESUME_1'
          onSuccess={onSuccess}
          onError={onError}
          onStatusChange={onStatusChange}
        />,
      )

      await waitFor(() => {
        expect(onStatusChange).toHaveBeenCalledWith("polling")
        expect(scheduledPoll).toBeDefined()
      })

      scheduledPoll?.()

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalled()
        expect(onSuccess).toHaveBeenCalledWith("RCPT_RESUME_1")
      })
      const firstArg = fetchSpy.mock.calls[0]?.[0]
      const firstUrl =
        typeof firstArg === "string"
          ? firstArg
          : firstArg instanceof URL
            ? firstArg.href
            : (firstArg?.url ?? "")
      expect(firstUrl).toContain("ws_CO_RESUME_1")
      unmount()
    } finally {
      intervalSpy.mockRestore()
    }
  })

  test("Brk7k: keeps polling when ResultCode is 0 but settlement_status is not settled", async () => {
    const { handleMpesaPollResult } = await import("./mpesa-payment")
    const setStatus = mock()
    const setMessage = mock()
    const onSuccess = mock()
    const onTerminal = mock()
    const timer = setInterval(() => undefined, 60_000)
    const pollRef = { current: timer }

    try {
      handleMpesaPollResult(
        {
          ResultCode: "0",
          ResultDesc: "The service request is processed successfully.",
          MpesaReceiptNumber: null,
          order_status: "payment_due",
          settlement_status: "pending",
        },
        "ws_CO_UNSETTLED",
        pollRef,
        { setStatus, setMessage, onSuccess, onError, onTerminal },
      )

      expect(onSuccess).not.toHaveBeenCalled()
      expect(onTerminal).not.toHaveBeenCalled()
      expect(setStatus).not.toHaveBeenCalledWith("success")
      expect(pollRef.current).not.toBeNull()
      expect(setMessage).toHaveBeenCalledWith(
        "Payment received, finalizing your order...",
      )
    } finally {
      clearInterval(timer)
    }
  })

  test("CuDuq: attempt-level refund_required stops polling A and refreshes server state without terminal lock", async () => {
    const { handleMpesaPollResult } = await import("./mpesa-payment")
    const setStatus = mock()
    const setMessage = mock()
    const onSuccess = mock()
    const onTerminal = mock()
    const onAttemptRefundRequired = mock(() => Promise.resolve(true))
    const pollRef = { current: setInterval(() => undefined, 60_000) }

    handleMpesaPollResult(
      {
        ResultCode: "0",
        ResultDesc: "The service request is processed successfully.",
        MpesaReceiptNumber: null,
        order_status: "payment_due",
        settlement_status: "refund_required",
      },
      "ws_CO_ATTEMPT_A",
      pollRef,
      {
        setStatus,
        setMessage,
        onSuccess,
        onError,
        onTerminal,
        onAttemptRefundRequired,
      },
    )

    expect(pollRef.current).toBeNull()
    expect(onAttemptRefundRequired).toHaveBeenCalledTimes(1)
    expect(onSuccess).not.toHaveBeenCalled()
    expect(onTerminal).not.toHaveBeenCalled()
    expect(setStatus).toHaveBeenCalledWith("polling")
    expect(setStatus).not.toHaveBeenCalledWith("failed")
  })

  test("CuDvh: PAYMENT_RECONCILIATION_REQUIRED with checkoutRequestId transitions to polling instead of allowing another push", async () => {
    const { MpesaPayment } = await import("./mpesa-payment")
    const onStatusChange = mock()
    spyOn(globalThis, "fetch").mockResolvedValueOnce(
      Response.json(
        {
          error: "Persistence failed",
          code: "PAYMENT_RECONCILIATION_REQUIRED",
          attemptId: "44444444-4444-4444-8444-444444444444",
          checkoutRequestId: "ws_CO_REC_UI",
        },
        { status: 500 },
      ),
    )

    const { unmount } = render(
      <MpesaPayment
        amount={2500}
        order_id='11111111-1111-4111-8111-111111111111'
        phone='254712345678'
        onSuccess={mock()}
        onError={onError}
        onStatusChange={onStatusChange}
      />,
    )

    fireEvent.click(
      screen.getByRole("button", { name: /pay kes 2,500 with m-pesa/i }),
    )

    await waitFor(() => {
      expect(onStatusChange).toHaveBeenCalledWith("polling")
    })
    expect(onError).not.toHaveBeenCalled()
    unmount()
  })

  test("C8kcD & CuDvh: PAYMENT_RECONCILIATION_REQUIRED polling timeout locks into terminal state instead of enabling Retry", async () => {
    const { MpesaPayment } = await import("./mpesa-payment")
    const onStatusChange = mock()
    const onTerminal = mock()
    let scheduledPoll: (() => void) | undefined
    const origSetInterval = globalThis.setInterval
    const intervalSpy = spyOn(globalThis, "setInterval").mockImplementation(((
      fn: () => void,
      ms?: number,
    ) => {
      if (ms === 5000) {
        scheduledPoll = fn
        return setTimeout(() => undefined, 0)
      }
      return origSetInterval(fn, ms)
    }) as typeof setInterval)

    spyOn(globalThis, "fetch").mockResolvedValueOnce(
      Response.json(
        {
          error: "Persistence failed",
          code: "PAYMENT_RECONCILIATION_REQUIRED",
          attemptId: "44444444-4444-4444-8444-444444444444",
          checkoutRequestId: "ws_CO_REC_TIMEOUT",
        },
        { status: 500 },
      ),
    )

    try {
      const { unmount } = render(
        <MpesaPayment
          amount={2500}
          order_id='11111111-1111-4111-8111-111111111111'
          phone='254712345678'
          onSuccess={mock()}
          onError={onError}
          onTerminal={onTerminal}
          onStatusChange={onStatusChange}
        />,
      )

      fireEvent.click(
        screen.getByRole("button", { name: /pay kes 2,500 with m-pesa/i }),
      )

      await waitFor(() => {
        expect(onStatusChange).toHaveBeenCalledWith("polling")
        expect(scheduledPoll).toBeDefined()
      })

      for (let i = 0; i < 13; i++) {
        scheduledPoll?.()
      }

      await waitFor(() => {
        expect(onStatusChange).toHaveBeenCalledWith("terminal")
      })
      expect(onTerminal).toHaveBeenCalledTimes(1)
      expect(onError).not.toHaveBeenCalled()
      expect(
        screen.queryByRole("button", { name: /retry payment/i }),
      ).not.toBeInTheDocument()
      expect(
        screen.getByRole("button", { name: /payment closed/i }),
      ).toBeDisabled()
      unmount()
    } finally {
      intervalSpy.mockRestore()
    }
  })

  test("Brk7k: pending -> refund_required without refresh callback locks terminal, and pending -> failed stops polling", async () => {
    const { handleMpesaPollResult } = await import("./mpesa-payment")
    const setStatus = mock()
    const setMessage = mock()
    const onSuccess = mock()
    const onTerminal = mock()
    const pollRef = { current: setInterval(() => undefined, 60_000) }

    handleMpesaPollResult(
      {
        ResultCode: "0",
        ResultDesc: "ok",
        MpesaReceiptNumber: null,
        order_status: "payment_due",
        settlement_status: "pending",
      },
      "ws_CO_PENDING_TO_REFUND",
      pollRef,
      { setStatus, setMessage, onSuccess, onError, onTerminal },
    )
    expect(pollRef.current).not.toBeNull()
    expect(onSuccess).not.toHaveBeenCalled()

    handleMpesaPollResult(
      {
        ResultCode: "0",
        ResultDesc: "ok",
        MpesaReceiptNumber: null,
        order_status: "payment_due",
        settlement_status: "refund_required",
      },
      "ws_CO_PENDING_TO_REFUND",
      pollRef,
      { setStatus, setMessage, onSuccess, onError, onTerminal },
    )
    expect(pollRef.current).toBeNull()
    expect(setStatus).toHaveBeenCalledWith("terminal")
    expect(onSuccess).not.toHaveBeenCalled()
    expect(onTerminal).toHaveBeenCalledTimes(1)

    const setStatus2 = mock()
    const onTerminal2 = mock()
    const pollRef2 = { current: setInterval(() => undefined, 60_000) }
    handleMpesaPollResult(
      {
        ResultCode: "0",
        ResultDesc: "ok",
        MpesaReceiptNumber: null,
        order_status: "payment_due",
        settlement_status: "pending",
      },
      "ws_CO_PENDING_TO_FAILED",
      pollRef2,
      {
        setStatus: setStatus2,
        setMessage: mock(),
        onSuccess,
        onError,
        onTerminal: onTerminal2,
      },
    )
    expect(pollRef2.current).not.toBeNull()

    handleMpesaPollResult(
      {
        ResultCode: "0",
        ResultDesc: "ok",
        MpesaReceiptNumber: null,
        order_status: "payment_due",
        settlement_status: "failed",
      },
      "ws_CO_PENDING_TO_FAILED",
      pollRef2,
      {
        setStatus: setStatus2,
        setMessage: mock(),
        onSuccess,
        onError,
        onTerminal: onTerminal2,
      },
    )
    expect(pollRef2.current).toBeNull()
    expect(setStatus2).toHaveBeenCalledWith("terminal")
    expect(onSuccess).not.toHaveBeenCalled()
    expect(onTerminal2).toHaveBeenCalledWith("This order is no longer payable.")
  })

  test("Brk7k: normal polling timeout keeps retry disabled in terminal state", async () => {
    const { MpesaPayment } = await import("./mpesa-payment")
    const onStatusChange = mock()
    const onTerminal = mock()
    let scheduledPoll: (() => void) | undefined
    const origSetInterval = globalThis.setInterval
    const intervalSpy = spyOn(globalThis, "setInterval").mockImplementation(((
      fn: () => void,
      ms?: number,
    ) => {
      if (ms === 5000) {
        scheduledPoll = fn
        return setTimeout(() => undefined, 0)
      }
      return origSetInterval(fn, ms)
    }) as typeof setInterval)

    spyOn(globalThis, "fetch").mockResolvedValueOnce(
      Response.json(
        { CheckoutRequestID: "ws_CO_NORMAL_TIMEOUT" },
        { status: 200 },
      ),
    )

    try {
      const { unmount } = render(
        <MpesaPayment
          amount={2500}
          order_id='11111111-1111-4111-8111-111111111111'
          phone='254712345678'
          onSuccess={mock()}
          onError={onError}
          onTerminal={onTerminal}
          onStatusChange={onStatusChange}
        />,
      )

      fireEvent.click(
        screen.getByRole("button", { name: /pay kes 2,500 with m-pesa/i }),
      )

      await waitFor(() => {
        expect(onStatusChange).toHaveBeenCalledWith("polling")
        expect(scheduledPoll).toBeDefined()
      })

      for (let i = 0; i < 13; i++) {
        scheduledPoll?.()
      }

      await waitFor(() => {
        expect(onStatusChange).toHaveBeenCalledWith("terminal")
      })
      expect(onTerminal).toHaveBeenCalledTimes(1)
      expect(
        screen.queryByRole("button", { name: /retry payment/i }),
      ).not.toBeInTheDocument()
      expect(
        screen.getByRole("button", { name: /payment closed/i }),
      ).toBeDisabled()
      unmount()
    } finally {
      intervalSpy.mockRestore()
    }
  })

  test("C8kcD: preserves lockOnTimeout across mount-effect reruns when callbacks change", async () => {
    const { MpesaPayment } = await import("./mpesa-payment")
    const onStatusChange = mock()
    const onTerminal = mock()
    let scheduledPoll: (() => void) | undefined
    const origSetInterval = globalThis.setInterval
    const intervalSpy = spyOn(globalThis, "setInterval").mockImplementation(((
      fn: () => void,
      ms?: number,
    ) => {
      if (ms === 5000) {
        scheduledPoll = fn
        return setTimeout(() => undefined, 0)
      }
      return origSetInterval(fn, ms)
    }) as typeof setInterval)

    try {
      const { rerender, unmount } = render(
        <MpesaPayment
          amount={2500}
          order_id='11111111-1111-4111-8111-111111111111'
          phone='254712345678'
          initialCheckoutRequestId='ws_CO_LOCK_RERUN'
          initialReconciliationLocked={true}
          onSuccess={mock()}
          onError={onError}
          onTerminal={onTerminal}
          onStatusChange={onStatusChange}
        />,
      )

      await waitFor(() => {
        expect(onStatusChange).toHaveBeenCalledWith("polling")
      })

      // Rerun mount effect with fresh callback identities
      rerender(
        <MpesaPayment
          amount={2500}
          order_id='11111111-1111-4111-8111-111111111111'
          phone='254712345678'
          initialCheckoutRequestId='ws_CO_LOCK_RERUN'
          initialReconciliationLocked={true}
          onSuccess={() => undefined}
          onError={() => undefined}
          onTerminal={onTerminal}
          onStatusChange={onStatusChange}
        />,
      )

      for (let i = 0; i < 13; i++) {
        scheduledPoll?.()
      }

      await waitFor(() => {
        expect(onStatusChange).toHaveBeenCalledWith("terminal")
      })
      expect(onTerminal).toHaveBeenCalledWith(
        "Your payment request is being reconciled. Please do not pay again — refresh to check status.",
      )
      unmount()
    } finally {
      intervalSpy.mockRestore()
    }
  })

  test("CuDuq: falls back to terminal when onAttemptRefundRequired rejects", async () => {
    const { handleMpesaPollResult } = await import("./mpesa-payment")
    const setStatus = mock()
    const setMessage = mock()
    const onSuccess = mock()
    const onTerminal = mock()
    const pollRef = { current: setInterval(() => undefined, 60_000) }
    const consoleSpy = spyOn(console, "error").mockImplementation(
      () => undefined,
    )

    try {
      handleMpesaPollResult(
        {
          ResultCode: "0",
          ResultDesc: "ok",
          MpesaReceiptNumber: null,
          order_status: "payment_due",
          settlement_status: "refund_required",
        },
        "ws_CO_REF_ERR",
        pollRef,
        {
          setStatus,
          setMessage,
          onSuccess,
          onError,
          onTerminal,
          onAttemptRefundRequired: async () => {
            await Promise.resolve()
            throw new Error("refresh failed")
          },
        },
      )

      await waitFor(() => {
        expect(setStatus).toHaveBeenCalledWith("terminal")
        expect(onTerminal).toHaveBeenCalledTimes(1)
      })
    } finally {
      consoleSpy.mockRestore()
    }
  })
})
