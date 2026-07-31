import { describe, expect, test } from "bun:test"
import React from "react"
import { render, screen } from "@tests/utils"
import { ScrollArea } from "./scroll-area"

describe("ScrollArea", () => {
  test("renders its content", () => {
    // Pulled in transitively by Dialog, Drawer and Autocomplete rather than used
    // directly, so the contract that matters is simply that content survives the
    // viewport/scrollbar wrapper.
    render(
      <ScrollArea className='h-32'>
        <p>Long content</p>
      </ScrollArea>,
    )
    expect(screen.getByText("Long content")).toBeInTheDocument()
  })
})
