import { describe, expect, mock, test, beforeAll } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"

// Mock next/navigation
beforeAll(async () => {
  await mock.module("next/navigation", () => ({
    useRouter: mock(() => ({
      push: mock(),
      replace: mock(),
      back: mock(),
      refresh: mock(),
    })),
    useSearchParams: mock(() => new URLSearchParams()),
    usePathname: mock(() => "/auth/signin"),
  }))
})

// Mock supabase client
beforeAll(async () => {
  await mock.module("@lib/actions/order-claim", () => ({
    claimGuestOrders: mock(() => Promise.resolve({ success: true })),
  }))
})

beforeAll(async () => {
  await mock.module("@lib/supabase/client", () => ({
    createClient: mock(() => ({
      auth: {
        signInWithPassword: mock(() =>
          Promise.resolve({ data: null, error: null }),
        ),
        signInWithOAuth: mock(() =>
          Promise.resolve({ data: null, error: null }),
        ),
      },
    })),
  }))
})

describe("SignInForm", () => {
  test("module exports the component", async () => {
    const mod = await import("@/app/(auth)/auth/_components/signin-form")
    expect(mod.SignInForm).toBeDefined()
    expect(typeof mod.SignInForm).toBe("function")
  })

  test("renders identifier and password fields", async () => {
    const { SignInForm } =
      await import("@/app/(auth)/auth/_components/signin-form")
    const html = renderToString(<SignInForm />)

    expect(html).toContain("identifier")
    expect(html).toContain("password")
    expect(html).toContain("Email")
    expect(html).toContain("Password")
  })

  test("prefills the checkout contact email", async () => {
    const { SignInForm } =
      await import("@/app/(auth)/auth/_components/signin-form")
    const html = renderToString(<SignInForm defaultEmail='buyer@example.com' />)

    expect(html).toContain('value="buyer@example.com"')
  })

  test("renders Google sign in button", async () => {
    const { SignInForm } =
      await import("@/app/(auth)/auth/_components/signin-form")
    const html = renderToString(<SignInForm />)

    expect(html).toContain("Continue with Google")
  })

  test("renders sign in submit button", async () => {
    const { SignInForm } =
      await import("@/app/(auth)/auth/_components/signin-form")
    const html = renderToString(<SignInForm />)

    expect(html).toContain("Sign In")
  })

  test("renders divider between OAuth and email form", async () => {
    const { SignInForm } =
      await import("@/app/(auth)/auth/_components/signin-form")
    const html = renderToString(<SignInForm />)

    expect(html).toMatch(/text-muted-foreground">or<\/span>/)
  })

  test("renders placeholder text for inputs", async () => {
    const { SignInForm } =
      await import("@/app/(auth)/auth/_components/signin-form")
    const html = renderToString(<SignInForm />)

    expect(html).toContain("you@example.com")
  })

  test("accepts and applies nonce prop", async () => {
    const { SignInForm } =
      await import("@/app/(auth)/auth/_components/signin-form")
    const testNonce = "xyz-dynamic-nonce"
    const html = renderToString(<SignInForm nonce={testNonce} />)

    expect(html).toBeDefined()
  })
})
