import { describe, expect, test } from "bun:test"
import { tmpdir } from "node:os"
import { collectTopLevelDml } from "./carry"
import { resolve } from "node:path"
import {
  CARRIED_MIGRATION_BEGIN,
  CARRIED_MIGRATION_END,
  composeBaseline,
  composePreamble,
  extractCarriedSection,
  findBaselineVersion,
  generateCarriedInserts,
  carryFromMigrations,
  assertCleanDbDiffResult,
  buildConfirmApproval,
  stripCarriedStatement,
  stripSqlCommentsAndLiterals,
  isCiEnv,
  parseRemoteLedgerJson,
  parseSnapshotCliArgs,
  parseSupabaseProjectRef,
  planLedgerCollapse,
  repairRemoteLedger,
  resolveVerifiedProjectRef,
  runCli,
  runRepairOnly,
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
    const plan = planLedgerCollapse(
      ledger,
      "20260805050000",
      "pckcmfvqsqwcgfybweos",
    )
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
    const plan = planLedgerCollapse(
      ledger,
      "20260805050000",
      "pckcmfvqsqwcgfybweos",
    )
    expect(plan.revert).toEqual(["20260724120000"])
    expect(plan.apply).toEqual([])
    // Only one command: the revert.
    expect(plan.commands).toHaveLength(1)
    expect(plan.commands[0]).toContain("reverted")
  })

  test("handles an empty ledger", () => {
    const plan = planLedgerCollapse(
      [],
      "20260805050000",
      "pckcmfvqsqwcgfybweos",
    )
    expect(plan.revert).toEqual([])
    expect(plan.apply).toEqual(["20260805050000"])
    expect(plan.commands).toHaveLength(1)
    expect(plan.commands[0]).toContain("applied")
  })

  test("does nothing when the ledger already holds only the baseline", () => {
    const ledger = [
      { local: "20260805050000", remote: "20260805050000", time: "" },
    ]
    const plan = planLedgerCollapse(
      ledger,
      "20260805050000",
      "pckcmfvqsqwcgfybweos",
    )
    expect(plan.revert).toEqual([])
    expect(plan.apply).toEqual([])
    expect(plan.commands).toEqual([])
  })

  test("ignores entries with empty remote (local-only files)", () => {
    const ledger = [
      { local: "20260724120000", remote: "20260724120000", time: "" },
      { local: "20260801040000", remote: "", time: "" },
    ]
    const plan = planLedgerCollapse(
      ledger,
      "20260805050000",
      "pckcmfvqsqwcgfybweos",
    )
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
    const projectRef = "pckcmfvqsqwcgfybweos"
    const plan = planLedgerCollapse(ledger, baselineVersion, projectRef)

    // 25 non-empty remote entries, all reverted.
    expect(plan.revert).toHaveLength(25)
    expect(plan.apply).toEqual([baselineVersion])
    // Revert command + apply command.
    expect(plan.commands).toHaveLength(2)
    // Every command targets the explicit --remote=<projectRef> with --yes.
    for (const cmd of plan.commands) {
      expect(cmd).toContain(`--remote=${projectRef}`)
      expect(cmd).toContain("--yes")
      expect(cmd).not.toContain("--linked")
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

  test("payment hardening tables are classified by the real lists", () => {
    expect(
      unclassifiedTables([
        "payment_attempts",
        "payment_outbox",
        "unmatched_mpesa_callbacks",
      ]),
    ).toEqual([])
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
    const strippedCarried = collectTopLevelDml(carried.block)
      .statements.map(stripCarriedStatement)
      .join("\n")
    expect(strippedCarried).not.toMatch(/\b(?:o|off|c|plp|base|g)\.price\b/)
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
    const tmp = Bun.spawnSync([
      "mktemp",
      "-d",
      `${resolve(tmpdir())}/pedie-snapshot-diff.XXXXXX`,
    ])
      .stdout.toString()
      .trim()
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

  test("runRepairOnly enforces target-identity check before repairing", async () => {
    const caught = await runRepairOnly(true, {
      loadSupabaseUrlFn: () => "https://pckcmfvqsqwcgfybweos.supabase.co",
      verifyRefFn: () =>
        Promise.reject(new Error("Target mismatch: project-ref vs URL")),
    }).catch((err: unknown) => err)
    expect(caught).toBeInstanceOf(Error)
    expect((caught as Error).message).toContain("Target mismatch")
  })
})

describe("assertCleanDbDiffResult & verifyBaselineDiff", () => {
  test("passes on ANSI-wrapped No schema changes found notice and strips CR/LF", () => {
    expect(() => {
      assertCleanDbDiffResult(
        {
          exitCode: 0,
          stdout:
            "\x1b[32mConnecting to remote database...\x1b[0m\r\n" +
            "WARN: auth.email.enable_signup is deprecated\n" +
            "\x1b[1mNo schema changes found.\x1b[0m\r\n",
          stderr: "",
        },
        "pckcmfvqsqwcgfybweos",
      )
    }).not.toThrow()
  })

  test("fails closed on empty stdout without notice, stderr error, SQL drift, WARN inside SQL, or non-zero exit", () => {
    expect(() => {
      assertCleanDbDiffResult(
        { exitCode: 0, stdout: "   \n", stderr: "" },
        "pckcmfvqsqwcgfybweos",
      )
    }).toThrow("No schema changes found")

    expect(() => {
      assertCleanDbDiffResult(
        {
          exitCode: 0,
          stdout: "No schema changes found.",
          stderr: "ERROR: bad",
        },
        "pckcmfvqsqwcgfybweos",
      )
    }).toThrow("error on stderr")

    expect(() => {
      assertCleanDbDiffResult(
        {
          exitCode: 0,
          stdout:
            "ALTER TABLE public.orders ADD COLUMN x text;\nWARN: trailing",
          stderr: "",
        },
        "pckcmfvqsqwcgfybweos",
      )
    }).toThrow("schema drift")

    expect(() => {
      assertCleanDbDiffResult(
        {
          exitCode: 1,
          stdout: "",
          stderr: "Cannot connect to the Docker daemon",
        },
        "pckcmfvqsqwcgfybweos",
      )
    }).toThrow("--skip-verify")
  })

  test("passes on clean diff and cleans up scratch dir", async () => {
    let seenWorkdir = ""
    await verifyBaselineDiff({
      filename: "20260806000000_baseline_schema.sql",
      baseline: "CREATE TABLE a ();",
      projectRef: "pckcmfvqsqwcgfybweos",
      runDiff: async ({ workdir, projectRef }) => {
        seenWorkdir = workdir
        expect(projectRef).toBe("pckcmfvqsqwcgfybweos")
        expect(
          await Bun.file(
            `${workdir}/supabase/migrations/20260806000000_baseline_schema.sql`,
          ).text(),
        ).toBe("CREATE TABLE a ();")
        return {
          exitCode: 0,
          stdout: "No schema changes found.\n",
          stderr: "",
        }
      },
    })
    expect(seenWorkdir.length).toBeGreaterThan(0)
    expect(await Bun.file(seenWorkdir).exists()).toBe(false)
  })

  test("fails fast on mkdir failure and warns on rm -rf failure without masking primary error", async () => {
    const mkdirCaught = await verifyBaselineDiff({
      filename: "20260806000000_baseline_schema.sql",
      baseline: "CREATE TABLE a ();",
      projectRef: "pckcmfvqsqwcgfybweos",
      runShell: argv => {
        if (argv[0] === "mktemp") {
          return {
            exitCode: 0,
            stdout: `${resolve(tmpdir())}/pedie-snapshot-diff.test01\n`,
            stderr: "",
          }
        }
        if (argv[0] === "mkdir") {
          return { exitCode: 1, stdout: "", stderr: "mkdir failed" }
        }
        return { exitCode: 0, stdout: "", stderr: "" }
      },
    }).catch((err: unknown) => err)
    expect(mkdirCaught).toBeInstanceOf(Error)
    expect((mkdirCaught as Error).message).toContain("mkdir failed")

    const warns: string[] = []
    const origWarn = console.warn
    console.warn = (...args: unknown[]) => {
      warns.push(args.map(String).join(" "))
    }
    try {
      const tmp = Bun.spawnSync([
        "mktemp",
        "-d",
        `${resolve(tmpdir())}/pedie-snapshot-diff.XXXXXX`,
      ])
        .stdout.toString()
        .trim()
      const rmCaught = await verifyBaselineDiff({
        filename: "20260806000000_baseline_schema.sql",
        baseline: "CREATE TABLE a ();",
        projectRef: "pckcmfvqsqwcgfybweos",
        runShell: argv => {
          if (argv[0] === "mktemp") {
            return { exitCode: 0, stdout: `${tmp}\n`, stderr: "" }
          }
          if (argv[0] === "rm") {
            return { exitCode: 1, stdout: "", stderr: "rm permission denied" }
          }
          const proc = Bun.spawnSync(argv)
          return {
            exitCode: proc.exitCode,
            stdout: proc.stdout.toString(),
            stderr: proc.stderr.toString(),
          }
        },
        runDiff: () => Promise.reject(new Error("primary diff error")),
      }).catch((err: unknown) => err)

      expect(rmCaught).toBeInstanceOf(Error)
      expect((rmCaught as Error).message).toContain("primary diff error")
      expect(
        warns.some(w => w.includes(tmp) && w.includes("rm permission denied")),
      ).toBe(true)
      Bun.spawnSync(["rm", "-rf", tmp])
    } finally {
      console.warn = origWarn
    }
  })
})

describe("stageAndVerifyBaseline", () => {
  test("publishes baseline atomically, deletes sources, and refuses overwriting an existing baseline", async () => {
    const tmp = Bun.spawnSync([
      "mktemp",
      "-d",
      `${resolve(tmpdir())}/pedie-snapshot-diff.XXXXXX`,
    ])
      .stdout.toString()
      .trim()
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
        yes: true,
        verifyDiff: () => Promise.resolve(),
      })

      expect(res.deletedCount).toBe(2)
      expect(res.unverified).toBe(false)
      expect(
        [...new Bun.Glob("*.sql").scanSync({ cwd: migDir })].sort(),
      ).toEqual(["20260806000000_baseline_schema.sql"])

      // Same-filename collision must refuse to overwrite.
      const collisionCaught = await stageAndVerifyBaseline({
        filename: "20260806000000_baseline_schema.sql",
        baseline: "CREATE TABLE overwritten ();",
        sourceFiles: [],
        migrationsDir: migDir,
        projectRef: "pckcmfvqsqwcgfybweos",
        isCi: false,
        yes: true,
        verifyDiff: () => Promise.resolve(),
      }).catch((err: unknown) => err)
      expect(collisionCaught).toBeInstanceOf(Error)
      expect((collisionCaught as Error).message).toContain(
        "Refusing to overwrite",
      )
      expect(
        await Bun.file(`${migDir}/20260806000000_baseline_schema.sql`).text(),
      ).toBe("CREATE TABLE a (); CREATE TABLE b ();")
    } finally {
      Bun.spawnSync(["rm", "-rf", tmp])
    }
  })

  test("aborts without publishing or deleting on diff failure, new file, changed source, or disappeared source", async () => {
    const tmp = Bun.spawnSync([
      "mktemp",
      "-d",
      `${resolve(tmpdir())}/pedie-snapshot-diff.XXXXXX`,
    ])
      .stdout.toString()
      .trim()
    try {
      const migDir = `${tmp}/supabase/migrations`
      Bun.spawnSync(["mkdir", "-p", migDir])
      const f1 = "CREATE TABLE a ();"
      await Bun.write(`${migDir}/20260805000001_init.sql`, f1)

      // 1) changed source
      const changedErr = await stageAndVerifyBaseline({
        filename: "20260806000000_baseline_schema.sql",
        baseline: f1,
        sourceFiles: [{ name: "20260805000001_init.sql", sql: f1 }],
        migrationsDir: migDir,
        projectRef: "pckcmfvqsqwcgfybweos",
        isCi: false,
        yes: true,
        verifyDiff: async () => {
          await Bun.write(
            `${migDir}/20260805000001_init.sql`,
            "CREATE TABLE mutated ();",
          )
        },
      }).catch((err: unknown) => err)
      expect((changedErr as Error).message).toContain(
        "changed during verification",
      )

      // 2) disappeared source
      await Bun.write(`${migDir}/20260805000001_init.sql`, f1)
      const goneErr = await stageAndVerifyBaseline({
        filename: "20260806000000_baseline_schema.sql",
        baseline: f1,
        sourceFiles: [{ name: "20260805000001_init.sql", sql: f1 }],
        migrationsDir: migDir,
        projectRef: "pckcmfvqsqwcgfybweos",
        isCi: false,
        yes: true,
        verifyDiff: async () => {
          await Bun.file(`${migDir}/20260805000001_init.sql`).delete()
        },
      }).catch((err: unknown) => err)
      expect((goneErr as Error).message).toContain(
        "disappeared during verification",
      )

      // 3) new file added
      await Bun.write(`${migDir}/20260805000001_init.sql`, f1)
      const addedErr = await stageAndVerifyBaseline({
        filename: "20260806000000_baseline_schema.sql",
        baseline: f1,
        sourceFiles: [{ name: "20260805000001_init.sql", sql: f1 }],
        migrationsDir: migDir,
        projectRef: "pckcmfvqsqwcgfybweos",
        isCi: false,
        yes: true,
        verifyDiff: async () => {
          await Bun.write(
            `${migDir}/20260806000001_late.sql`,
            "CREATE TABLE late ();",
          )
        },
      }).catch((err: unknown) => err)
      expect((addedErr as Error).message).toContain("20260806000001_late.sql")
      expect(
        await Bun.file(`${migDir}/20260806000000_baseline_schema.sql`).exists(),
      ).toBe(false)
    } finally {
      Bun.spawnSync(["rm", "-rf", tmp])
    }
  })

  test("--skip-verify writes draft to .temp without touching migrations, and refuses CI=true", async () => {
    const tmp = Bun.spawnSync([
      "mktemp",
      "-d",
      `${resolve(tmpdir())}/pedie-snapshot-diff.XXXXXX`,
    ])
      .stdout.toString()
      .trim()
    try {
      const migDir = `${tmp}/supabase/migrations`
      const tempDir = `${tmp}/supabase/.temp`
      Bun.spawnSync(["mkdir", "-p", migDir, tempDir])
      const f1 = "CREATE TABLE a ();"
      await Bun.write(`${migDir}/20260805000001_init.sql`, f1)
      await Bun.write(`${tempDir}/project-ref`, "pckcmfvqsqwcgfybweos\n")

      const ciCaught = await stageAndVerifyBaseline({
        filename: "20260806000000_baseline_schema.sql",
        baseline: f1,
        sourceFiles: [{ name: "20260805000001_init.sql", sql: f1 }],
        migrationsDir: migDir,
        tempDir,
        skipVerify: true,
        isCi: true,
      }).catch((err: unknown) => err)
      expect((ciCaught as Error).message).toContain("forbidden in CI")

      const res = await stageAndVerifyBaseline({
        filename: "20260806000000_baseline_schema.sql",
        baseline: f1,
        sourceFiles: [{ name: "20260805000001_init.sql", sql: f1 }],
        migrationsDir: migDir,
        tempDir,
        skipVerify: true,
        isCi: false,
      })
      expect(res.unverified).toBe(true)
      expect(res.deletedCount).toBe(0)
      expect(res.filepath).toBe(`${tempDir}/unverified_baseline_schema.sql`)
      expect(await Bun.file(res.filepath).text()).toContain(
        "UNVERIFIED SNAPSHOT (--skip-verify)",
      )
      expect(await Bun.file(`${tempDir}/project-ref`).text()).toBe(
        "pckcmfvqsqwcgfybweos\n",
      )
      expect(
        [...new Bun.Glob("*.sql").scanSync({ cwd: migDir })].sort(),
      ).toEqual(["20260805000001_init.sql"])
    } finally {
      Bun.spawnSync(["rm", "-rf", tmp])
    }
  })

  test("warns on temp cleanup failure after mv/write error and reports partial cleanup across 3 source files", async () => {
    const tmp = Bun.spawnSync([
      "mktemp",
      "-d",
      `${resolve(tmpdir())}/pedie-snapshot-diff.XXXXXX`,
    ])
      .stdout.toString()
      .trim()
    const warns: string[] = []
    const origWarn = console.warn
    console.warn = (...args: unknown[]) => {
      warns.push(args.map(String).join(" "))
    }
    try {
      const migDir = `${tmp}/supabase/migrations`
      Bun.spawnSync(["mkdir", "-p", migDir])
      const f1 = "CREATE TABLE a ();"
      const f2 = "CREATE TABLE b ();"
      const f3 = "CREATE TABLE c ();"
      await Bun.write(`${migDir}/20260805000001_one.sql`, f1)
      await Bun.write(`${migDir}/20260805000002_two.sql`, f2)
      await Bun.write(`${migDir}/20260805000003_three.sql`, f3)

      // 1) mv failure + tmp cleanup failure warns without masking mv error
      const mvErr = await stageAndVerifyBaseline({
        filename: "20260806000000_baseline_schema.sql",
        baseline: "CREATE TABLE all ();",
        sourceFiles: [
          { name: "20260805000001_one.sql", sql: f1 },
          { name: "20260805000002_two.sql", sql: f2 },
          { name: "20260805000003_three.sql", sql: f3 },
        ],
        migrationsDir: migDir,
        projectRef: "pckcmfvqsqwcgfybweos",
        isCi: false,
        yes: true,
        verifyDiff: () => Promise.resolve(),
        runShell: argv =>
          argv[0] === "mv"
            ? { exitCode: 1, stdout: "", stderr: "mv denied" }
            : defaultShellOrOk(argv),
        deleteFile: () => Promise.reject(new Error("unlink denied")),
      }).catch((err: unknown) => err)
      expect((mvErr as Error).message).toContain("mv exit 1")
      expect(warns.some(w => w.includes("unlink denied"))).toBe(true)
      await Bun.file(
        `${migDir}/.20260806000000_baseline_schema.sql.tmp`,
      ).delete()

      // 2) 3-file partial cleanup: file 1 deleted, file 2 fails, file 3 remains
      const partialErr = await stageAndVerifyBaseline({
        filename: "20260806000000_baseline_schema.sql",
        baseline: "CREATE TABLE all ();",
        sourceFiles: [
          { name: "20260805000001_one.sql", sql: f1 },
          { name: "20260805000002_two.sql", sql: f2 },
          { name: "20260805000003_three.sql", sql: f3 },
        ],
        migrationsDir: migDir,
        projectRef: "pckcmfvqsqwcgfybweos",
        isCi: false,
        yes: true,
        verifyDiff: () => Promise.resolve(),
        deleteFile: async path => {
          if (path.endsWith("20260805000002_two.sql")) {
            throw new Error("permission denied")
          }
          await Bun.file(path).delete()
        },
      }).catch((err: unknown) => err)

      const msg = (partialErr as Error).message
      expect(msg).toContain("Baseline was published")
      expect(msg).toContain("Deleted (1): [20260805000001_one.sql]")
      expect(msg).toContain(
        "Remaining (2): [20260805000002_two.sql, 20260805000003_three.sql]",
      )
      expect(
        [...new Bun.Glob("*.sql").scanSync({ cwd: migDir })].sort(),
      ).toEqual([
        "20260805000002_two.sql",
        "20260805000003_three.sql",
        "20260806000000_baseline_schema.sql",
      ])
    } finally {
      console.warn = origWarn
      Bun.spawnSync(["rm", "-rf", tmp])
    }
  })

  test("repairRemoteLedger executes revert then apply and surfaces partial failure cleanly", async () => {
    const calls: string[][] = []
    const caught = await repairRemoteLedger({
      baselineVersion: "20260806000000",
      dryRun: false,
      projectRef: "pckcmfvqsqwcgfybweos",
      yes: true,
      fetchLedger: () =>
        Promise.resolve([{ local: "", remote: "20260805000001", time: "" }]),
      execRepair: argv => {
        calls.push(argv)
        if (argv.includes("applied")) {
          return Promise.reject(new Error("remote apply failed"))
        }
        return Promise.resolve()
      },
    }).catch((err: unknown) => err)

    expect(calls).toHaveLength(2)
    expect(calls[0]).toContain("--remote=pckcmfvqsqwcgfybweos")
    expect(calls[0]).toContain("--yes")
    expect(calls[0]).not.toContain("--linked")
    expect(calls[0]).toContain("reverted")
    expect(calls[1]).toContain("--remote=pckcmfvqsqwcgfybweos")
    expect(calls[1]).toContain("--yes")
    expect(calls[1]).toContain("applied")
    expect((caught as Error).message).toContain("remote apply failed")
  })
})

