import { describe, expect, test } from "bun:test"
import {
  CARRIED_MIGRATION_BEGIN,
  CARRIED_MIGRATION_END,
  composeBaseline,
  composePreamble,
  extractCarriedSection,
  findBaselineVersion,
  generateCarriedInserts,
  carryFromMigrations,
  parseSupabaseProjectRef,
  planLedgerCollapse,
  resolveVerifiedProjectRef,
  stageAndVerifyBaseline,
  verifyBaselineDiff,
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

  test("preserves carried non-config SQL across two successive squashes while filtering carried tables and retired refs", () => {
    const sampleMigrationSql = `
      insert into public.collections (title, slug, description, type, placement, display_order, max_items, is_active)
      values ('Save with Pedie', 'save-with-pedie', 'Priced below the market.', 'market_savings'::public.collection_type, 'homepage', 4, 12, true)
      on conflict (slug) do nothing;
    `

    const firstSquash = carryFromMigrations([
      {
        name: "20260805124552_collections_offer_level_membership.sql",
        sql: sampleMigrationSql,
      },
    ])
    expect(firstSquash.block).toContain(CARRIED_MIGRATION_BEGIN)
    expect(firstSquash.block).toContain(CARRIED_MIGRATION_END)
    expect(firstSquash.block).toContain("save-with-pedie")

    const firstBaseline = composeBaseline(
      composePreamble(),
      "CREATE TABLE public.collections (id uuid, slug text, type text);",
      [
        generateCarriedInserts([
          {
            table: "role_permissions",
            rows: [{ role: "ops", permission: "legacy.perm" }],
          },
        ]),
        "",
        firstSquash.block,
      ].join("\n"),
    )

    const secondSquash = carryFromMigrations([
      {
        name: "20260806000000_baseline_schema.sql",
        sql: firstBaseline,
      },
      {
        name: "20260806010000_later_change.sql",
        sql: "update public.offers o set list_price = o.price;",
      },
    ])
    expect(secondSquash.block).toContain("save-with-pedie")
    expect(secondSquash.block).toContain("market_savings")
    expect(secondSquash.block).not.toContain("role_permissions")
    expect(secondSquash.block).not.toMatch(/\b(?:o|off|c|plp|base|g)\.price\b/)
  })

  test("fails loudly when a baseline has malformed carried-section markers", () => {
    expect(() =>
      extractCarriedSection(
        `${CARRIED_MIGRATION_BEGIN}\ninsert into t values (1);`,
        "20260805055626_baseline_schema.sql",
      ),
    ).toThrow("Malformed carried migration section")
  })

  test("classifies every table in the actual baseline schema and skips retired refs in real migrations", async () => {
    const migrationsUrl = new URL("../../supabase/migrations/", import.meta.url)
    const { filename: baselineName } = await findBaselineVersion()
    const baseline = await Bun.file(new URL(baselineName, migrationsUrl)).text()
    expect(unclassifiedTables(tablesFromDdl(baseline))).toEqual([])
    expect(unclassifiedTables(["collection_items"])).toEqual([])

    const sqlNames = [
      ...new Bun.Glob("*.sql").scanSync({ cwd: migrationsUrl.pathname }),
    ].sort()
    const files = await Promise.all(
      sqlNames.map(async name => ({
        name,
        sql: await Bun.file(new URL(name, migrationsUrl)).text(),
      })),
    )
    const carried = carryFromMigrations(files)
    expect(carried.block).toContain("save-with-pedie")
    expect(carried.block).toContain("market_savings")
    expect(carried.block).not.toContain("collection_items")
    expect(carried.block).not.toContain("role_permissions")
    expect(carried.block).not.toMatch(/\b(?:o|off|c|plp|base|g)\.price\b/)
  })
})

describe("parseSupabaseProjectRef & resolveVerifiedProjectRef", () => {
  test("extracts ref from a valid hosted Supabase URL", () => {
    expect(
      parseSupabaseProjectRef("https://pckcmfvqsqwcgfybweos.supabase.co"),
    ).toBe("pckcmfvqsqwcgfybweos")
  })

  test("rejects malformed or local Supabase URLs", () => {
    expect(() => parseSupabaseProjectRef("not-a-url")).toThrow()
    expect(() => parseSupabaseProjectRef("http://127.0.0.1:54321")).toThrow()
    expect(() =>
      parseSupabaseProjectRef("http://pckcmfvqsqwcgfybweos.supabase.co"),
    ).toThrow()
  })

  test("rejects target mismatch between project-ref file and URL", async () => {
    const tmp = Bun.spawnSync(["mktemp", "-d"]).stdout.toString().trim()
    try {
      const refPath = `${tmp}/project-ref`
      await Bun.write(refPath, "aaaaaaaaaaaaaaaaaaaa\n")
      const caught = await resolveVerifiedProjectRef(
        "https://pckcmfvqsqwcgfybweos.supabase.co",
        refPath,
      ).catch((err: unknown) => err)
      expect(caught).toBeInstanceOf(Error)
      expect((caught as Error).message).toContain("Target mismatch")
    } finally {
      Bun.spawnSync(["rm", "-rf", tmp])
    }
  })
})

