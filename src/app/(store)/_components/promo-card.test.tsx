import { describe, expect, test } from "bun:test"
import { promoPayloadSchema } from "./promo-card"

/**
 * The component is a shell; the SCHEMA is the part that carries risk.
 * `collections.promo` is jsonb, so codegen types it `Json` and a mistyped key
 * would render a blank card with no error anywhere. These assert the parse
 * actually rejects the shapes a CHECK constraint alone would let through.
 */
describe("promoPayloadSchema", () => {
  const valid = {
    title: "New arrivals, every week",
    cta_label: "Browse all",
    cta_href: "/shop",
  }

  test("accepts the required trio", () => {
    expect(promoPayloadSchema.safeParse(valid).success).toBe(true)
  })

  test("accepts the optional eyebrow and image", () => {
    const out = promoPayloadSchema.safeParse({
      ...valid,
      eyebrow: "Featured",
      image_url: "https://stuff.pedie.tech/promo.webp",
      image_alt: "",
    })
    expect(out.success).toBe(true)
  })

  /**
   * The database CHECK uses `?`, which asserts only that a KEY exists — so
   * `{"title": 42}` satisfies it. This is the net that catches the type.
   */
  test("rejects a non-string title that the CHECK would admit", () => {
    expect(promoPayloadSchema.safeParse({ ...valid, title: 42 }).success).toBe(
      false,
    )
  })

  test("rejects a payload missing its call to action", () => {
    expect(
      promoPayloadSchema.safeParse({ title: "x", cta_label: "y" }).success,
    ).toBe(false)
  })

  /**
   * An absent alt is not an empty alt. Empty declares the image decorative;
   * absent means nobody decided, and defaulting one to the other would put words
   * in the author's mouth.
   */
  test("keeps image_alt optional rather than defaulting it", () => {
    const out = promoPayloadSchema.safeParse(valid)
    expect(out.success && "image_alt" in out.data).toBe(false)
  })
})
