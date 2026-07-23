import { describe, expect, test } from "bun:test"

const migration = await Bun.file(
  `${import.meta.dir}/20260723070000_payment_identity_and_guest_claims.sql`,
).text()
const finalization = await Bun.file(
  `${import.meta.dir}/20260723073000_finalize_payment_identity_security.sql`,
).text()

describe("payment identity and guest claims migration", () => {
  test("replaces the bag-only merge RPC with an authenticated claim RPC", () => {
    expect(migration).toContain(
      "DROP FUNCTION IF EXISTS public.merge_guest_order(uuid, text)",
    )
    expect(migration).toContain(
      "CREATE OR REPLACE FUNCTION public.claim_guest_orders",
    )
    expect(migration).toContain("p_user_id IS DISTINCT FROM auth.uid()")
    expect(migration).toContain("WHERE sid = p_session_id")
    expect(migration).not.toContain(
      "WHERE sid = p_session_id AND status = 'bag'::public.order_status",
    )
  })

  test("preserves the guest bag and resolves collisions without incrementing units", () => {
    expect(migration).toContain("SELECT v_guest_order.id, offer_id, quantity")
    expect(migration).toContain("ON CONFLICT (order_id, offer_id) DO NOTHING")
    expect(migration).toContain(
      "DELETE FROM public.orders WHERE id = v_auth_bag_id",
    )
    expect(migration).toContain("SET user_id = p_user_id")
  })

  test("requires the matching sid for guest receipt access", () => {
    expect(migration).toContain(
      "DROP FUNCTION IF EXISTS public.get_order_receipt_json(uuid)",
    )
    expect(migration).toContain("o.sid = p_session_id")
    expect(migration).not.toContain(
      "o.user_id IS NULL OR o.user_id = auth.uid()",
    )
  })

  test("uses current order columns in the final receipt definition", () => {
    expect(finalization).toContain("'discount_value', o.discount_amount")
    expect(finalization).toContain("'subtotal', o.subtotal_amount")
    expect(finalization).toContain("'shipping_cost', o.shipping_amount")
    expect(finalization).toContain("'total_due', o.total_amount")
    expect(finalization).toContain("'order_quantity', oi.quantity")
    expect(finalization).not.toContain("o.discount_value")
    expect(finalization).not.toContain("oi.order_quantity")
    expect(finalization).toContain(
      "REVOKE EXECUTE ON FUNCTION public.claim_guest_orders(uuid, text) FROM service_role",
    )
  })

  test("keeps account-existence checks service-role only", () => {
    expect(migration).toContain(
      "GRANT EXECUTE ON FUNCTION public.email_has_account(text) TO service_role",
    )
    expect(migration).not.toContain(
      "GRANT EXECUTE ON FUNCTION public.email_has_account(text) TO anon",
    )
  })
})
