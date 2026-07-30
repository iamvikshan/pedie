import { describe, expect, test } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"
import { Badge } from "./badge"

describe("Badge Primitive (coss ui)", () => {
  test("renders default badge with coss rounded-sm and data-slot", () => {
    const html = renderToString(<Badge>New</Badge>)
    expect(html).toContain("rounded-sm")
    expect(html).toContain('data-slot="badge"')
  })

  test("applies tonal success variant with state-token text", () => {
    const html = renderToString(<Badge variant='success'>Paid</Badge>)
    expect(html).toContain("bg-success/8")
    expect(html).toContain("text-success")
  })

  test("applies outline variant", () => {
    const html = renderToString(<Badge variant='outline'>Filter</Badge>)
    expect(html).toContain("border-input")
  })
})
