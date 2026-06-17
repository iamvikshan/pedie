import { Resend } from 'resend'

class ConfiguredResend {
  private instance: Resend | null = null

  constructor(apiKey?: string) {
    if (apiKey && apiKey.trim() !== '') {
      this.instance = new Resend(apiKey)
    }
  }

  get emails() {
    if (!this.instance) {
      throw new Error(
        'Resend email client is not configured. Please ensure RESEND_API_KEY is defined and is a non-empty string in your environment variables.'
      )
    }
    return this.instance.emails
  }
}

const apiKey = process.env.RESEND_API_KEY

if (!apiKey || apiKey.trim() === '') {
  console.warn(
    'RESEND_API_KEY is not set or is empty. Email functionality will be disabled.'
  )
}

export const resend = new ConfiguredResend(apiKey)
export const isEmailConfigured = () => !!apiKey && apiKey.trim() !== ''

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
    console.warn('Email not configured. Skipping raw email.')
    return {
      data: null,
      error: {
        name: 'email_not_configured',
        message: 'Email not configured',
      },
    }
  }
  return resend.emails.send({ from, to, subject, html })
}
