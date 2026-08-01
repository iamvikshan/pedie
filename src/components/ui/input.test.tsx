import { describe, expect, test } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"
import { Input } from "./input"
import { Field, FieldLabel, FieldDescription, FieldError } from "./field"

describe("Canonical Input & Field Primitives", () => {
  // Previously pinned `rounded-xl` + `h-10`. Both were coss's numbers to choose,
  // and both changed on adoption (`rounded-lg` off the --radius token, and half
  // step heights so the control optically matches a bordered field). The radius
  // SEAM is worth gating; the pixel height is not.
  test("Input renders its placeholder and takes the radius from the token seam", () => {
    const html = renderToString(<Input placeholder='Test placeholder' />)
    expect(html).toContain("Test placeholder")
    expect(html).toContain("placeholder:text-muted-foreground")
    // globals.css maps `--radius-lg` to `--radius`, so `rounded-lg` is how
    // Pedie's 16px control radius reaches this primitive.
    expect(html).toContain("rounded-lg")
  })

  test("size variants are distinct", () => {
    const sizes = (["sm", "default", "lg"] as const).map(size =>
      renderToString(<Input size={size} placeholder='x' />),
    )
    expect(new Set(sizes).size).toBe(3)
  })

  test("Field primitive renders label, description, and error layout cleanly", () => {
    const html = renderToString(
      <Field>
        <FieldLabel>Email Address</FieldLabel>
        <Input placeholder='user@example.com' />
        <FieldDescription>We will send your receipt here.</FieldDescription>
        <FieldError>Invalid email address</FieldError>
      </Field>,
    )
    expect(html).toContain("Email Address")
    expect(html).toContain("We will send your receipt here.")
    expect(html).toContain("Invalid email address")
    expect(html).toContain("text-destructive")
  })
})
