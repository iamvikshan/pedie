import { describe, expect, test } from "bun:test"
import { render, screen } from "@testing-library/react"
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
