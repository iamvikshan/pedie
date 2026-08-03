/**
 * Test preload — runs before any test file imports.
 *
 * 1. Registers happy-dom globals (window, document, HTMLElement, etc.)
 * 2. Extends Bun's expect with jest-dom matchers
 * 3. Cleans up DOM after each test
 * 4. Sets environment variables for Supabase / Google Sheets
 */
import { GlobalRegistrator } from "@happy-dom/global-registrator"
import { afterEach, expect } from "bun:test"
import type { TestingLibraryMatchers } from "@testing-library/jest-dom/matchers"

declare module "bun:test" {
  // INTENTIONAL: declaration merging into bun:test's Matchers requires an
  // `interface`. A type alias cannot be merged into an existing declaration,
  // so the jest-dom matchers would not reach the global `expect`.
  // oxlint-disable-next-line typescript/consistent-type-definitions
  interface Matchers<T = unknown> extends Omit<
    TestingLibraryMatchers<ReturnType<typeof expect.stringContaining>, T>,
    "toBeEmpty"
  > {}
}

// Register happy-dom FIRST so document/window are available before RTL loads
GlobalRegistrator.register()

// Now safe to import RTL (it checks for document.body at import time)
const jestDomMatchers = await import("@testing-library/jest-dom/matchers")
const { cleanup } = await import("@testing-library/react")

// Strip the 'default' key from the ESM namespace to get a clean matchers object
const { default: _defaultExport, ...matchers } = jestDomMatchers
void _defaultExport

// Extend Bun's expect with jest-dom matchers (toBeInTheDocument, etc.)

expect.extend(matchers)

afterEach(() => {
  cleanup()
})

// ── Environment variables ──────────────────────────────────────────────────
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://test.supabase.co"
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-anon-key"
process.env.SUPABASE_SECRET_KEY = "test-service-role-key"
process.env.RESEND_SENDER_EMAIL = "noreply@pedie.tech"