describe("verifyBaselineDiff", () => {
  test("passes on empty diff output and cleans up scratch dir", async () => {
    let seenWorkdir = ""
    await verifyBaselineDiff({
      filename: "20260806000000_baseline_schema.sql",
      baseline: "CREATE TABLE a ();",
      projectRef: "pckcmfvqsqwcgfybweos",
      runDiff: async ({ workdir, outputPath, projectRef }) => {
        seenWorkdir = workdir
        expect(projectRef).toBe("pckcmfvqsqwcgfybweos")
        expect(
          await Bun.file(
            `${workdir}/supabase/migrations/20260806000000_baseline_schema.sql`,
          ).text(),
        ).toBe("CREATE TABLE a ();")
        await Bun.write(outputPath, "   \n")
        return { exitCode: 0, stderr: "", diffExists: true, diffText: "   \n" }
      },
    })
    expect(seenWorkdir.length).toBeGreaterThan(0)
    expect(await Bun.file(seenWorkdir).exists()).toBe(false)
  })

  test("fails closed on non-empty diff output, missing output file, or non-zero exit and cleans up", async () => {
    for (const result of [
      {
        exitCode: 0,
        stderr: "",
        diffExists: true,
        diffText: "ALTER TABLE public.orders ADD COLUMN x text;",
        expected: "schema drift",
      },
      {
        exitCode: 0,
        stderr: "",
        diffExists: false,
        diffText: "",
        expected: "did not write expected output file",
      },
      {
        exitCode: 1,
        stderr: "Cannot connect to the Docker daemon",
        diffExists: false,
        diffText: "",
        expected: "--skip-verify",
      },
    ]) {
      let seenWorkdir = ""
      const caught = await verifyBaselineDiff({
        filename: "20260806000000_baseline_schema.sql",
        baseline: "CREATE TABLE a ();",
        projectRef: "pckcmfvqsqwcgfybweos",
        runDiff: ({ workdir }) => {
          seenWorkdir = workdir
          return Promise.resolve(result)
        },
      }).catch((err: unknown) => err)

      expect(caught).toBeInstanceOf(Error)
      expect((caught as Error).message).toContain(result.expected)
      expect(await Bun.file(seenWorkdir).exists()).toBe(false)
    }
  })
})

