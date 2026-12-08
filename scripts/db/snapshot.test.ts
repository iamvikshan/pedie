import { describe, expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import {
  composeBaseline,
  composePreamble,
  findBaselineVersion,
  generateCarriedInserts,
  carryFromMigrations,
  planLedgerCollapse,
  tablesFromDdl,
  unclassifiedTables,
  versionFromFilename,
} from "./snapshot"

describe("composePreamble", () => {
  test("includes the session SET block", () => {
    const p = composePreamble()
    expect(p).toContain("SET statement_timeout = 0;")
    expect(p).toContain("SET client_encoding = 'UTF8';")
  })

  test("creates both required extensions in the extensions schema", () => {
    const p = composePreamble()
    expect(p).toContain(
      'CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA "extensions"',
    )
    expect(p).toContain(
      'CREATE EXTENSION IF NOT EXISTS "pg_trgm" WITH SCHEMA "extensions"',
    )
  })
})

describe("generateCarriedInserts", () => {
  test("generates idempotent INSERTs from row data", () => {
    const result = generateCarriedInserts([
      {
        table: "role_permissions",
        rows: [
          { role: "viewer", permission: "orders.read" },
          { role: "viewer", permission: "units.read" },
        ],
      },
    ])
    expect(result).toContain("INSERT INTO public.role_permissions")
    expect(result).toContain("ON CONFLICT DO NOTHING")
    expect(result).toContain("('viewer', 'orders.read')")
    expect(result).toContain("('viewer', 'units.read')")
  })

  test("handles the carried DML banner", () => {
    const result = generateCarriedInserts([
      { table: "role_landing", rows: [{ role: "owner", path: "/elpida" }] },
    ])
    expect(result).toContain("Carried DML")
    expect(result).toContain("schema-only dump drops")
  })

  test("handles an empty table gracefully", () => {
    const result = generateCarriedInserts([
      { table: "role_permissions", rows: [] },
    ])
    expect(result).toContain("role_permissions: no rows")
    expect(result).not.toContain("INSERT INTO")
  })

  test("escapes single quotes in values", () => {
    const result = generateCarriedInserts([
      { table: "t", rows: [{ name: "it's a test" }] },
    ])
    expect(result).toContain("'it''s a test'")
  })

  test("handles NULL values", () => {
    const result = generateCarriedInserts([
      { table: "t", rows: [{ a: null, b: "x" }] },
    ])
    expect(result).toContain("(NULL, 'x')")
  })

  /**
   * Ground truth: the two RBAC tables have known shapes. This tests that the
   * generator produces valid SQL structure for both simultaneously.
   */
  test("generates both RBAC tables in one call", () => {
    const result = generateCarriedInserts([
      {
        table: "role_permissions",
        rows: [
          { role: "viewer", permission: "orders.read" },
          { role: "ops", permission: "orders.write" },
        ],
      },
      {
        table: "role_landing",
        rows: [
          { role: "owner", path: "/elpida" },
          { role: "ops", path: "/elpida/orders" },
        ],
      },
    ])
    expect(result).toContain("INSERT INTO public.role_permissions")
    expect(result).toContain("INSERT INTO public.role_landing")
    // Two separate ON CONFLICT clauses, one per table.
    const conflicts = result.match(/ON CONFLICT DO NOTHING/g)
    expect(conflicts).toHaveLength(2)
  })
})

describe("composeBaseline", () => {
  test("concatenates preamble, DDL, and carried DML in order", () => {
    const baseline = composeBaseline(
      "-- preamble\n",
      "CREATE TABLE t (id int);\n",
      "INSERT INTO t VALUES (1);",
    )
    const preambleIdx = baseline.indexOf("-- preamble")
    const ddlIdx = baseline.indexOf("CREATE TABLE")
    const dmlIdx = baseline.indexOf("INSERT INTO")
    expect(preambleIdx).toBeLessThan(ddlIdx)
    expect(ddlIdx).toBeLessThan(dmlIdx)
  })

  test("trims trailing whitespace from the DDL body", () => {
    const baseline = composeBaseline("-- p\n", "  DDL  \n\n", "-- dml")
    expect(baseline).not.toContain("DDL  \n\n\n")
  })
})

describe("versionFromFilename", () => {
  test("extracts a 14-digit version", () => {
    expect(versionFromFilename("20260805045000_baseline_schema.sql")).toBe(
      "20260805045000",
    )
  })

  test("throws on a malformed filename", () => {
    expect(() => versionFromFilename("bad.sql")).toThrow()
  })
})

describe("findBaselineVersion", () => {
  test("finds the baseline version from local migration files", async () => {
    const { filename, version } = await findBaselineVersion()
    expect(filename).toContain(".sql")
    expect(version).toMatch(/^\d{14}$/)
  })
})

describe("planLedgerCollapse", () => {
  test("reverts all remote versions except the baseline", () => {
    const ledger = [
      { local: "20260724120000", remote: "20260724120000", time: "" },
      { local: "20260725170000", remote: "20260725170000", time: "" },
      { local: "", remote: "20260803091106", time: "" },
    ]
    const plan = planLedgerCollapse(ledger, "20260805050000")
    expect(plan.revert.sort()).toEqual([
      "20260724120000",
      "20260725170000",
      "20260803091106",
    ])
    expect(plan.apply).toEqual(["20260805050000"])
    expect(plan.commands).toHaveLength(2)
  })

  test("skips apply when the baseline is already in the ledger", () => {
    const ledger = [
      { local: "20260724120000", remote: "20260724120000", time: "" },
      { local: "20260805050000", remote: "20260805050000", time: "" },
    ]
    const plan = planLedgerCollapse(ledger, "20260805050000")
    expect(plan.revert).toEqual(["20260724120000"])
    expect(plan.apply).toEqual([])
    // Only one command: the revert.
    expect(plan.commands).toHaveLength(1)
    expect(plan.commands[0]).toContain("reverted")
  })

  test("handles an empty ledger", () => {
    const plan = planLedgerCollapse([], "20260805050000")
    expect(plan.revert).toEqual([])
    expect(plan.apply).toEqual(["20260805050000"])
    expect(plan.commands).toHaveLength(1)
    expect(plan.commands[0]).toContain("applied")
  })

  test("does nothing when the ledger already holds only the baseline", () => {
    const ledger = [
      { local: "20260805050000", remote: "20260805050000", time: "" },
    ]
    const plan = planLedgerCollapse(ledger, "20260805050000")
    expect(plan.revert).toEqual([])
    expect(plan.apply).toEqual([])
    expect(plan.commands).toEqual([])
  })

  test("ignores entries with empty remote (local-only files)", () => {
    const ledger = [
      { local: "20260724120000", remote: "20260724120000", time: "" },
      { local: "20260801040000", remote: "", time: "" },
    ]
    const plan = planLedgerCollapse(ledger, "20260805050000")
    // Only the version with a non-empty remote gets reverted.
    expect(plan.revert).toEqual(["20260724120000"])
    expect(plan.apply).toEqual(["20260805050000"])
  })

  /**
   * The real eph ledger as observed on 2026-08-05: 25 entries from
   * `migration list --linked`. Every remote version that is not the baseline
   * must be reverted; the baseline (which did not exist yet) must be applied.
   */
  test("collapses the real eph ledger", () => {
    const ledger = [
      { local: "20260724120000", remote: "20260724120000", time: "" },
      { local: "20260724130000", remote: "20260724130000", time: "" },
      { local: "20260724170000", remote: "20260724170000", time: "" },
      { local: "20260724180000", remote: "20260724180000", time: "" },
      { local: "20260724200000", remote: "20260724200000", time: "" },
      { local: "20260725170000", remote: "20260725170000", time: "" },
      { local: "20260725180000", remote: "20260725180000", time: "" },
      { local: "20260725190000", remote: "20260725190000", time: "" },
      { local: "20260725200000", remote: "20260725200000", time: "" },
      { local: "20260726010000", remote: "20260726010000", time: "" },
      { local: "20260726020000", remote: "20260726020000", time: "" },
      { local: "20260726040000", remote: "20260726040000", time: "" },
      { local: "20260726050000", remote: "20260726050000", time: "" },
      { local: "20260728035737", remote: "20260728035737", time: "" },
      { local: "20260729155328", remote: "", time: "" },
      { local: "", remote: "20260729171139", time: "" },
      { local: "20260801040000", remote: "", time: "" },
      { local: "20260801050000", remote: "", time: "" },
      { local: "20260803090000", remote: "", time: "" },
      { local: "", remote: "20260803091106", time: "" },
      { local: "", remote: "20260803092604", time: "" },
      { local: "", remote: "20260803094640", time: "" },
      { local: "", remote: "20260803094650", time: "" },
      { local: "", remote: "20260803095732", time: "" },
      { local: "20260803100000", remote: "", time: "" },
      { local: "", remote: "20260803102340", time: "" },
      { local: "", remote: "20260803105114", time: "" },
      { local: "", remote: "20260803111836", time: "" },
      { local: "20260804051935", remote: "", time: "" },
      { local: "", remote: "20260804052038", time: "" },
      { local: "", remote: "20260804052157", time: "" },
    ]
    const baselineVersion = "20260805055000"
    const plan = planLedgerCollapse(ledger, baselineVersion)

    // 25 non-empty remote entries, all reverted.
    expect(plan.revert).toHaveLength(25)
    expect(plan.apply).toEqual([baselineVersion])
    // Revert command + apply command.
    expect(plan.commands).toHaveLength(2)
    // Every command targets --linked.
    for (const cmd of plan.commands) {
      expect(cmd).toContain("--linked")
    }
  })
})

describe("unclassifiedTables", () => {
  /**
   * Ensures any new or unclassified data table is surfaced explicitly rather
   * than silently omitted from baseline snapshots.
   */
  test("flags a data table that is neither carried nor transient", () => {
    expect(
      unclassifiedTables(
        ["role_permissions", "collection_offers", "offers"],
        ["role_permissions"],
        ["offers"],
      ),
    ).toEqual(["collection_offers"])
  })

  test("a fully classified schema yields nothing", () => {
    expect(unclassifiedTables(["a", "b"], ["a"], ["b"])).toEqual([])
  })

  /**
   * Mutation guard: with the real lists, `collection_offers` must be KNOWN.
   * Removing it from TRANSIENT_TABLES causes this test to fail.
   */
  test("collection_offers is classified by the real lists", () => {
    expect(unclassifiedTables(["collection_offers"])).toEqual([])
  })

  test("an unknown new table is surfaced by the real lists", () => {
    expect(unclassifiedTables(["wishlists"])).toEqual(["wishlists"])
  })
})

describe("tablesFromDdl", () => {
  test("reads public tables out of a dump, quoted or not", () => {
    const ddl = `
      CREATE TABLE "public"."offers" ("id" uuid);
      CREATE TABLE IF NOT EXISTS public.collection_offers (collection_id uuid);
      CREATE TABLE "public"."orders" ("id" uuid);
      CREATE INDEX ON public.offers (id);
    `
    expect(tablesFromDdl(ddl)).toEqual([
      "collection_offers",
      "offers",
      "orders",
    ])
  })

  /** The whole point: a table nobody classified must reach unclassifiedTables. */
  test("a newly added table surfaces as unclassified", () => {
    const ddl = `CREATE TABLE "public"."wishlists" ("id" uuid);`
    expect(unclassifiedTables(tablesFromDdl(ddl))).toEqual(["wishlists"])
  })
})

describe("carryFromMigrations", () => {
  test("carries DML and DO blocks across several migrations", () => {
    const out = carryFromMigrations([
      {
        name: "a.sql",
        sql: "insert into t (a) values (1) on conflict do nothing;",
      },
      { name: "b.sql", sql: "do $$ begin raise notice 'ok'; end $$;" },
    ])
    expect(out.count).toBe(2)
    expect(out.block).toContain("raise notice")
    expect(out.needsReview).toEqual([])
  })

  test("says so plainly when there is nothing to carry", () => {
    const out = carryFromMigrations([
      { name: "a.sql", sql: "create view v as select 1;" },
    ])
    expect(out.count).toBe(0)
    expect(out.block).toContain("No top-level DML")
  })

  test("excludes baseline files, carried tables, and retired object references", () => {
    const out = carryFromMigrations([
      {
        name: "20260805055626_baseline_schema.sql",
        sql: "insert into public.role_permissions values ('ops', 'legacy.perm');",
      },
      {
        name: "20260805100000_rbac.sql",
        sql: "insert into public.role_permissions values ('ops', 'old.perm');",
      },
      {
        name: "20260805110000_old_col.sql",
        sql: "insert into public.collection_items select * from offers;",
      },
      {
        name: "20260805120000_old_price.sql",
        sql: "update public.offers o set list_price = o.price;",
      },
    ])
    expect(out.count).toBe(0)
  })

  test("classifies every table in the actual baseline schema and skips retired refs in real migrations", () => {
    const migrationsDir = join(
      import.meta.dir,
      "..",
      "..",
      "supabase",
      "migrations",
    )
    const baseline = readFileSync(
      join(migrationsDir, "20260805055626_baseline_schema.sql"),
      "utf8",
    )
    expect(unclassifiedTables(tablesFromDdl(baseline))).toEqual([])
    expect(unclassifiedTables(["collection_items"])).toEqual([])

    const files = readdirSync(migrationsDir)
      .filter(f => f.endsWith(".sql"))
      .sort()
      .map(name => ({
        name,
        sql: readFileSync(join(migrationsDir, name), "utf8"),
      }))
    const carried = carryFromMigrations(files)
    expect(carried.block).not.toContain("collection_items")
    expect(carried.block).not.toContain("role_permissions")
    expect(carried.block).not.toMatch(/\b(?:o|off|c|plp|base|g)\.price\b/)
  })
})
