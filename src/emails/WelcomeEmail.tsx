import React from "react"
import { SITE_URL } from "@/config"
import {
  Cta,
  EmailHeading,
  EmailLayout,
  EmailText,
  Signoff,
} from "./_components/email-layout"

type WelcomeEmailProps = {
  userName: string
}

export const WelcomeEmail: React.FC<WelcomeEmailProps> = ({ userName }) => {
  return (
    <EmailLayout preview='Welcome to Pedie — your account is ready.'>
      <EmailHeading>Welcome to Pedie, {userName}</EmailHeading>
      <EmailText>
        Your account is ready. Pedie is quality refurbished phones and
        electronics for Kenya — every unit is inspected, battery-checked, and
        backed by warranty, with real photos of the exact device you'll get.
      </EmailText>
      <EmailText>
        Browse the latest arrivals whenever you're ready — we'll keep your
        orders, delivery updates, and receipts all in one place.
      </EmailText>
      <Cta href={`${SITE_URL}/shop`}>Start browsing</Cta>
      <Signoff />
    </EmailLayout>
  )
}

export default WelcomeEmail
