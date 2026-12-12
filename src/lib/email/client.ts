import { Resend } from "resend"

class ConfiguredResend {
  private instance: Resend | null = null
  private currentKey: string | undefined

  get emails() {
    const key = process.env.RESEND_API_KEY?.trim()
    if (!key) {
      throw new Error(
        "Resend email client is not configured. Please ensure RESEND_API_KEY is defined and is a non-empty string in your environment variables.",
      )
    }
    if (!this.instance || this.currentKey !== key) {
      this.instance = new Resend(key)
      this.currentKey = key
    }
    return this.instance.emails
  }
}

if (!process.env.RESEND_API_KEY?.trim()) {
  console.warn(
    "RESEND_API_KEY is not set or is empty. Email functionality will be disabled.",
  )
}

export const resend = new ConfiguredResend()
export const isEmailConfigured = () =>
  Boolean(process.env.RESEND_API_KEY?.trim())

export async function sendRawEmail({
  from,
  to,
  subject,
  html,
}: {
  from: string
  to: string
  subject: string
  html: string
}) {
  if (!isEmailConfigured()) {
    console.warn("Email not configured. Skipping raw email.")
    return {
      data: null,
      error: {
        name: "email_not_configured",
        message: "Email not configured",
      },
    }
  }
  return resend.emails.send({ from, to, subject, html })
}
