import { describe, expect, test } from "bun:test"

const migration = await Bun.file(
  `${import.meta.dir}/20261204171652_payment_hardening.sql`,
).text()

describe("payment hardening migration", () => {
  test("complete_payment_attempt tolerates a callback arriving before the gateway id", () => {
    expect(migration).toContain(
      "IF v_status = 'succeeded'::public.payment_attempt_status THEN",
    )
    expect(migration).toContain("complete_payment_attempt noop")
  })

  test("claim_payment_outbox reclaims processing rows whose lease expired", () => {
    expect(migration).toContain(
      "po.status IN ('pending'::public.outbox_status, 'processing'::public.outbox_status)",
    )
    expect(migration).toContain("next_attempt_at = now() + v_lease")
  })
})
