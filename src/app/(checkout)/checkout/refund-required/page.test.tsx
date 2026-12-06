import { describe, expect, test } from "bun:test"
import { render, screen } from "@testing-library/react"
import RefundRequiredPage from "./page"

describe("RefundRequiredPage", () => {
  test("informs the shopper that payment was received and instructs them not to pay again", () => {
    render(<RefundRequiredPage />)

    expect(
      screen.getByRole("heading", { name: /payment received/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/was received/i)).toBeInTheDocument()
    expect(screen.getByText(/please do not pay again/i)).toBeInTheDocument()
  })
})