describe("stageAndVerifyBaseline", () => {
  test("publishes baseline atomically and deletes source files when diff verification passes", async () => {
    const tmp = Bun.spawnSync(["mktemp", "-d"]).stdout.toString().trim()
    try {
      const migDir = `${tmp}/supabase/migrations`
      Bun.spawnSync(["mkdir", "-p", migDir])
      const f1 = "CREATE TABLE a ();"
      const f2 = "CREATE TABLE b ();"
      await Bun.write(`${migDir}/20260805000001_init.sql`, f1)
      await Bun.write(`${migDir}/20260805000002_next.sql`, f2)

      const res = await stageAndVerifyBaseline({
        filename: "20260806000000_baseline_schema.sql",
        baseline: "CREATE TABLE a (); CREATE TABLE b ();",
        sourceFiles: [
          { name: "20260805000001_init.sql", sql: f1 },
          { name: "20260805000002_next.sql", sql: f2 },
        ],
        migrationsDir: migDir,
        projectRef: "pckcmfvqsqwcgfybweos",
        isCi: false,
        verifyDiff: () => Promise.resolve(),
      })

      expect(res.deletedCount).toBe(2)
      expect(res.unverified).toBe(false)
      expect(
        [...new Bun.Glob("*.sql").scanSync({ cwd: migDir })].sort(),
      ).toEqual(["20260806000000_baseline_schema.sql"])
    } finally {
      Bun.spawnSync(["rm", "-rf", tmp])
    }
  })

  test("leaves original migrations untouched when diff verification fails", async () => {
    const tmp = Bun.spawnSync(["mktemp", "-d"]).stdout.toString().trim()
    try {
      const migDir = `${tmp}/supabase/migrations`
      Bun.spawnSync(["mkdir", "-p", migDir])
      const f1 = "CREATE TABLE a ();"
      await Bun.write(`${migDir}/20260805000001_init.sql`, f1)

      const caught = await stageAndVerifyBaseline({
        filename: "20260806000000_baseline_schema.sql",
        baseline: "CREATE TABLE a ();",
        sourceFiles: [{ name: "20260805000001_init.sql", sql: f1 }],
        migrationsDir: migDir,
        projectRef: "pckcmfvqsqwcgfybweos",
        isCi: false,
        verifyDiff: () => Promise.reject(new Error("schema drift")),
      }).catch((err: unknown) => err)

      expect(caught).toBeInstanceOf(Error)
      expect((caught as Error).message).toContain("schema drift")
      expect(
        [...new Bun.Glob("*.sql").scanSync({ cwd: migDir })].sort(),
      ).toEqual(["20260805000001_init.sql"])
    } finally {
      Bun.spawnSync(["rm", "-rf", tmp])
    }
  })

  test("aborts without deleting when a new migration appears or source mutates during verification", async () => {
    const tmp = Bun.spawnSync(["mktemp", "-d"]).stdout.toString().trim()
    try {
      const migDir = `${tmp}/supabase/migrations`
      Bun.spawnSync(["mkdir", "-p", migDir])
      const f1 = "CREATE TABLE a ();"
      await Bun.write(`${migDir}/20260805000001_init.sql`, f1)

      const caught = await stageAndVerifyBaseline({
        filename: "20260806000000_baseline_schema.sql",
        baseline: "CREATE TABLE a ();",
        sourceFiles: [{ name: "20260805000001_init.sql", sql: f1 }],
        migrationsDir: migDir,
        projectRef: "pckcmfvqsqwcgfybweos",
        isCi: false,
        verifyDiff: async () => {
          await Bun.write(
            `${migDir}/20260806000001_late.sql`,
            "CREATE TABLE late ();",
          )
        },
      }).catch((err: unknown) => err)

      expect(caught).toBeInstanceOf(Error)
      expect((caught as Error).message).toContain("20260806000001_late.sql")
      expect(
        [...new Bun.Glob("*.sql").scanSync({ cwd: migDir })].sort(),
      ).toEqual(["20260805000001_init.sql", "20260806000001_late.sql"])
    } finally {
      Bun.spawnSync(["rm", "-rf", tmp])
    }
  })

  test("refuses --skip-verify in CI and marks unverified outside CI", async () => {
    const tmp = Bun.spawnSync(["mktemp", "-d"]).stdout.toString().trim()
    try {
      const migDir = `${tmp}/supabase/migrations`
      Bun.spawnSync(["mkdir", "-p", migDir])
      const f1 = "CREATE TABLE a ();"
      await Bun.write(`${migDir}/20260805000001_init.sql`, f1)

      const ciCaught = await stageAndVerifyBaseline({
        filename: "20260806000000_baseline_schema.sql",
        baseline: "CREATE TABLE a ();",
        sourceFiles: [{ name: "20260805000001_init.sql", sql: f1 }],
        migrationsDir: migDir,
        skipVerify: true,
        isCi: true,
      }).catch((err: unknown) => err)
      expect(ciCaught).toBeInstanceOf(Error)
      expect((ciCaught as Error).message).toContain("forbidden in CI")

      const res = await stageAndVerifyBaseline({
        filename: "20260806000000_baseline_schema.sql",
        baseline: "CREATE TABLE a ();",
        sourceFiles: [{ name: "20260805000001_init.sql", sql: f1 }],
        migrationsDir: migDir,
        skipVerify: true,
        isCi: false,
      })
      expect(res.unverified).toBe(true)
      const written = await Bun.file(res.filepath).text()
      expect(written).toContain("UNVERIFIED SNAPSHOT (--skip-verify)")
    } finally {
      Bun.spawnSync(["rm", "-rf", tmp])
    }
  })

  test("reports partial cleanup clearly if a source deletion fails after publish", async () => {
    const tmp = Bun.spawnSync(["mktemp", "-d"]).stdout.toString().trim()
    try {
      const migDir = `${tmp}/supabase/migrations`
      Bun.spawnSync(["mkdir", "-p", migDir])
      const f1 = "CREATE TABLE a ();"
      await Bun.write(`${migDir}/20260805000001_init.sql`, f1)

      const caught = await stageAndVerifyBaseline({
        filename: "20260806000000_baseline_schema.sql",
        baseline: "CREATE TABLE a ();",
        sourceFiles: [{ name: "20260805000001_init.sql", sql: f1 }],
        migrationsDir: migDir,
        projectRef: "pckcmfvqsqwcgfybweos",
        isCi: false,
        verifyDiff: () => Promise.resolve(),
        deleteFile: () => Promise.reject(new Error("permission denied")),
      }).catch((err: unknown) => err)

      expect(caught).toBeInstanceOf(Error)
      expect((caught as Error).message).toContain("Baseline was published")
      expect((caught as Error).message).toContain(
        "cleanup of source migrations failed",
      )
      expect(
        await Bun.file(`${migDir}/20260806000000_baseline_schema.sql`).exists(),
      ).toBe(true)
    } finally {
      Bun.spawnSync(["rm", "-rf", tmp])
    }
  })
})
