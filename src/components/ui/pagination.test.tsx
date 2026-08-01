import { describe, expect, test } from "bun:test"
import React from "react"
import { render, screen } from "@tests/utils"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
} from "./pagination"

describe("Pagination", () => {
  test("renders a labelled navigation with page links", () => {
    render(
      <Pagination>
        <PaginationContent>
          <PaginationItem>
            <PaginationLink href='?page=1' isActive>
              1
            </PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationLink href='?page=2'>2</PaginationLink>
          </PaginationItem>
        </PaginationContent>
      </Pagination>,
    )

    // It is a <nav>: pagination has to be reachable as a landmark, not just look
    // like links.
    expect(screen.getByRole("navigation")).toBeInTheDocument()
    expect(screen.getByText("1")).toBeInTheDocument()
    expect(screen.getByText("2")).toBeInTheDocument()
    // The active page is announced, not merely styled.
    expect(screen.getByText("1")).toHaveAttribute("aria-current", "page")
  })
})