describe("parseSnapshotCliArgs & runCli safety guards", () => {
  test("isCiEnv distinguishes CI=true from CI=false and CI=0", () => {
    expect(isCiEnv({})).toBe(false)
    expect(isCiEnv({ CI: "" })).toBe(false)
    expect(isCiEnv({ CI: "false" })).toBe(false)
    expect(isCiEnv({ CI: "FALSE" })).toBe(false)
    expect(isCiEnv({ CI: "0" })).toBe(false)
    expect(isCiEnv({ CI: "true" })).toBe(true)
    expect(isCiEnv({ CI: "1" })).toBe(true)
  })

  test("runCli rejects unknown flags before any dump or ledger calls", async () => {
    let called = false
    const err = await runCli(["--skip-verfy"], {
      env: {},
      loadEnvFn: () => {
        called = true
        return {
          supabaseUrl: "https://pckcmfvqsqwcgfybweos.supabase.co",
          serviceRoleKey: "secret",
        }
      },
      dumpSchemaFn: () => {
        called = true
        return Promise.resolve("")
      },
      fetchLedgerFn: () => {
        called = true
        return Promise.resolve([])
      },
    }).catch((e: unknown) => e)
    expect((err as Error).message).toContain(
      "Unknown CLI argument(s): --skip-verfy",
    )
    expect(called).toBe(false)
  })

  test("runCli rejects --skip-verify combined with --repair-only or --apply (including dry-run)", async () => {
    for (const args of [
      ["--repair-only", "--skip-verify"],
      ["--apply", "--skip-verify"],
      ["--repair-only", "--skip-verify", "--dry-run"],
      ["--apply", "--skip-verify", "--dry-run"],
    ]) {
      let called = false
      const err = await runCli(args, {
        env: {},
        loadEnvFn: () => {
          called = true
          return {
            supabaseUrl: "https://pckcmfvqsqwcgfybweos.supabase.co",
            serviceRoleKey: "secret",
          }
        },
        fetchLedgerFn: () => {
          called = true
          return Promise.resolve([])
        },
        execRepairFn: () => {
          called = true
          return Promise.resolve()
        },
      }).catch((e: unknown) => e)
      expect((err as Error).message).toContain(
        "Cannot combine --skip-verify with --repair-only or --apply",
      )
      expect(called).toBe(false)
    }
  })

  test("runCli enforces CI=true on --skip-verify at CLI boundary while allowing CI=false", async () => {
    let called = false
    const err = await runCli(["--skip-verify"], {
      env: { CI: "true" },
      dumpSchemaFn: () => {
        called = true
        return Promise.resolve("")
      },
    }).catch((e: unknown) => e)
    expect((err as Error).message).toContain("--skip-verify is forbidden in CI")
    expect(called).toBe(false)

    const parsedFalse = parseSnapshotCliArgs(["--skip-verify"], { CI: "false" })
    expect(parsedFalse.skipVerify).toBe(true)
    expect(parsedFalse.isCi).toBe(false)
  })

  test("runCli propagates verified projectRef to dump, ledger list, and repair commands even when SUPABASE_PROJECT_ID differs", async () => {
    const prevProjectId = process.env.SUPABASE_PROJECT_ID
    process.env.SUPABASE_PROJECT_ID = "ufrjlhenaolisyyyiuwa"
    const verifiedRef = "pckcmfvqsqwcgfybweos"
    const seenDumpRefs: string[] = []
    const seenLedgerRefs: string[] = []
    const seenRepairArgvs: string[][] = []

    try {
      await runCli(["--yes"], {
        env: {},
        loadEnvFn: () => ({
          supabaseUrl: `https://${verifiedRef}.supabase.co`,
          serviceRoleKey: "secret",
        }),
        verifyRefFn: () => Promise.resolve(verifiedRef),
        dumpSchemaFn: ref => {
          seenDumpRefs.push(ref)
          return Promise.resolve(
            "CREATE TABLE public.role_permissions (id text);",
          )
        },
        fetchConfigTableFn: () => Promise.resolve([]),
        listMigrationFilesFn: () =>
          Promise.resolve(["20260805000001_init.sql"]),
        readMigrationFileFn: () => Promise.resolve("-- init"),
        stageAndVerifyFn: opts =>
          Promise.resolve({
            filepath: `${opts.migrationsDir ?? "supabase/migrations"}/${opts.filename}`,
            deletedCount: 1,
            unverified: false,
          }),
        fetchLedgerFn: ref => {
          seenLedgerRefs.push(ref)
          return Promise.resolve([
            { local: "", remote: "20260805000001", time: "" },
          ])
        },
        execRepairFn: argv => {
          seenRepairArgvs.push(argv)
          return Promise.resolve()
        },
      })

      expect(seenDumpRefs).toEqual([verifiedRef])
      expect(seenLedgerRefs).toEqual([verifiedRef])
      expect(seenRepairArgvs).toHaveLength(2)
      for (const argv of seenRepairArgvs) {
        expect(argv).toContain(`--remote=${verifiedRef}`)
        expect(argv).toContain("--yes")
        expect(argv).not.toContain("--linked")
        expect(argv.join(" ")).not.toContain("ufrjlhenaolisyyyiuwa")
      }

      const repairOnlyLedgerRefs: string[] = []
      const repairOnlyArgvs: string[][] = []
      await runCli(["--repair-only", "--yes"], {
        env: {},
        loadEnvFn: () => ({
          supabaseUrl: `https://${verifiedRef}.supabase.co`,
          serviceRoleKey: "secret",
        }),
        verifyRefFn: () => Promise.resolve(verifiedRef),
        findBaselineFn: () =>
          Promise.resolve({
            filename: "20260806000000_baseline_schema.sql",
            version: "20260806000000",
          }),
        fetchLedgerFn: ref => {
          repairOnlyLedgerRefs.push(ref)
          return Promise.resolve([
            { local: "", remote: "20260805000001", time: "" },
          ])
        },
        execRepairFn: argv => {
          repairOnlyArgvs.push(argv)
          return Promise.resolve()
        },
      })

      expect(repairOnlyLedgerRefs).toEqual([verifiedRef])
      expect(repairOnlyArgvs).toHaveLength(2)
      for (const argv of repairOnlyArgvs) {
        expect(argv).toContain(`--remote=${verifiedRef}`)
        expect(argv).toContain("--yes")
        expect(argv).not.toContain("--linked")
      }
    } finally {
      if (prevProjectId === undefined) {
        Reflect.deleteProperty(process.env, "SUPABASE_PROJECT_ID")
      } else {
        process.env.SUPABASE_PROJECT_ID = prevProjectId
      }
    }
  })
})

