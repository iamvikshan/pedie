import { requireAdmin } from '@lib/auth/adminGuard'
import { getAdminOrderDetail, updateOrder } from '@data/admin'
import type { Database, Json } from '@app-types/database'
import { formatUserName } from '@lib/utils/user'
import { logAdminEvent } from '@lib/data/audit'
import {
  sendDeliveryConfirmation,
  sendOrderCancelled,
  sendRefundConfirmation,
  sendShippingUpdate,
} from '@lib/email/send'
import { createAdminClient } from '@lib/supabase/admin'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const orderUpdatePayloadSchema = z.object({
  status: z
    .enum([
      'pending',
      'confirmed',
      'processing',
      'shipped',
      'delivered',
      'cancelled',
      'refunded',
    ] as const)
    .optional(),
  tracking_info: z.record(z.string(), z.any()).nullable().optional(),
  notes: z.string().nullable().optional(),
})

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard

    const { id } = await params
    const detail = await getAdminOrderDetail(id)

    if (!detail.order) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    return NextResponse.json(detail)
  } catch {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard
    const user = guard

    const { id } = await params

    let parsed
    try {
      const body = (await request.json()) as unknown
      parsed = orderUpdatePayloadSchema.parse(body)
    } catch (err) {
      if (err instanceof z.ZodError) {
        return NextResponse.json(
          {
            error: err.issues
              .map(issue => `${issue.path.join('.')}: ${issue.message}`)
              .join(', '),
          },
          { status: 400 }
        )
      }
      return NextResponse.json(
        { error: 'Invalid request body' },
        { status: 400 }
      )
    }

    const updateData: Database['public']['Tables']['orders']['Update'] = {}
    if (parsed.status !== undefined) updateData.status = parsed.status
    if (parsed.tracking_info !== undefined)
      updateData.tracking_info = parsed.tracking_info as Json
    if (parsed.notes !== undefined) updateData.notes = parsed.notes

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: 'No valid update fields provided' },
        { status: 400 }
      )
    }

    const order = await updateOrder(id, updateData)

    // Fire-and-forget email notifications on status change
    if (parsed.status) {
      void sendStatusEmail(id, parsed.status, order)
    }

    logAdminEvent(user.id, 'update', 'order', id, {
      status: parsed.status,
      tracking_info: parsed.tracking_info,
      notes: parsed.notes,
    })

    return NextResponse.json(order)
  } catch (error) {
    console.error('Failed to update order:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

async function sendStatusEmail(
  orderId: string,
  status: string,
  order: Database['public']['Tables']['orders']['Row']
) {
  try {
    const supabase = createAdminClient()
    const userId = order.user_id
    const { data: profile } = await supabase
      .from('profiles')
      .select('first_name, last_name')
      .eq('id', userId)
      .single()

    // Look up user email from auth.users via admin client
    const {
      data: { user: authUser },
    } = await supabase.auth.admin.getUserById(userId)

    const email = authUser?.email
    if (!email) return

    const userName = formatUserName(
      profile?.first_name,
      profile?.last_name,
      'Customer'
    )
    const trackingInfo = order.tracking_info as Record<string, string> | null

    if (status === 'shipped') {
      const shippingData = {
        userName,
        orderId,
        ...(trackingInfo?.tracking_number
          ? { trackingInfo: trackingInfo.tracking_number }
          : {}),
        ...(trackingInfo?.carrier ? { carrier: trackingInfo.carrier } : {}),
      }
      await sendShippingUpdate(email, shippingData)
    } else if (status === 'delivered') {
      await sendDeliveryConfirmation(email, { userName, orderId })
    } else if (status === 'cancelled') {
      const cancelData = {
        userName,
        orderId,
        ...(order.notes ? { reason: order.notes } : {}),
      }
      await sendOrderCancelled(email, cancelData)
    } else if (status === 'refunded') {
      await sendRefundConfirmation(email, { userName, orderId })
    }
  } catch (error) {
    console.error('Failed to send status email:', error)
  }
}
