import { describe, expect, test } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"
import { Select, SelectTrigger, SelectValue } from "./select"

describe("Select Primitive", () => {
  // Was pinned to `rounded-xl` + `h-10`; coss's trigger is `rounded-lg` and sits
  // on the same half step scale as Input so the two line up. Gate the seam and
  // the placeholder, not the pixels.
  test("SelectTrigger renders its placeholder and takes the radius from the token seam", () => {
    const html = renderToString(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder='Select one' />
        </SelectTrigger>
      </Select>,
    )
    expect(html).toContain("Select one")
    expect(html).toContain("rounded-lg")
  })
})
