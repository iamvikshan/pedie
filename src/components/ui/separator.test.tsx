import { render, screen } from "@testing-library/react"
import { expect, test } from "bun:test"
import React from "react"
import { Separator } from "./separator"

test("renders horizontal separator with correct Base UI data-slot", () => {
  render(<Separator data-testid='sep' />)
  const sep = screen.getByTestId("sep")
  expect(sep).toBeDefined()
  expect(sep.getAttribute("data-slot")).toBe("separator")
})

test("renders vertical separator with Maia styling", () => {
  render(<Separator orientation='vertical' data-testid='sep-v' />)
  const sep = screen.getByTestId("sep-v")
  expect(sep.getAttribute("data-orientation")).toBe("vertical")
})
