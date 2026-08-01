import { describe, expect, test } from "bun:test"
import React from "react"
import { render, screen } from "@tests/utils"
import { Avatar, AvatarFallback } from "./avatar"

describe("Avatar", () => {
  test("renders the fallback when there is no image", () => {
    // The fallback is the case that actually ships: most customers have no
    // avatar, so initials are the default rendering, not the edge case.
    render(
      <Avatar>
        <AvatarFallback>VK</AvatarFallback>
      </Avatar>,
    )
    expect(screen.getByText("VK")).toBeInTheDocument()
  })
})
