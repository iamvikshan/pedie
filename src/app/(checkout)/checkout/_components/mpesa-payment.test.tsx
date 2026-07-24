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

const submitOrder = mock(() =>
  Promise.resolve({ success: true as const, orderId: "order-1" }),
)
const onError = mock()

beforeAll(async () => {
  await mock.module("@lib/actions/orders", () => ({ submitOrder }))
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
})
