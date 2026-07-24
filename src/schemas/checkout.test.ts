import { describe, expect, test } from "bun:test"
import { postalAddressSchema } from "./checkout"

const ordersSource = await Bun.file(
  `${import.meta.dir}/../lib/data/orders.ts`,
).text()

const CHECKOUT_ADDRESS = {
  "@type": "PostalAddress",
  address_country: "KE",
  recipient_name: "Amina Buyer",
  recipient_phone: "254715012665",
  road_or_street: "Market Road",
  city_or_town: "Nairobi",
  county: "Nairobi",
  landmark: "Westlands Mall",
}

describe("postalAddressSchema", () => {
  test("is the sole order-detail address contract", () => {
    expect(ordersSource).toContain("postalAddressSchema")
    expect(ordersSource).not.toContain("shippingAddressSchema")
  })

  test("parses the canonical checkout snapshot without legacy address fields", () => {
    const result = postalAddressSchema.safeParse(CHECKOUT_ADDRESS)

    expect(result.success).toBe(true)
    expect(CHECKOUT_ADDRESS).not.toHaveProperty("building_name")
    expect(CHECKOUT_ADDRESS).not.toHaveProperty("estate_or_suburb")
    expect(CHECKOUT_ADDRESS).not.toHaveProperty("house_or_office_number")
  })
})
