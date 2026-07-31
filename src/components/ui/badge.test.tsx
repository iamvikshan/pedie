import { describe, expect, test } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"
import { Badge } from "./badge"

describe("Badge Primitive", () => {
  test("renders default pill shape (rounded-full)", () => {
    const html = renderToString(<Badge>Pill</Badge>)
    expect(html).toContain("rounded-full")
  })

  test("renders rounded-lg shape when shape='default'", () => {
    const html = renderToString(<Badge shape='default'>Soft</Badge>)
    expect(html).toContain("rounded-lg")
  })
})
