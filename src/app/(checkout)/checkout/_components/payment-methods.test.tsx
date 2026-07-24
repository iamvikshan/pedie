import { describe, expect, test } from "bun:test"

const paymentMethodsSource = await Bun.file(
  `${import.meta.dir}/payment-methods.tsx`,
).text()
const checkoutFlowSource = await Bun.file(
  `${import.meta.dir}/checkout-flow.tsx`,
).text()

describe("PaymentMethods", () => {
  test("leaves each payment method in sole control of its error state", () => {
    expect(paymentMethodsSource).not.toContain("onError")
    expect(checkoutFlowSource).not.toContain("paymentError")
    expect(checkoutFlowSource).not.toContain("handlePaymentError")
  })
})
