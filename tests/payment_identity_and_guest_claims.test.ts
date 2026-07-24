import { describe, expect, test } from "bun:test"

const snapshot = await Bun.file(
  `${import.meta.dir}/../supabase/migrations/20260724120000_idempotent_schema_snapshot.sql`,
).text()

describe("payment identity and guest claims schema snapshot", () => {
  test("defines claim_guest_orders RPC with authorization check", () => {
    expect(snapshot).toContain("claim_guest_orders")
    expect(snapshot).toContain("p_user_id IS DISTINCT FROM auth.uid()")
    expect(snapshot).toContain("WHERE sid = p_session_id")
  })

  test("preserves guest order resolution logic", () => {
    expect(snapshot).toContain("SELECT v_guest_order.id, offer_id, quantity")
    expect(snapshot).toContain("ON CONFLICT (order_id, offer_id) DO NOTHING")
    expect(snapshot).toContain(
      "DELETE FROM public.orders WHERE id = v_auth_bag_id",
    )
  })

  test("defines order receipt view and email_has_account function", () => {
    expect(snapshot).toContain("vw_order_receipts")
    expect(snapshot).toContain("email_has_account")
  })
})
