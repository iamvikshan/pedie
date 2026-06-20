import { describe, expect, mock, test, beforeEach, beforeAll } from "bun:test"
import React from "react"
import {
  MobileMenuTrigger,
  MobileMenuRoot,
  useMobileMenuStore,
} from "@/app/(store)/_components/mobile-menu-controller"
import { render, screen, fireEvent } from "../../utils"

// Mock the dynamic import so the test environment doesn't hang trying to lazy-load
beforeAll(async () => {
  await mock.module(
    "next/dynamic",
    () => () =>
      function MockDrawer() {
        return <div data-testid='mobile-drawer-mock'>Mock Drawer</div>
      },
  )
})

describe("MobileMenuController", () => {
  // Reset the Zustand store before each test so state doesn't leak
  beforeEach(() => {
    useMobileMenuStore.setState({ isOpen: false })
  })

  test("renders hamburger trigger button", () => {
    render(<MobileMenuTrigger />)
    expect(screen.getByLabelText("Open mobile menu")).toBeInTheDocument()
  })

  test("clicking trigger updates Zustand store to open", () => {
    render(<MobileMenuTrigger />)

    expect(useMobileMenuStore.getState().isOpen).toBe(false)
    fireEvent.click(screen.getByLabelText("Open mobile menu"))
    expect(useMobileMenuStore.getState().isOpen).toBe(true)
  })

  test("Root returns null when store is closed (zero initial DOM bloat)", () => {
    const { container } = render(
      <MobileMenuRoot categoryTree={[]} brands={[]} />,
    )
    expect(container.firstChild).toBeNull()
  })
})
