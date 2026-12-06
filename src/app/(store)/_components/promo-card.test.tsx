import { describe, expect, test } from "bun:test"
import { SUPABASE_HOSTNAME } from "@/config"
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

  test.each(["", " \t\n "])("rejects blank CTA labels: %j", cta_label => {
    expect(promoPayloadSchema.safeParse({ ...valid, cta_label }).success).toBe(
      false,
    )
  })

  test.each([
    "/images/promo.webp",
    `https://${SUPABASE_HOSTNAME}/storage/v1/object/public/promos/card.webp`,
  ])("accepts supported image sources: %s", image_url => {
    expect(promoPayloadSchema.safeParse({ ...valid, image_url }).success).toBe(
      true,
    )
  })

  test.each([
    "",
    "images/promo.webp",
    "//stuff.pedie.tech/promo.webp",
    "/\\stuff.pedie.tech/promo.webp",
    "/\t/stuff.pedie.tech/promo.webp",
    "https:stuff.pedie.tech/promo.webp",
    "http://stuff.pedie.tech/promo.webp",
    "https://stuff.pedie.tech.example.com/promo.webp",
    `https://${SUPABASE_HOSTNAME}/storage/v1/object/sign/promos/card.webp`,
    "data:image/webp;base64,AAAA",
  ])("rejects unsupported image sources: %j", image_url => {
    expect(promoPayloadSchema.safeParse({ ...valid, image_url }).success).toBe(
      false,
    )
  })

  /**
   * Read-time guard for legacy or bypassed payloads before the current
   * collections_promo_shape constraint was applied.
   */
  test("rejects a non-string title at read time", () => {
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
