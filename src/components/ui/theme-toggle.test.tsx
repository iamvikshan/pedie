import { describe, expect, test, mock, beforeAll } from "bun:test"
import { ThemeToggle } from "@components/ui/theme-toggle"
import React from "react"
import { render, screen } from "@tests/utils"

const mockSetTheme = mock()
beforeAll(async () => {
  await mock.module("@teispace/next-themes", () => ({
    useTheme: () => ({ theme: "light", setTheme: mockSetTheme }),
  }))
})

describe("ThemeToggle", () => {
  test("renders theme toggle button", () => {
    render(<ThemeToggle />)
    expect(screen.getByRole("button")).toBeInTheDocument()
  })
})
