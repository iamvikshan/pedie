import { describe, expect, test } from "bun:test"
import {
  planRepair,
  repairCommands,
  versionsFromFilenames,
  type Version,
} from "./repair"

const v = (version: string, name: string): Version => ({ version, name })

describe("planRepair", () => {
  test("a clean ledger needs nothing", () => {
    const both = [v("1", "a"), v("2", "b")]
    const plan = planRepair(both, both)
    expect(plan.matched).toEqual(["1", "2"])
    expect(plan.revert).toEqual([])
    expect(plan.apply).toEqual([])
    expect(plan.unresolved).toEqual([])
  })

  /** The core MCP case: same name, drifted version. Revert the stamp, keep ours. */
  test("pairs an MCP twin by name", () => {
    const plan = planRepair(
      [v("20260803090000", "offer_siblings")],
      [v("20260803091106", "offer_siblings")],
    )
    expect(plan.pairings).toEqual([
      {
        name: "offer_siblings",
        repo: "20260803090000",
        ledger: "20260803091106",
      },
    ])
    expect(plan.apply).toEqual(["20260803090000"])
    expect(plan.revert).toEqual(["20260803091106"])
    expect(plan.unresolved).toEqual([])
  })

  /** An intermediate MCP fix with no repo file is a fold-away → revert. */
  test("reverts a ledger row that has no repo twin", () => {
    const plan = planRepair(
      [v("20260803090000", "offer_siblings")],
      [
        v("20260803091106", "offer_siblings"),
        v("20260803094640", "offer_siblings_logged"),
      ],
    )
    expect(plan.revert.sort()).toEqual(["20260803091106", "20260803094640"])
    expect(plan.apply).toEqual(["20260803090000"])
  })

  /** A repo file with no ledger row and no twin is UNRESOLVED, never applied. */
  test("leaves an orphan repo file unresolved", () => {
    const plan = planRepair(
      [v("20260801040000", "vw_bag_totals_total_column")],
      [],
    )
    expect(plan.apply).toEqual([])
    expect(plan.unresolved).toEqual([
      v("20260801040000", "vw_bag_totals_total_column"),
    ])
  })

  /** Two ledger rows of the same name cannot be paired by guess → unresolved. */
  test("refuses to pair an ambiguous name", () => {
    const plan = planRepair(
      [v("100", "dup")],
      [v("200", "dup"), v("300", "dup")],
    )
    expect(plan.apply).toEqual([])
    expect(plan.unresolved.map(u => u.version)).toEqual(["100"])
    // Both unpaired ledger rows fall through to revert.
    expect(plan.revert.sort()).toEqual(["200", "300"])
  })

  /**
   * The whole eph reality on 2026-08-05, encoded. 14 matched, four twins
   * paired, seven fold-aways reverted, two genuinely unresolved.
   */
  test("reconciles the real eph divergence", () => {
    const repo = versionsFromFilenames([
      "20260724120000_idempotent_schema_snapshot.sql",
      "20260724130000_harden_order_item_labels.sql",
      "20260724170000_notification_log_outbox.sql",
      "20260724180000_order_item_snapshot_and_resend_cap.sql",
      "20260724200000_fix_pav_visibility_policy.sql",
      "20260725170000_admin_rbac.sql",
      "20260725180000_drop_legacy_admin_guards.sql",
      "20260725190000_drop_profiles_role.sql",
      "20260725200000_rbac_hardening.sql",
      "20260726010000_orders_staff_read.sql",
      "20260726020000_order_items_staff_read.sql",
      "20260726040000_set_order_status.sql",
      "20260726050000_set_order_status_source_guard.sql",
      "20260728035737_get_or_create_bag_structured_return.sql",
      "20260729155328_fix_get_or_create_bag_status_ambiguity.sql",
      "20260801040000_vw_bag_totals_total_column.sql",
      "20260801050000_rename_listing_sku_to_sku.sql",
      "20260803090000_offer_siblings.sql",
      "20260803100000_bag_siblings.sql",
      "20260804051935_sibling_group_cap.sql",
    ])
    const ledger: Version[] = [
      v("20260724120000", "idempotent_schema_snapshot"),
      v("20260724130000", "harden_order_item_labels"),
      v("20260724170000", "notification_log_outbox"),
      v("20260724180000", "order_item_snapshot_and_resend_cap"),
      v("20260724200000", "fix_pav_visibility_policy"),
      v("20260725170000", "admin_rbac"),
      v("20260725180000", "drop_legacy_admin_guards"),
      v("20260725190000", "drop_profiles_role"),
      v("20260725200000", "rbac_hardening"),
      v("20260726010000", "orders_staff_read"),
      v("20260726020000", "order_items_staff_read"),
      v("20260726040000", "set_order_status"),
      v("20260726050000", "set_order_status_source_guard"),
      v("20260728035737", "get_or_create_bag_structured_return"),
      v("20260729171139", "fix_get_or_create_bag_status_ambiguity"),
      v("20260803091106", "offer_siblings"),
      v("20260803092604", "bag_siblings"),
      v("20260803094640", "offer_siblings_logged"),
      v("20260803094650", "bag_siblings_logged"),
      v("20260803095732", "bag_siblings_payment_due"),
      v("20260803102340", "offer_siblings_live_bag"),
      v("20260803105114", "offer_siblings_document_duality"),
      v("20260803111836", "offer_siblings_bag_type_scope"),
      v("20260804052038", "sibling_group_cap"),
      v("20260804052157", "sibling_group_cap_order_item_id"),
    ]

    const plan = planRepair(repo, ledger)

    expect(plan.matched).toHaveLength(14)
    expect(plan.pairings.map(p => p.name).sort()).toEqual([
      "bag_siblings",
      "fix_get_or_create_bag_status_ambiguity",
      "offer_siblings",
      "sibling_group_cap",
    ])
    expect(plan.apply.sort()).toEqual([
      "20260729155328",
      "20260803090000",
      "20260803100000",
      "20260804051935",
    ])
    expect(plan.revert.sort()).toEqual([
      "20260729171139",
      "20260803091106",
      "20260803092604",
      "20260803094640",
      "20260803094650",
      "20260803095732",
      "20260803102340",
      "20260803105114",
      "20260803111836",
      "20260804052038",
      "20260804052157",
    ])
    // The two orphans the spec names, and only those.
    expect(plan.unresolved.map(u => u.name).sort()).toEqual([
      "rename_listing_sku_to_sku",
      "vw_bag_totals_total_column",
    ])
  })
})

describe("repairCommands", () => {
  test("reverts before it applies", () => {
    const cmds = repairCommands({
      matched: [],
      revert: ["200"],
      apply: ["100"],
      pairings: [{ name: "x", repo: "100", ledger: "200" }],
      unresolved: [],
    })
    expect(cmds).toEqual([
      ["migration", "repair", "--status", "reverted", "200"],
      ["migration", "repair", "--status", "applied", "100"],
    ])
  })

  test("nothing to do yields no commands", () => {
    expect(
      repairCommands({
        matched: ["1"],
        revert: [],
        apply: [],
        pairings: [],
        unresolved: [v("9", "orphan")],
      }),
    ).toEqual([])
  })
})
