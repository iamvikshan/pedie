import { describe, expect, test } from "bun:test"
import React from "react"
import { render, screen } from "@tests/utils"
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from "./empty"

describe("Empty", () => {
  test("renders the full composition", () => {
    // This replaces the hand-rolled `empty-state` imposter, so the parts that
    // imposter provided (icon slot, title, description, action area) all have to
    // survive here.
    render(
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <svg aria-hidden='true' />
          </EmptyMedia>
          <EmptyTitle>No orders yet</EmptyTitle>
          <EmptyDescription>
            Your orders will appear here once you check out.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>Browse products</EmptyContent>
      </Empty>,
    )

    expect(screen.getByText("No orders yet")).toBeInTheDocument()
    expect(
      screen.getByText("Your orders will appear here once you check out."),
    ).toBeInTheDocument()
    expect(screen.getByText("Browse products")).toBeInTheDocument()
  })
})
