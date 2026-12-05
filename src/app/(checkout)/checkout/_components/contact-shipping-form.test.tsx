import { beforeEach, describe, expect, mock, test } from "bun:test"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { ContactForm } from "./contact-form"
import { ShippingForm } from "./shipping-form"

const mockUpdateDraftContact = mock(() => Promise.resolve({ success: true }))

const mockUpdateDraftShipping = mock(() => Promise.resolve({ success: true }))

void mock.module("next/navigation", () => ({
  useRouter: () => ({ refresh: mock(() => {}) }),
}))

void mock.module("@lib/api/orders", () => ({
  updateDraftContact: mockUpdateDraftContact,
  updateDraftShipping: mockUpdateDraftShipping,
}))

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

  // The prefill is applied once, as a defaultValue, never re-asserted from an
  // effect. An effect keyed on a `safeParse` result re-runs every keystroke —
  // the parse returns a new object each render — and each run restores the
  // saved address, so a shopper returning to this step cannot change a delivery
  // address they already saved. This test is what holds that line.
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

// Contract for the phone normalisation in contact-form: the schema preprocesses
// "0712 345 678" / "+254 712 345 678" into the canonical MSISDN the server
// action validates against. A regression back to submitting the raw input would
// pass client validation and then fail the server's stricter regex.
describe("ContactForm phone normalization contract", () => {
  beforeEach(() => {
    mockUpdateDraftContact.mockClear()
  })

  test("autoSave submits the canonical MSISDN for a spaced local phone", async () => {
    render(
      <ContactForm
        orderId='ord_123'
        defaultEmail=''
        defaultPhone=''
        prefillData={null}
      />,
    )

    fireEvent.change(screen.getByPlaceholderText("name@domain.com"), {
      target: { value: "asha@example.com" },
    })
    const phone = screen.getByPlaceholderText("2547XXXXXXXX")
    fireEvent.change(phone, { target: { value: "0712 345 678" } })
    fireEvent.blur(phone)

    await waitFor(() => {
      expect(mockUpdateDraftContact).toHaveBeenCalledWith(
        "ord_123",
        "asha@example.com",
        "254712345678",
      )
    })
  })

  test("handleSubmit submits the canonical MSISDN for a spaced local phone", async () => {
    render(
      <ContactForm
        orderId='ord_123'
        defaultEmail=''
        defaultPhone=''
        prefillData={null}
      />,
    )

    fireEvent.change(screen.getByPlaceholderText("name@domain.com"), {
      target: { value: "asha@example.com" },
    })
    fireEvent.change(screen.getByPlaceholderText("2547XXXXXXXX"), {
      target: { value: "0712 345 678" },
    })
    fireEvent.click(
      screen.getByRole("button", { name: /continue to delivery/i }),
    )

    await waitFor(() => {
      expect(mockUpdateDraftContact).toHaveBeenCalledWith(
        "ord_123",
        "asha@example.com",
        "254712345678",
      )
    })
  })
})
