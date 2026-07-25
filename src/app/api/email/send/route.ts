import { getUser } from "@lib/auth"
import { isActiveStaff } from "@lib/auth/staff"
import { isEmailConfigured, sendRawEmail } from "@lib/email/client"
import { RESEND_SENDER_EMAIL } from "@lib/email/send"
import { createRateLimiter } from "@lib/security/rateLimit"
import { NextResponse } from "next/server"
import { z } from "@schemas/supazod"

const rateLimiter = createRateLimiter("email-send", {
  requests: 10,
  window: "1 m",
})

const sendEmailSchema = z.object({
  to: z.email(),
  subject: z.string().min(1),
  html: z.string().min(1),
})

export async function POST(request: Request) {
  try {
    const user = await getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Roster-backed check (not the JWT claim) so a revoked staff member can't
    // keep sending on a still-valid token — honours instant revocation.
    const staff = await isActiveStaff()
    if (!staff) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { success } = await rateLimiter.limit(user.id)
    if (!success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 })
    }

    let json: unknown
    try {
      json = await request.json()
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
    }

    const result = sendEmailSchema.safeParse(json)
    if (!result.success) {
      return NextResponse.json(
        {
          error: "Invalid request payload",
          details: z.treeifyError(result.error),
        },
        { status: 400 },
      )
    }

    const { to, subject, html } = result.data

    if (!isEmailConfigured()) {
      return NextResponse.json(
        { error: "Email service is not configured" },
        { status: 503 },
      )
    }

    const from = RESEND_SENDER_EMAIL ?? process.env.RESEND_SENDER_EMAIL
    if (!from) {
      return NextResponse.json(
        { error: "RESEND_SENDER_EMAIL environment variable is not configured" },
        { status: 503 },
      )
    }

    const { error: sendError } = await sendRawEmail({
      from,
      to: to.trim(),
      subject: subject.trim(),
      html: html,
    })

    if (sendError) {
      return NextResponse.json(
        { error: "Failed to send email" },
        { status: 502 },
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Admin email send error:", error)
    return NextResponse.json({ error: "Failed to send email" }, { status: 500 })
  }
}
