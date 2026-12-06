import { beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { mockNextImage } from "@tests/utils"

mockNextImage()

const submitOrder = mock(() =>
  Promise.resolve({ success: true as const, orderId: "order-1" }),
)
const createPaypalPost = mock(() =>
  Promise.resolve(
    Response.json(
      {
        paypal_order_id: "PAYPAL-ORDER-1",
        approval_url: "https://www.sandbox.paypal.com/checkoutnow?token=1",
        status: "CREATED",
      },
      { status: 200 },
    ),
  ),
)

beforeAll(async () => {
  await mock.module("@lib/api/orders", () => ({ submitOrder }))
  await mock.module("@lib/api/client", () => ({
    api: {
      api: {
        payments: {
          paypal: {
            create: {
              $post: createPaypalPost,
            },
          },
        },
      },
    },
  }))
})

beforeEach(() => {
  submitOrder.mockReset()
  submitOrder.mockResolvedValue({ success: true as const, orderId: "order-1" })
  createPaypalPost.mockReset()
  createPaypalPost.mockResolvedValue(
    Response.json(
      {
        paypal_order_id: "PAYPAL-ORDER-1",
        approval_url: "https://www.sandbox.paypal.com/checkoutnow?token=1",
        status: "CREATED",
      },
      { status: 200 },
    ),
  )
})

describe("PaypalPayment", () => {
  test("emits idle, creating, and redirecting via onStatusChange on approval", async () => {
    const { PaypalPayment } = await import("./paypal-payment")
    const onStatusChange = mock()
    const onError = mock()

    render(
      <PaypalPayment
        order_id='11111111-1111-4111-8111-111111111111'
        onError={onError}
        onStatusChange={onStatusChange}
      />,
    )

    await waitFor(() => {
      expect(onStatusChange).toHaveBeenCalledWith("idle")
    })

    fireEvent.click(screen.getByRole("button", { name: /pay with paypal/i }))

    await waitFor(() => {
      expect(onStatusChange).toHaveBeenCalledWith("creating")
      expect(onStatusChange).toHaveBeenCalledWith("redirecting")
    })
    expect(onError).not.toHaveBeenCalled()
  })

  test("emits idle, creating, and failed via onStatusChange when order creation fails", async () => {
    const { PaypalPayment } = await import("./paypal-payment")
    const onStatusChange = mock()
    const onError = mock()
    createPaypalPost.mockResolvedValueOnce(
      Response.json({ error: "PayPal unavailable" }, { status: 503 }),
    )

    render(
      <PaypalPayment
        order_id='11111111-1111-4111-8111-111111111111'
        onError={onError}
        onStatusChange={onStatusChange}
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: /pay with paypal/i }))

    await waitFor(() => {
      expect(onStatusChange).toHaveBeenCalledWith("creating")
      expect(onStatusChange).toHaveBeenCalledWith("failed")
    })
    expect(onError).toHaveBeenCalledWith("PayPal unavailable")
  })
})
