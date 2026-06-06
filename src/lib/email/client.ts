import { Resend } from 'resend'

const apiKey = process.env.RESEND_API_KEY

if (!apiKey) {
  console.warn(
    'RESEND_API_KEY is not set. Email functionality will be disabled.'
  )
}

export const resend = new Resend(apiKey || 'placeholder_to_prevent_crash')
export const isEmailConfigured = () => !!apiKey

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
        message: 'Email not configured' 
      } 
    }
  }  return resend.emails.send({ from, to, subject, html })
}