function defaultShellOrOk(argv: string[]) {
  const proc = Bun.spawnSync(argv)
  return {
    exitCode: proc.exitCode,
    stdout: proc.stdout.toString(),
    stderr: proc.stderr.toString(),
  }
}

describe("hardening & boundary coverage", () => {
  test("runRepairOnly succeeds without SUPABASE_SECRET_KEY in environment", async () => {
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const prevKey = process.env.SUPABASE_SECRET_KEY
    process.env.NEXT_PUBLIC_SUPABASE_URL =
      "https://pckcmfvqsqwcgfybweos.supabase.co"
    Reflect.deleteProperty(process.env, "SUPABASE_SECRET_KEY")

    const seenRefs: string[] = []
    try {
      await runRepairOnly(true, {
        verifyRefFn: () => Promise.resolve("pckcmfvqsqwcgfybweos"),
        findBaselineFn: () =>
          Promise.resolve({
            filename: "20260806000000_baseline_schema.sql",
            version: "20260806000000",
          }),
        fetchLedger: ref => {
          seenRefs.push(ref)
          return Promise.resolve([
            { local: "", remote: "20260806000000", time: "" },
          ])
        },
      })
      expect(seenRefs).toEqual(["pckcmfvqsqwcgfybweos"])
    } finally {
      if (prevUrl === undefined) {
        Reflect.deleteProperty(process.env, "NEXT_PUBLIC_SUPABASE_URL")
      } else {
        process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl
      }
      if (prevKey === undefined) {
        Reflect.deleteProperty(process.env, "SUPABASE_SECRET_KEY")
      } else {
        process.env.SUPABASE_SECRET_KEY = prevKey
      }
    }
  })

  test("parseRemoteLedgerJson fails closed on malformed JSON or unexpected shape", () => {
    expect(() => parseRemoteLedgerJson("no json here")).toThrow("no JSON")
    expect(() => parseRemoteLedgerJson("{not valid json")).toThrow(
      "invalid JSON",
    )
    expect(() => parseRemoteLedgerJson('{"other": []}')).toThrow(
      "missing `migrations` array",
    )
    expect(() =>
      parseRemoteLedgerJson('{"migrations":[{"local":123,"remote":"1"}]}'),
    ).toThrow("malformed entry at index 0")
  })

  test("assertCleanDbDiffResult strips both BEL and ST OSC sequences", () => {
    expect(() => {
      assertCleanDbDiffResult(
        {
          exitCode: 0,
          stdout:
            "\x1b]0;supabase-bel\x07Connecting to remote database...\n" +
            "\x1b]8;;https://supabase.com\x1b\\No schema changes found.\x1b]8;;\x1b\\\n",
          stderr: "",
        },
        "pckcmfvqsqwcgfybweos",
      )
    }).not.toThrow()
  })

  test("verifyBaselineDiff rejects malformed mktemp paths (multi-line or .. traversal)", async () => {
    for (const badStdout of [
      "/tmp/a\n/tmp/b\n",
      "/tmp/../etc/passwd\n",
      "/",
      "relative/dir\n",
      "/tmp\n",
      `${resolve(tmpdir())}\n`,
      `${resolve(tmpdir())}/other-prefix.123\n`,
      `${resolve(tmpdir())}/pedie-snapshot-diff.short\n`,
      `${resolve(tmpdir())}/pedie-snapshot-diff.1234567\n`,
      `${resolve(tmpdir())}/pedie-snapshot-diff.ab cd1\n`,
      `${resolve(tmpdir())}/pedie-snapshot-diff.ab_cd1\n`,
      `${resolve(tmpdir())}/pedie-snapshot-diff.123456 \n`,
      `${resolve(tmpdir())}/nested/pedie-snapshot-diff.123456\n`,
    ]) {
      let rmCalled = false
      const err = await verifyBaselineDiff({
        filename: "20260806000000_baseline_schema.sql",
        baseline: "CREATE TABLE public.t (id int);",
        projectRef: "pckcmfvqsqwcgfybweos",
        runShell: argv => {
          if (argv[0] === "rm") rmCalled = true
          if (argv[0] === "mktemp") {
            return { exitCode: 0, stdout: badStdout, stderr: "" }
          }
          return { exitCode: 0, stdout: "", stderr: "" }
        },
      }).catch((e: unknown) => e)
      expect(err).toBeInstanceOf(Error)
      expect(rmCalled).toBe(false)
    }
  })

  test("verifyBaselineDiff warns on thrown rm without masking diff error or success", async () => {
    const warns: string[] = []
    const origWarn = console.warn
    console.warn = (...args: unknown[]) => {
      warns.push(args.map(String).join(" "))
    }
    try {
      // 1) thrown rm on successful diff -> warns without failing verification
      await verifyBaselineDiff({
        filename: "20260806000000_baseline_schema.sql",
        baseline: "CREATE TABLE public.t (id int);",
        projectRef: "pckcmfvqsqwcgfybweos",
        runShell: argv => {
          if (argv[0] === "mktemp") {
            return {
              exitCode: 0,
              stdout: `${resolve(tmpdir())}/pedie-snapshot-diff.ok0001\n`,
              stderr: "",
            }
          }
          if (argv[0] === "rm") {
            throw new Error("rm crashed")
          }
          return { exitCode: 0, stdout: "", stderr: "" }
        },
        runDiff: () =>
          Promise.resolve({
            exitCode: 0,
            stdout: "No schema changes found.\n",
            stderr: "",
          }),
      })
      expect(warns.some(w => w.includes("rm crashed"))).toBe(true)

      // 2) thrown mkdir -> surfaces mkdir error cleanly
      const mkdirErr = await verifyBaselineDiff({
        filename: "20260806000000_baseline_schema.sql",
        baseline: "CREATE TABLE public.t (id int);",
        projectRef: "pckcmfvqsqwcgfybweos",
        runShell: argv => {
          if (argv[0] === "mktemp") {
            return {
              exitCode: 0,
              stdout: `${resolve(tmpdir())}/pedie-snapshot-diff.mkdir1\n`,
              stderr: "",
            }
          }
          if (argv[0] === "mkdir") {
            throw new Error("mkdir crashed")
          }
          return { exitCode: 0, stdout: "", stderr: "" }
        },
      }).catch((e: unknown) => e)
      expect((mkdirErr as Error).message).toContain("mkdir")
    } finally {
      console.warn = origWarn
    }
  })

  test("verifyBaselineDiff allows spaces in tmpRoot and passes exact path to rm -rf", async () => {
    const baseTmp = Bun.spawnSync([
      "mktemp",
      "-d",
      `${resolve(tmpdir())}/pedie space root.XXXXXX`,
    ])
      .stdout.toString()
      .trim()
    const prevTmpdir = process.env.TMPDIR
    process.env.TMPDIR = baseTmp
    const rmArgs: string[][] = []
    let seenWorkdir = ""
    try {
      await verifyBaselineDiff({
        filename: "20260806000000_baseline_schema.sql",
        baseline: "CREATE TABLE public.t (id int);",
        projectRef: "pckcmfvqsqwcgfybweos",
        runShell: argv => {
          if (argv[0] === "rm") {
            rmArgs.push([...argv])
          }
          const proc = Bun.spawnSync(argv)
          return {
            exitCode: proc.exitCode,
            stdout: proc.stdout.toString(),
            stderr: proc.stderr.toString(),
          }
        },
        runDiff: ({ workdir }) => {
          seenWorkdir = workdir
          return Promise.resolve({
            exitCode: 0,
            stdout: "No schema changes found.\n",
            stderr: "",
          })
        },
      })
      expect(
        seenWorkdir.startsWith(`${resolve(baseTmp)}/pedie-snapshot-diff.`),
      ).toBe(true)
      expect(rmArgs).toEqual([["rm", "-rf", seenWorkdir]])
      expect(await Bun.file(seenWorkdir).exists()).toBe(false)
    } finally {
      if (prevTmpdir === undefined) {
        Reflect.deleteProperty(process.env, "TMPDIR")
      } else {
        process.env.TMPDIR = prevTmpdir
      }
      Bun.spawnSync(["rm", "-rf", baseTmp])
    }
  })

  test("stageAndVerifyBaseline preserves mv throw error and warns on temp cleanup", async () => {
    const tmp = Bun.spawnSync([
      "mktemp",
      "-d",
      `${resolve(tmpdir())}/pedie-snapshot-diff.XXXXXX`,
    ])
      .stdout.toString()
      .trim()
    const warns: string[] = []
    const origWarn = console.warn
    console.warn = (...args: unknown[]) => {
      warns.push(args.map(String).join(" "))
    }
    try {
      const migDir = `${tmp}/migrations`
      Bun.spawnSync(["mkdir", "-p", migDir])
      await Bun.write(`${migDir}/20260805000001_one.sql`, "-- one")

      const mvErr = await stageAndVerifyBaseline({
        filename: "20260806000000_baseline_schema.sql",
        baseline: "CREATE TABLE public.t ();",
        sourceFiles: [{ name: "20260805000001_one.sql", sql: "-- one" }],
        migrationsDir: migDir,
        projectRef: "pckcmfvqsqwcgfybweos",
        isCi: false,
        yes: true,
        verifyDiff: () => Promise.resolve(),
        runShell: argv => {
          if (argv[0] === "mv") {
            throw new Error("mv runner threw")
          }
          return defaultShellOrOk(argv)
        },
        deleteFile: () => Promise.reject(new Error("cleanup threw")),
      }).catch((e: unknown) => e)

      expect((mvErr as Error).message).toContain("mv runner threw")
      expect(warns.some(w => w.includes("cleanup threw"))).toBe(true)
    } finally {
      console.warn = origWarn
      Bun.spawnSync(["rm", "-rf", tmp])
    }
  })

  test("runCli surfaces --repair-only hint on post-publish ledger fetch or apply failure, and not on dry-run", async () => {
    const baseDeps = {
      env: {},
      loadEnvFn: () => ({
        supabaseUrl: "https://pckcmfvqsqwcgfybweos.supabase.co",
        serviceRoleKey: "secret",
      }),
      verifyRefFn: () => Promise.resolve("pckcmfvqsqwcgfybweos"),
      dumpSchemaFn: () =>
        Promise.resolve("CREATE TABLE public.role_permissions (id text);"),
      fetchConfigTableFn: () => Promise.resolve([]),
      listMigrationFilesFn: () => Promise.resolve(["20260805000001_init.sql"]),
      readMigrationFileFn: () => Promise.resolve("-- init"),
      stageAndVerifyFn: (opts: { filename: string; migrationsDir?: string }) =>
        Promise.resolve({
          filepath: `${opts.migrationsDir ?? "supabase/migrations"}/${opts.filename}`,
          deletedCount: 1,
          unverified: false,
        }),
    }

    // 1) revert succeeded, apply failed
    const applyErr = await runCli(["--yes"], {
      ...baseDeps,
      fetchLedgerFn: () =>
        Promise.resolve([{ local: "", remote: "20260805000001", time: "" }]),
      execRepairFn: argv =>
        argv.includes("applied")
          ? Promise.reject(new Error("apply boom"))
          : Promise.resolve(),
    }).catch((e: unknown) => e)
    expect((applyErr as Error).message).toContain("already published")
    expect((applyErr as Error).message).toContain("--repair-only")
    expect((applyErr as Error).message).toContain("apply boom")

    // 2) ledger fetch failed
    const fetchErr = await runCli(["--yes"], {
      ...baseDeps,
      fetchLedgerFn: () => Promise.reject(new Error("ledger list boom")),
    }).catch((e: unknown) => e)
    expect((fetchErr as Error).message).toContain("already published")
    expect((fetchErr as Error).message).toContain("--repair-only")
    expect((fetchErr as Error).message).toContain("ledger list boom")

    // 3) dry-run does not claim local files were published/collapsed on ledger fetch error
    const dryRunErr = await runCli(["--dry-run"], {
      ...baseDeps,
      fetchLedgerFn: () => Promise.reject(new Error("dry-run list boom")),
    }).catch((e: unknown) => e)
    expect((dryRunErr as Error).message).toBe("dry-run list boom")
  })
})

