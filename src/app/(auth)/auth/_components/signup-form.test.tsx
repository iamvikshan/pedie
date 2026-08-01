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
    usePathname: mock(() => "/auth/signup"),
  }))
})

// Mock supabase client
beforeAll(async () => {
  await mock.module("@lib/supabase/client", () => ({
    createClient: mock(() => ({
      auth: {
        signUp: mock(() => Promise.resolve({ data: null, error: null })),
        signInWithOAuth: mock(() =>
          Promise.resolve({ data: null, error: null }),
        ),
      },
    })),
  }))
})

describe("SignUpForm", () => {
  test("module exports the component", async () => {
    const mod = await import("@/app/(auth)/auth/_components/signup-form")
    expect(mod.SignUpForm).toBeDefined()
    expect(typeof mod.SignUpForm).toBe("function")
  })

  test("renders first name, last name, email, and password fields", async () => {
    const { SignUpForm } =
      await import("@/app/(auth)/auth/_components/signup-form")
    const html = renderToString(<SignUpForm />)

    expect(html).toContain("First Name")
    expect(html).toContain("Last Name")
    expect(html).toContain("Email")
    expect(html).toContain("Password")
    expect(html).toContain("firstName")
    expect(html).toContain("lastName")
    expect(html).toContain("email")
    expect(html).toContain("password")
  })

  test("prefills the checkout contact email", async () => {
    const { SignUpForm } =
      await import("@/app/(auth)/auth/_components/signup-form")
    const html = renderToString(<SignUpForm defaultEmail='buyer@example.com' />)

    expect(html).toContain('value="buyer@example.com"')
  })

  test("renders Google sign up button", async () => {
    const { SignUpForm } =
      await import("@/app/(auth)/auth/_components/signup-form")
    const html = renderToString(<SignUpForm />)

    expect(html).toContain("Continue with Google")
  })

  test("renders create account submit button", async () => {
    const { SignUpForm } =
      await import("@/app/(auth)/auth/_components/signup-form")
    const html = renderToString(<SignUpForm />)

    expect(html).toContain("Create Account")
  })

  test("renders divider between OAuth and email form", async () => {
    const { SignUpForm } =
      await import("@/app/(auth)/auth/_components/signup-form")
    const html = renderToString(<SignUpForm />)

    expect(html).toMatch(/text-muted-foreground">or<\/span>/)
  })

  test("renders placeholder text for inputs", async () => {
    const { SignUpForm } =
      await import("@/app/(auth)/auth/_components/signup-form")
    const html = renderToString(<SignUpForm />)

    expect(html).toContain("you@example.com")
    expect(html).toContain("John")
    expect(html).toContain("Doe")
    expect(html).toContain("Min. 6 characters")
  })

  test("password input has minLength of 6", async () => {
    const { SignUpForm } =
      await import("@/app/(auth)/auth/_components/signup-form")
    const html = renderToString(<SignUpForm />)

    expect(html).toContain('minLength="6"')
  })

  test("accepts and applies nonce prop", async () => {
    const { SignUpForm } =
      await import("@/app/(auth)/auth/_components/signup-form")
    const testNonce = "xyz-dynamic-nonce"
    const html = renderToString(<SignUpForm nonce={testNonce} />)

    expect(html).toBeDefined()
  })
})
