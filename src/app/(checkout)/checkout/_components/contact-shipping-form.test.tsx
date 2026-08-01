import { describe, expect, test } from "bun:test"
import { fireEvent, render, screen } from "@testing-library/react"
import { ContactForm } from "./contact-form"
import { ShippingForm } from "./shipping-form"

describe("ContactForm static required markers", () => {
  test("renders red asterisk indicator for required contact fields", () => {
    render(
      <ContactForm
        orderId='ord_123'
        defaultEmail=''
        defaultPhone=''
        prefillData={null}
      />,
    )
    const emailLabel = screen.getByText(/Email Address/)
    expect(emailLabel.innerHTML).toContain("*")

    const phoneLabel = screen.getByText(/Contact Phone Number/)
    expect(phoneLabel.innerHTML).toContain("*")
  })

  test("renders red asterisk indicator for required shipping fields", () => {
    render(
      <ShippingForm
        orderId='ord_123'
        defaultAddress={null}
        defaultPhone=''
        prefillData={null}
      />,
    )
    const nameLabel = screen.getByText(/Recipient Full Name/)
    expect(nameLabel.innerHTML).toContain("*")

    const streetLabel = screen.getByText(/Street Address \/ Road/)
    expect(streetLabel.innerHTML).toContain("*")
  })
})

describe("ShippingForm prefill", () => {
  const savedAddress = {
    "@type": "PostalAddress",
    address_country: "KE",
    recipient_name: "Asha Mwangi",
    recipient_phone: "0712345678",
    road_or_street: "Kenyatta Avenue",
    city_or_town: "Nairobi",
    county: "Nairobi",
    landmark: "Opposite the fountain",
  }

  test("prefills each field from an existing saved address", () => {
    render(
      <ShippingForm
        orderId='ord_123'
        defaultAddress={savedAddress}
        defaultPhone='0712345678'
        prefillData={null}
      />,
    )

    expect(screen.getByPlaceholderText("e.g. Kenyatta Avenue")).toHaveValue(
      "Kenyatta Avenue",
    )
  })

  // Regression: the prefill used to live in a useEffect keyed on the result of
  // `safeParse`, which returns a new object every render. The effect therefore
  // re-ran after each keystroke and restored the saved address, so a shopper
  // returning to this step could not change a delivery address they had
  // already saved. Reverting to the effect turns this red.
  test("keeps an edit to a prefilled field instead of resetting it", () => {
    render(
      <ShippingForm
        orderId='ord_123'
        defaultAddress={savedAddress}
        defaultPhone='0712345678'
        prefillData={null}
      />,
    )

    const street = screen.getByPlaceholderText("e.g. Kenyatta Avenue")
    fireEvent.change(street, { target: { value: "Kenyatta Avenue Edited" } })

    expect(street).toHaveValue("Kenyatta Avenue Edited")
  })
})
