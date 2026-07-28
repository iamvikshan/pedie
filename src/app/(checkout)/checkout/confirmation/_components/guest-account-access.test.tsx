import { beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"
import { renderToString } from "react-dom/server"

beforeAll(async () => {
  await mock.module("next/navigation", () => ({
    useRouter: mock(() => ({ refresh: mock() })),
  }))
  await mock.module("@lib/actions/order-claim", () => ({
    claimGuestOrders: mock(() => Promise.resolve({ success: true })),
  }))
  await mock.module("@/config", () => ({
    AUTH_DISABLED: false,
  }))
})

describe("GuestAccountAccess", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_AUTH_DISABLED = "false"
  })

  test("offers sign in and account creation without assuming account state", async () => {
    const { GuestAccountAccess } = await import("./guest-account-access")
    const html = renderToString(
      <GuestAccountAccess
        orderId='11111111-1111-4111-8111-111111111111'
        email='buyer@example.com'
        isAuthenticated={false}
      />,
    )

    expect(html).toContain("Already registered?")
    expect(html).toContain("Sign In")
    expect(html).toContain("Create Account")
    expect(html).toContain("buyer%40example.com")
  })

  test("offers a direct verified claim when already authenticated", async () => {
    const { GuestAccountAccess } = await import("./guest-account-access")
    const html = renderToString(
      <GuestAccountAccess
        orderId='11111111-1111-4111-8111-111111111111'
        email='buyer@example.com'
        isAuthenticated
      />,
    )

    expect(html).toContain("Link to My Account")
    expect(html).not.toContain("Create Account")
  })
})
