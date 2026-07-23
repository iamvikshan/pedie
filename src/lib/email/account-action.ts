import type { PaymentAccountAction } from "@lib/email/send"

export function buildGuestAccountAction(
  siteUrl: string,
  hasAccount: boolean,
  email: string,
  orderId: string,
): PaymentAccountAction {
  const confirmationPath = `/checkout/confirmation?orderId=${encodeURIComponent(orderId)}`
  const tab = hasAccount ? "signin" : "signup"
  const url = `${siteUrl}/auth?tab=${tab}&next=${encodeURIComponent(confirmationPath)}&email=${encodeURIComponent(email)}`

  return hasAccount
    ? {
        url,
        label: "Sign In and Link Order",
        description:
          "This email already has a Pedie account. Sign in to add the order to your history.",
      }
    : {
        url,
        label: "Create Account",
        description:
          "Create an account with this email to keep the order in your history.",
      }
}