describe("SQL comment/literal stripping & approval gate", () => {
  test("stripSqlCommentsAndLiterals preserves token boundaries and ignores comments/literals", () => {
    const stmt =
      "INSERT/*comment*/INTO public.demo (note) VALUES ('compare_at and collection_items''s') -- into public.store_config\n" +
      "; SELECT $tag$compare_at$tag$; /* outer /* nested into public.role_permissions */ outer */"
    const clean = stripSqlCommentsAndLiterals(stmt)
    expect(clean).toContain("INSERT INTO public.demo")
    expect(clean).not.toContain("compare_at")
    expect(clean).not.toContain("collection_items")
    expect(clean).not.toContain("store_config")
    expect(clean).not.toContain("role_permissions")
  })

  test("stripSqlCommentsAndLiterals fails closed on unterminated comment, quote, or dollar-tag", () => {
    expect(() => stripSqlCommentsAndLiterals("SELECT 'unterminated")).toThrow(
      "Unterminated SQL string literal",
    )
    expect(() => stripSqlCommentsAndLiterals("SELECT /* /* nested */")).toThrow(
      "Unterminated SQL block comment",
    )
    expect(() =>
      stripSqlCommentsAndLiterals("SELECT $body$unterminated"),
    ).toThrow("Unterminated SQL dollar-quoted literal")
  })

  test("stripSqlCommentsAndLiterals handles E-strings, standard_conforming_strings, U& identifiers, and dollar-tag boundaries", () => {
    const eStr = stripSqlCommentsAndLiterals(
      "SELECT E'it\\'s compare_at', 'it\\' || 'compare_at', U&'compare_at', U&\"collection_items\" FROM public.demo;",
    )
    expect(eStr).toContain("SELECT")
    expect(eStr).toContain('U&"collection_items"')
    expect(eStr).not.toContain("compare_at")

    const dollarBoundary = stripSqlCommentsAndLiterals(
      "SELECT foo$tag$ + 1, $TAG$inner $tag$ compare_at$TAG$;",
    )
    expect(dollarBoundary).toContain("foo$tag$ + 1")
    expect(dollarBoundary).not.toContain("compare_at")
    expect(dollarBoundary).not.toContain("inner")
  })

  test("carryFromMigrations keeps DML with retired names inside comments or literals", () => {
    const carried = carryFromMigrations([
      {
        name: "20260805000001_demo.sql",
        sql: "INSERT INTO public.demo (label) VALUES ('compare_at and o.price') ON CONFLICT DO NOTHING; -- into public.store_config\n",
      },
    ])
    expect(carried.count).toBe(1)
    expect(carried.block).toContain("INSERT INTO public.demo")
  })

  test("carryFromMigrations handles DO blocks with notices, nested tags, comments, and EXECUTE", () => {
    const kept = carryFromMigrations([
      {
        name: "20260805000001_do_keep.sql",
        sql: [
          "DO $$ BEGIN RAISE NOTICE '/*'; END $$;",
          "DO $$ BEGIN RAISE NOTICE E'\\''; RAISE NOTICE '/*'; END $$;",
          "DO $$ DECLARE s text := $body$SELECT 1$body$; BEGIN RAISE NOTICE '%', s; END $$;",
          "DO $$ BEGIN RAISE NOTICE 'moved from role_permissions'; END $$;",
        ].join("\n"),
      },
    ])
    expect(kept.count).toBe(4)

    const keptExecuteWithComment = carryFromMigrations([
      {
        name: "20260805000003_do_exec_comment.sql",
        sql: [
          "DO $$ BEGIN EXECUTE 'INSERT INTO public.demo (note) /* compare_at */ VALUES (''ok'')'; END $$;",
          "DO 'BEGIN RAISE NOTICE ''/* ok''; END';",
          "INSERT INTO public.demo (note) VALUES (E'escaped \\' ; still inside string');",
          'DO $$ BEGIN DELETE FROM public."ROLE_PERMISSIONS"; END $$;',
        ].join("\n"),
      },
    ])
    expect(keptExecuteWithComment.count).toBe(4)

    const filtered = carryFromMigrations([
      {
        name: "20260805000002_do_filter.sql",
        sql: [
          "DO $$ BEGIN\n-- don't\n/* it's */\nDELETE FROM public.role_permissions;\nEND $$;",
          "DO $$ BEGIN EXECUTE 'INSERT INTO public.role_permissions (role) VALUES (''admin'')'; END $$;",
          "DO $$ BEGIN EXECUTE format('INSERT INTO %I.role_permissions (role) VALUES (%L)', 'public', 'admin'); END $$;",
          "DO $$ BEGIN EXECUTE ('DELETE FROM public.role_permissions'); END $$;",
          "DO 'BEGIN DELETE FROM public.role_permissions; END';",
          "DO $$ DECLARE cmd text := 'INSERT INTO public.role_permissions (role) VALUES (''admin'')'; BEGIN EXECUTE cmd; END $$;",
          "DO E'BEGIN\\n-- comment\\nDELETE\\nFROM public.role_permissions;\\nEND';",
          "DO 'BEGIN '\n'DELETE FROM public.role_permissions; END';",
          'DO $$ BEGIN DELETE FROM "public"."role_permissions"; END $$;',
          'DO $$ BEGIN EXECUTE \'INSERT INTO "public"."role_permissions" (role) VALUES ("--keep")\'; END $$;',
          "DO E'BEGIN '\n'DELETE FROM public.role_permissions; END';",
        ].join("\n"),
      },
    ])
    expect(filtered.count).toBe(0)
  })

  test("assertCleanDbDiffResult fails closed when unterminated OSC ST prefix precedes SQL drift", () => {
    expect(() => {
      assertCleanDbDiffResult(
        {
          exitCode: 0,
          stdout:
            "\x1b]8;;https://supabase.com\n" +
            "CREATE TABLE public.drift (id int);\n" +
            "\x1b]8;;\x1b\\No schema changes found.\n",
          stderr: "",
        },
        "pckcmfvqsqwcgfybweos",
      )
    }).toThrow("schema drift")
  })

  test("buildConfirmApproval requires --yes in non-TTY and prompts in TTY", async () => {
    const nonTty = buildConfirmApproval({ yes: false, isTty: false })
    const nonTtyErr = await nonTty({
      action: "repair-ledger",
      projectRef: "pckcmfvqsqwcgfybweos",
      summary: "test",
    }).catch((e: unknown) => e)
    expect((nonTtyErr as Error).message).toContain("without --yes")

    const ttyNo = buildConfirmApproval({
      yes: false,
      isTty: true,
      promptFn: () => Promise.resolve("n"),
    })
    expect(
      await ttyNo({
        action: "publish-baseline",
        projectRef: "pckcmfvqsqwcgfybweos",
        summary: "test",
      }),
    ).toBe(false)

    const ttyYes = buildConfirmApproval({
      yes: false,
      isTty: true,
      promptFn: () => Promise.resolve("yes"),
    })
    expect(
      await ttyYes({
        action: "publish-baseline",
        projectRef: "pckcmfvqsqwcgfybweos",
        summary: "test",
      }),
    ).toBe(true)
  })

  test("declining approval leaves local migrations and remote ledger untouched, and dry-run never prompts", async () => {
    const tmp = Bun.spawnSync(["mktemp", "-d"]).stdout.toString().trim()
    try {
      const migDir = `${tmp}/migrations`
      Bun.spawnSync(["mkdir", "-p", migDir])
      await Bun.write(`${migDir}/20260805000001_one.sql`, "-- one")

      // Declining publish leaves source migration untouched
      const pubDecline = await stageAndVerifyBaseline({
        filename: "20260806000000_baseline_schema.sql",
        baseline: "CREATE TABLE public.t ();",
        sourceFiles: [{ name: "20260805000001_one.sql", sql: "-- one" }],
        migrationsDir: migDir,
        projectRef: "pckcmfvqsqwcgfybweos",
        isCi: false,
        verifyDiff: () => Promise.resolve(),
        confirmApproval: () => Promise.resolve(false),
      }).catch((e: unknown) => e)
      expect((pubDecline as Error).message).toContain("operator declined")
      expect([...new Bun.Glob("*.sql").scanSync({ cwd: migDir })]).toEqual([
        "20260805000001_one.sql",
      ])

      // Declining repair leaves execRepair uncalled
      let repairCalled = false
      const repDecline = await repairRemoteLedger({
        baselineVersion: "20260806000000",
        dryRun: false,
        projectRef: "pckcmfvqsqwcgfybweos",
        fetchLedger: () =>
          Promise.resolve([{ local: "", remote: "20260805000001", time: "" }]),
        confirmApproval: () => Promise.resolve(false),
        execRepair: () => {
          repairCalled = true
          return Promise.resolve()
        },
      }).catch((e: unknown) => e)
      expect((repDecline as Error).message).toContain("operator declined")
      expect(repairCalled).toBe(false)

      // Dry-run never prompts
      let prompted = false
      await runRepairOnly(true, {
        loadSupabaseUrlFn: () => "https://pckcmfvqsqwcgfybweos.supabase.co",
        verifyRefFn: () => Promise.resolve("pckcmfvqsqwcgfybweos"),
        findBaselineFn: () =>
          Promise.resolve({
            filename: "20260806000000_baseline_schema.sql",
            version: "20260806000000",
          }),
        fetchLedger: () =>
          Promise.resolve([{ local: "", remote: "20260805000001", time: "" }]),
        confirmApproval: () => {
          prompted = true
          return Promise.resolve(false)
        },
      })
      expect(prompted).toBe(false)
    } finally {
      Bun.spawnSync(["rm", "-rf", tmp])
    }
  })
})
