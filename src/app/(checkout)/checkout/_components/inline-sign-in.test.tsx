import { beforeAll, describe, expect, mock, test } from "bun:test"
import { renderToString } from "react-dom/server"

beforeAll(async () => {
  await mock.module("next/navigation", () => ({
    useRouter: mock(() => ({
      push: mock(),
      replace: mock(),
      back: mock(),
      refresh: mock(),
    })),
  }))

  await mock.module("@lib/supabase/client", () => ({
    createClient: mock(() => ({
      auth: {
        signInWithPassword: mock(() =>
          Promise.resolve({ data: null, error: null }),
        ),
      },
    })),
  }))

  await mock.module("@lib/actions/order-claim", () => ({
    claimGuestOrders: mock(() => Promise.resolve({ success: true })),
  }))
})

describe("InlineSignIn", () => {
  test("renders the inline sign-in form fields", async () => {
    const { InlineSignIn } =
      await import("@/app/(checkout)/checkout/_components/inline-sign-in")
    const html = renderToString(<InlineSignIn />)

    expect(html).toContain("Email")
    expect(html).toContain("Password")
    expect(html).toContain("Continue as guest")
  })
})
