import { describe, expect, test } from "bun:test"
import React from "react"
import { renderToString } from "react-dom/server"
import { Input } from "./input"
import { Field, FieldLabel, FieldDescription, FieldError } from "./field"

describe("Canonical Input & Field Primitives", () => {
  test("Input primitive uses coss rounded-lg control, h-8.5 default height, and semantic tokens", () => {
    const html = renderToString(<Input placeholder='Test placeholder' />)
    expect(html).toContain("rounded-lg")
    expect(html).toContain("h-8.5")
    expect(html).toContain("placeholder:text-muted-foreground")
  })

  test("Field primitive renders label, description, and error (with invalid) cleanly", () => {
    const html = renderToString(
      <Field invalid>
        <FieldLabel>Email Address</FieldLabel>
        <Input placeholder='user@example.com' />
        <FieldDescription>We will send your receipt here.</FieldDescription>
        <FieldError match>Invalid email address</FieldError>
      </Field>,
    )
    expect(html).toContain("Email Address")
    expect(html).toContain("We will send your receipt here.")
    expect(html).toContain("Invalid email address")
    expect(html).toContain("text-destructive")
  })
})
