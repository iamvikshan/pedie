import { describe, expect, test } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"
import { Select, SelectTrigger, SelectValue } from "./select"

describe("Select Primitive", () => {
  test("SelectTrigger uses coss rounded-lg radius and min-h-9 default height", () => {
    const html = renderToString(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder='Select one' />
        </SelectTrigger>
      </Select>,
    )
    expect(html).toContain("rounded-lg")
    expect(html).toContain("min-h-9")
  })
})
