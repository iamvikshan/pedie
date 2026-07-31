import { describe, expect, test } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"
import { Select, SelectTrigger, SelectValue } from "./select"

describe("Select Primitive", () => {
  test("SelectTrigger uses rounded-xl Maia radius and h-10 default height", () => {
    const html = renderToString(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder='Select one' />
        </SelectTrigger>
      </Select>,
    )
    expect(html).toContain("rounded-xl")
    expect(html).toContain("h-10")
  })
})
