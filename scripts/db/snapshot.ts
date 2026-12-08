/**
 * Snapshot assembler — squash the migration chain into one baseline file, then
 * repair the remote ledger so it holds exactly one row.
 *
 * Source of truth is the linked (remote) database, not local migration files.
 * Schema comes from `supabase db dump --linked`; RBAC config data comes from
 * the REST API (two small tables, service-role bypasses RLS). Local migrations
 * are consumed inputs — they did their job, they are deleted after the baseline
 * is written.
 *
 * No reset is needed: the baseline was dumped FROM the linked DB, so the DB
 * already matches. The repair rewrites the ledger (history table), not the
 * schema — safe on any target whose objects already exist.
 *
 * Pure functions are exported for unit testing. The CLI entry point at the
 * bottom runs when this file is executed directly.
 */

import { collectTopLevelDml, renderCarry } from "./carry"

// ── Constants ────────────────────────────────────────────────────────────────

const MIGRATIONS_DIR = "supabase/migrations"

/**
 * Tables whose data a schema-only dump drops but the baseline must carry.
 *
 * The bar is high on purpose: a row belongs here only if it is CONFIGURATION —
 * meaningful in every environment and referencing nothing environment-specific.
 * The RBAC matrix qualifies; a catalogue does not.
 */
// store_config holds key-value storefront configuration (e.g. kes_usd_rate)
// with no foreign keys to transient tables, so it is carried across resets.
const CARRIED_TABLES = [
  "role_permissions",
  "role_landing",
  "store_config",
] as const

/**
 * Tables whose data must NOT reach a baseline: records belonging to an
 * environment rather than to the schema. Listed explicitly so each omission is
 * a decision on the record rather than an oversight.
 */
const TRANSIENT_TABLES = [
  // collection_offers (and legacy collection_items) hold curated membership
  // with foreign keys into transient `collections` and `offers`. Membership is
  // re-derived on fresh databases from top-level migration DML rather than
  // imported from another environment.
  "collection_offers",
  "collection_items",
  "orders",
  "order_items",
  "reviews",
  "profiles",
  "notification_log",
  "products",
  "product_variants",
  "offers",
  "brands",
  "categories",
  "product_categories",
  "collections",
  "discounts",
  "offer_discounts",
  "attributes",
  "attribute_options",
  "product_attribute_values",
  "color_dictionary",
  "postal_addresses",
  "staff_members",
] as const

/**
 * Returns the exposed tables that are neither carried nor declared transient.
 *
 * A hardcoded carry-list is only safe while somebody remembers to extend it,
 * and `collection_offers` is the proof that nobody does — it was missed for as
 * long as it existed. The failure mode is the worst kind available: the
 * snapshot succeeds, the schema is perfect, and the data is quietly gone.
 * Forcing a decision on every table turns that silence into a build error.
 *
 * Pure, so the rule is testable without a database.
 */
export function unclassifiedTables(
  allTables: readonly string[],
  carried: readonly string[] = CARRIED_TABLES,
  transient: readonly string[] = TRANSIENT_TABLES,
): string[] {
  const known = new Set<string>([...carried, ...transient])
  return allTables.filter(t => !known.has(t)).sort()
}

/**
 * The public tables a dump declares. Read from the DDL we already hold rather
 * than fetched, so the classification check costs no extra round trip and stays
 * a pure function.
 */
export function tablesFromDdl(ddl: string): string[] {
  const found = new Set<string>()
  const re = /CREATE TABLE (?:IF NOT EXISTS )?"?public"?\."?([a-z0-9_]+)"?/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(ddl)) !== null) found.add(m[1] as string)
  return [...found].sort()
}

/**
 * Collects the top-level DML and DO blocks out of the migrations being consumed.
 *
 * This is the half the MVP was missing. A schema-only dump reproduces every
 * object and none of the statements that populated or verified them, so without
 * this the squash silently drops the RBAC seed rows' equivalents in migration
 * form, every data migration, and every proof block.
 *
 * Notably it is how collection membership survives a squash without carrying
 * anybody's catalogue: the DERIVATION is a top-level INSERT, so it is re-emitted
 * and a fresh database recomputes membership from its own offers.
 */
const RETIRED_SQL_REFS =
  /\b(?:collection_items|compare_at)\b|\b(?:o|off|c|plp|base|g)\.price\b/i

function targetsCarriedTable(stmt: string): boolean {
  return CARRIED_TABLES.some(t =>
    new RegExp(`\\b(?:into|from|update)\\s+(?:public\\.)?${t}\\b`, "i").test(
      stmt,
    ),
  )
}

export const CARRIED_MIGRATION_BEGIN = "-- === BEGIN CARRIED MIGRATION SQL ==="
export const CARRIED_MIGRATION_END = "-- === END CARRIED MIGRATION SQL ==="

export function extractCarriedSection(
  sql: string,
  filename: string,
): string | null {
  const beginIdx = sql.indexOf(CARRIED_MIGRATION_BEGIN)
  const endIdx = sql.indexOf(CARRIED_MIGRATION_END)
  const hasBegin = beginIdx !== -1
  const hasEnd = endIdx !== -1

  if (hasBegin !== hasEnd || (hasBegin && beginIdx > endIdx)) {
    throw new Error(
      `Malformed carried migration section in ${filename}: mismatched markers.`,
    )
  }
  if (!hasBegin) return null

  return sql.slice(beginIdx + CARRIED_MIGRATION_BEGIN.length, endIdx)
}

export function carryFromMigrations(
  files: ReadonlyArray<{ name: string; sql: string }>,
): { block: string; needsReview: string[]; count: number } {
  const statements: string[] = []
  for (const f of files) {
    const sourceSql = f.name.endsWith("_baseline_schema.sql")
      ? extractCarriedSection(f.sql, f.name)
      : f.sql
    if (sourceSql === null) continue
    for (const stmt of collectTopLevelDml(sourceSql).statements) {
      // Live RBAC and store_config rows come from generateCarriedInserts, never
      // historical migration DML (which would replay revoked grants).
      if (targetsCarriedTable(stmt)) continue
      if (RETIRED_SQL_REFS.test(stmt)) continue
      statements.push(stmt)
    }
  }
  if (statements.length === 0) {
    return {
      block: [
        CARRIED_MIGRATION_BEGIN,
        "-- No top-level DML or DO blocks to carry.",
        CARRIED_MIGRATION_END,
      ].join("\n"),
      needsReview: [],
      count: 0,
    }
  }
  const { block, needsReview } = renderCarry(statements)
  return {
    block: [CARRIED_MIGRATION_BEGIN, block, CARRIED_MIGRATION_END].join("\n"),
    needsReview,
    count: statements.length,
  }
}

// ── Preamble ─────────────────────────────────────────────────────────────────

/**
 * The session SET block and extension creation the baseline needs before the
 * schema body. Lifted from the proven-correct head of
 * `20260724120000_idempotent_schema_snapshot.sql`.
 */
export function composePreamble(): string {
  return `-- Baseline schema snapshot — all prior migrations collapsed into one.
-- Generated by: bun scripts/db/snapshot.ts

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

-- pgvector must exist before public.products (embedding extensions.vector(1536))
-- and the HNSW index. Fresh applies start without it, so create it up front.
CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA "extensions";

-- pg_trgm provides extensions.gist_trgm_ops, required by idx_products_name_trgm.
CREATE EXTENSION IF NOT EXISTS "pg_trgm" WITH SCHEMA "extensions";
`
}

// ── Carried DML generation ───────────────────────────────────────────────────

type ConfigRow = Record<string, unknown>

/**
 * Escapes a SQL string literal value: wraps in single quotes and doubles any
 * internal single quotes. NULL values are returned unquoted.
 */
function sqlLiteral(value: unknown): string {
  if (value === null || value === undefined) return "NULL"
  // Narrowed per type rather than run through String(). A jsonb column arrives
  // as an object, and String() renders that "[object Object]" — a literal that
  // inserts cleanly and means nothing, which is the quietest way to corrupt a
  // carried row.
  const s =
    typeof value === "string"
      ? value
      : typeof value === "number" ||
          typeof value === "boolean" ||
          typeof value === "bigint"
        ? value.toString()
        : JSON.stringify(value)
  return `'${s.replace(/'/g, "''")}'`
}

/**
 * Generates idempotent INSERT statements from fetched config data.
 *
 * Each table's rows are emitted as `INSERT ... ON CONFLICT DO NOTHING` so the
 * baseline is safe to re-apply. Column order is taken from the first row; all
 * rows must have the same keys.
 */
export function generateCarriedInserts(
  tableData: ReadonlyArray<{ table: string; rows: ConfigRow[] }>,
): string {
  const blocks: string[] = []

  for (const { table, rows } of tableData) {
    if (rows.length === 0) {
      blocks.push(`-- ${table}: no rows (empty in source database)`)
      continue
    }

    const columns = Object.keys(rows[0] as ConfigRow)
    const colList = columns.join(", ")
    const values = rows
      .map(row => {
        const vals = columns.map(c => sqlLiteral(row[c]))
        return `  (${vals.join(", ")})`
      })
      .join(",\n")

    blocks.push(
      `INSERT INTO public.${table} (${colList}) VALUES\n${values}\nON CONFLICT DO NOTHING;`,
    )
  }

  return [
    "-- ─────────────────────────────────────────────────────────────────────",
    "-- Carried DML. A schema-only dump drops top-level INSERT/UPDATE/DELETE;",
    "-- these are re-emitted so a fresh apply reproduces the config rows.",
    "-- ─────────────────────────────────────────────────────────────────────",
    "",
    ...blocks,
  ].join("\n")
}

// ── Baseline composition ─────────────────────────────────────────────────────

/**
 * Composes the three parts into a single baseline SQL file.
 * Each part is separated by a blank line for readability.
 */
export function composeBaseline(
  preamble: string,
  ddlBody: string,
  carriedDml: string,
): string {
  return [preamble, ddlBody.trim(), "", carriedDml, ""].join("\n\n")
}

// ── Repair plan (pure) ───────────────────────────────────────────────────────

type LedgerEntry = { local: string; remote: string; time: string }

/**
 * Computes the repair from the current ledger state and the desired baseline
 * version. Every remote version that is NOT the baseline gets reverted. If the
 * baseline is not yet in the ledger, it gets applied.
 *
 * Returns the `supabase migration repair` invocations as argv arrays.
 */
export function planLedgerCollapse(
  ledger: readonly LedgerEntry[],
  baselineVersion: string,
): { revert: string[]; apply: string[]; commands: string[][] } {
  const remoteVersions = ledger.map(e => e.remote).filter(v => v !== "")

  const revert = remoteVersions.filter(v => v !== baselineVersion)
  const alreadyApplied = remoteVersions.includes(baselineVersion)
  const apply = alreadyApplied ? [] : [baselineVersion]

  const commands: string[][] = []
  if (revert.length > 0) {
    commands.push([
      "migration",
      "repair",
      "--linked",
      "--status",
      "reverted",
      ...revert,
    ])
  }
  if (apply.length > 0) {
    commands.push([
      "migration",
      "repair",
      "--linked",
      "--status",
      "applied",
      ...apply,
    ])
  }

  return { revert, apply, commands }
}

// ── Environment ──────────────────────────────────────────────────────────────

type Env = {
  supabaseUrl: string
  serviceRoleKey: string
}

function loadEnv(): Env {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in environment. " +
        "Load .env or export them before running the snapshot.",
    )
  }
  return { supabaseUrl: url, serviceRoleKey: key }
}

// ── I/O: schema dump ────────────────────────────────────────────────────────

async function dumpSchema(): Promise<string> {
  const proc = Bun.spawn(
    [
      "bunx",
      "supabase",
      "db",
      "dump",
      "--linked",
      "--schema",
      "public",
      "--keep-comments",
    ],
    { stdout: "pipe", stderr: "pipe" },
  )

  const [stdout, stderr] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ])
  const exitCode = await proc.exited

  if (exitCode !== 0) {
    throw new Error(
      `supabase db dump failed (exit ${exitCode}):\n${stderr.trim()}`,
    )
  }

  if (!stdout.includes("CREATE TABLE") && !stdout.includes("create table")) {
    throw new Error(
      "Schema dump looks empty — no CREATE TABLE found. " +
        "Is the project linked? Run `bunx supabase link` first.",
    )
  }

  return stdout
}

// ── I/O: config data fetch ──────────────────────────────────────────────────

async function fetchConfigTable(env: Env, table: string): Promise<ConfigRow[]> {
  const url = `${env.supabaseUrl}/rest/v1/${table}?select=*`
  const res = await fetch(url, {
    headers: {
      apikey: env.serviceRoleKey,
      Authorization: `Bearer ${env.serviceRoleKey}`,
    },
  })

  if (!res.ok) {
    const body = await res.text()
    throw new Error(
      `Failed to fetch ${table} (HTTP ${res.status}): ${body.slice(0, 500)}`,
    )
  }

  const rows = (await res.json()) as ConfigRow[]
  console.log(`  ${table}: ${rows.length} rows`)
  return rows
}

// ── I/O: remote ledger fetch ────────────────────────────────────────────────

async function fetchRemoteLedger(): Promise<LedgerEntry[]> {
  const proc = Bun.spawn(
    [
      "bunx",
      "supabase",
      "migration",
      "list",
      "--linked",
      "--output-format",
      "json",
    ],
    { stdout: "pipe", stderr: "pipe" },
  )

  const [stdout, stderr] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ])
  const exitCode = await proc.exited

  if (exitCode !== 0) {
    throw new Error(
      `supabase migration list failed (exit ${exitCode}):\n${stderr.trim()}`,
    )
  }

  // The CLI writes "Connecting to remote database..." to stdout before the
  // JSON. Find the JSON object start.
  const jsonStart = stdout.indexOf("{")
  if (jsonStart === -1) {
    throw new Error(
      `migration list returned no JSON. Raw output:\n${stdout.slice(0, 500)}`,
    )
  }

  const parsed = JSON.parse(stdout.slice(jsonStart)) as {
    migrations: LedgerEntry[]
  }
  return parsed.migrations
}

// ── I/O: repair execution ───────────────────────────────────────────────────

async function executeRepairCommand(argv: string[]): Promise<void> {
  const proc = Bun.spawn(["bunx", "supabase", ...argv], {
    stdout: "pipe",
    stderr: "pipe",
  })

  const [stdout, stderr] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ])
  const exitCode = await proc.exited

  if (exitCode !== 0) {
    throw new Error(
      `supabase ${argv.join(" ")} failed (exit ${exitCode}):\n${stderr.trim()}`,
    )
  }

  const output = (stdout + stderr).trim()
  if (output) console.log(`  ${output}`)
}

// ── I/O: file operations ────────────────────────────────────────────────────

function baselineFilename(): string {
  // Timestamp from the system clock, matching `supabase migration new`.
  const now = new Date()
  const stamp = now.toISOString().replace(/[-T:]/g, "").slice(0, 14)
  return `${stamp}_baseline_schema.sql`
}

/** Extract the 14-digit version from a baseline filename. */
export function versionFromFilename(filename: string): string {
  const m = /^(\d{14})_/.exec(filename)
  if (!m) throw new Error(`Cannot extract version from filename: ${filename}`)
  return m[1] as string
}

function listSqlFiles(dir: string = MIGRATIONS_DIR): string[] {
  return [...new Bun.Glob("*.sql").scanSync({ cwd: dir })].sort()
}

function listMigrationFiles(): Promise<string[]> {
  return Promise.resolve(listSqlFiles(MIGRATIONS_DIR))
}

export async function findBaselineVersion(): Promise<{
  filename: string
  version: string
}> {
  const files = await listMigrationFiles()
  const baseline =
    files.find(f => f.endsWith("_baseline_schema.sql")) ??
    (files.length === 1 ? files[0] : null)
  if (!baseline) {
    throw new Error(
      "Could not identify baseline migration file in supabase/migrations/. " +
        `Found ${files.length} files: ${files.join(", ")}`,
    )
  }
  return { filename: baseline, version: versionFromFilename(baseline) }
}

// ── CLI orchestrator ─────────────────────────────────────────────────────────

/**
 * The `--repair-only` path: reconcile the remote ledger with the baseline that
 * already exists, without dumping anything.
 *
 * Extracted from main() because main was carrying two whole workflows and had
 * tipped past the complexity ceiling. They share nothing but the dry-run flag.
 */
export async function repairRemoteLedger(options: {
  baselineVersion: string
  dryRun: boolean
  fetchLedger?: () => Promise<LedgerEntry[]>
  execRepair?: (argv: string[]) => Promise<void>
}): Promise<void> {
  const fetchLedger = options.fetchLedger ?? fetchRemoteLedger
  const execRepair = options.execRepair ?? executeRepairCommand

  const ledger = await fetchLedger()
  const remoteCount = ledger.filter(e => e.remote !== "").length
  console.log(`  ${remoteCount} versions in remote ledger.`)

  const plan = planLedgerCollapse(ledger, options.baselineVersion)
  console.log(
    `  Plan: revert ${plan.revert.length}, apply ${plan.apply.length}`,
  )

  if (plan.commands.length === 0) {
    console.log("  Ledger already clean.")
    return
  }
  if (options.dryRun) {
    console.log("\n  Dry run — would execute:")
    for (const cmd of plan.commands) {
      console.log(`    bunx supabase ${cmd.join(" ")}`)
    }
    return
  }
  for (const cmd of plan.commands) {
    console.log(`  Running: bunx supabase ${cmd.join(" ")}`)
    await execRepair(cmd)
  }
  console.log("  Ledger repaired.")
}

export async function runRepairOnly(
  dryRun: boolean,
  deps?: {
    loadEnvFn?: () => Env
    verifyRefFn?: (url: string) => Promise<string>
    findBaselineFn?: () => Promise<{ filename: string; version: string }>
    fetchLedger?: () => Promise<LedgerEntry[]>
    execRepair?: (argv: string[]) => Promise<void>
  },
): Promise<void> {
  console.log("Snapshot: repairing remote ledger to match existing baseline.\n")
  const env = (deps?.loadEnvFn ?? loadEnv)()
  const projectRef = await (deps?.verifyRefFn ?? resolveVerifiedProjectRef)(
    env.supabaseUrl,
  )
  console.log(`Target: ${env.supabaseUrl} (ref: ${projectRef})`)

  const { filename, version: baselineVersion } = await (
    deps?.findBaselineFn ?? findBaselineVersion
  )()
  console.log(`Baseline file: ${filename} (version ${baselineVersion})`)

  console.log("\nFetching current ledger from linked project...")
  await repairRemoteLedger({
    baselineVersion,
    dryRun,
    fetchLedger: deps?.fetchLedger,
    execRepair: deps?.execRepair,
  })

  console.log("\nLedger repair complete.")
  if (dryRun) {
    console.log("(Dry run — nothing was repaired.)")
  }
}

export function parseSupabaseProjectRef(supabaseUrl: string): string {
  let parsed: URL
  try {
    parsed = new URL(supabaseUrl)
  } catch {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL is not a valid URL; cannot verify snapshot target.",
    )
  }
  const hostMatch = /^([a-z0-9]{20})\.supabase\.(?:co|in)$/i.exec(
    parsed.hostname,
  )
  if (parsed.protocol !== "https:" || !hostMatch?.[1]) {
    throw new Error(
      `Unsupported Supabase host (${parsed.hostname}); expected a hosted https://<project-ref>.supabase.co URL.`,
    )
  }
  return hostMatch[1]
}

export async function resolveVerifiedProjectRef(
  supabaseUrl: string,
  projectRefPath: string = "supabase/.temp/project-ref",
): Promise<string> {
  const urlRef = parseSupabaseProjectRef(supabaseUrl)
  const refFile = Bun.file(projectRefPath)
  if (!(await refFile.exists())) {
    throw new Error(
      `Missing ${projectRefPath}. Link the target project with \`bunx supabase link\` first.`,
    )
  }
  const linkedRef = (await refFile.text()).trim()
  if (!/^[a-z0-9]{20}$/i.test(linkedRef)) {
    throw new Error(`Malformed project ref in ${projectRefPath}.`)
  }
  if (linkedRef !== urlRef) {
    throw new Error(
      `Target mismatch: ${projectRefPath} (${linkedRef}) does not match NEXT_PUBLIC_SUPABASE_URL (${urlRef}).`,
    )
  }
  return linkedRef
}

export type DiffCommandResult = {
  exitCode: number
  stdout: string
  stderr: string
}

export type ShellCmdResult = {
  exitCode: number
  stdout: string
  stderr: string
}

export type ShellRunner = (argv: string[]) => ShellCmdResult

function defaultShellRunner(argv: string[]): ShellCmdResult {
  const proc = Bun.spawnSync(argv)
  return {
    exitCode: proc.exitCode,
    stdout: proc.stdout.toString(),
    stderr: proc.stderr.toString(),
  }
}

function stripAnsiAndControl(text: string): string {
  // Strip CSI/OSC ANSI escape sequences and carriage returns from CLI spinners.
  return text
    .replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "")
    .replace(/\x1b\][^\x07]*\x07/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
}

export function assertCleanDbDiffResult(
  result: DiffCommandResult,
  projectRef: string,
): void {
  const cleanStdout = stripAnsiAndControl(result.stdout)
  const cleanStderr = stripAnsiAndControl(result.stderr)

  if (result.exitCode !== 0) {
    const dockerHint = /docker/i.test(`${cleanStderr}\n${cleanStdout}`)
      ? " (Docker is required for `supabase db diff`; pass `--skip-verify` in Dockerless sandboxes)"
      : ""
    throw new Error(
      `supabase db diff exited ${result.exitCode}${dockerHint}: ${cleanStderr.trim() || cleanStdout.trim()}`,
    )
  }

  const stderrErrorLine = cleanStderr
    .split("\n")
    .map(l => l.trim())
    .find(l => /^(?:error:|fatal:)/i.test(l))
  if (stderrErrorLine) {
    throw new Error(
      `supabase db diff reported an error on stderr: ${stderrErrorLine}`,
    )
  }

  let sawNoChangesNotice = /^No schema changes found\.?$/m.test(cleanStderr)
  let sawSql = false
  const unexpectedLines: string[] = []

  for (const rawLine of cleanStdout.split("\n")) {
    const line = rawLine.trim()
    if (line === "") continue
    if (/^No schema changes found\.?$/.test(line)) {
      sawNoChangesNotice = true
      continue
    }
    if (!sawSql && /^Connecting to remote database\.{3}$/.test(line)) {
      continue
    }
    if (!sawSql && /^WARN:\s/.test(line)) {
      continue
    }
    sawSql = true
    unexpectedLines.push(rawLine)
  }

  if (unexpectedLines.length > 0) {
    const preview = unexpectedLines.join("\n").slice(0, 600)
    throw new Error(
      `Generated baseline has schema drift against ${projectRef} ` +
        `(or the remote changed between dump and diff). Diff preview:\n${preview}`,
    )
  }

  if (!sawNoChangesNotice) {
    throw new Error(
      `supabase db diff exited 0 without printing "No schema changes found." ` +
        `Refusing to treat unconfirmed stdout/stderr as a clean match.`,
    )
  }
}

function createScratchDir(runShell: ShellRunner): string {
  let mktemp: ShellCmdResult
  try {
    mktemp = runShell(["mktemp", "-d"])
  } catch (err) {
    throw new Error(
      `Failed to create scratch directory for schema diff: ${err instanceof Error ? err.message : String(err)}`,
    )
  }
  const tmpDir = mktemp.stdout.trim()
  if (mktemp.exitCode !== 0 || !tmpDir.startsWith("/") || tmpDir === "/") {
    throw new Error(
      `Failed to create scratch directory for schema diff (exit ${mktemp.exitCode}): ${mktemp.stderr.trim()}`,
    )
  }
  return tmpDir
}

function cleanupScratchDir(runShell: ShellRunner, tmpDir: string): void {
  // INTENTIONAL: scratch cleanup failure must warn without masking verification errors.
  try {
    const rmRes = runShell(["rm", "-rf", tmpDir])
    if (rmRes.exitCode !== 0) {
      console.warn(
        `Warning: failed to remove scratch directory ${tmpDir} (exit ${rmRes.exitCode}): ${rmRes.stderr.trim()}`,
      )
    }
  } catch (cleanupErr) {
    console.warn(
      `Warning: failed to remove scratch directory ${tmpDir}: ${cleanupErr instanceof Error ? cleanupErr.message : String(cleanupErr)}`,
    )
  }
}

export async function verifyBaselineDiff(options: {
  filename: string
  baseline: string
  projectRef: string
  configPath?: string
  runShell?: ShellRunner
  runDiff?: (args: {
    workdir: string
    projectRef: string
  }) => Promise<DiffCommandResult>
}): Promise<void> {
  const configPath = options.configPath ?? "supabase/config.toml"
  const runShell = options.runShell ?? defaultShellRunner
  const tmpDir = createScratchDir(runShell)
  const scratchMigDir = `${tmpDir}/supabase/migrations`

  try {
    const mkdirRes = runShell(["mkdir", "-p", scratchMigDir])
    if (mkdirRes.exitCode !== 0) {
      throw new Error(
        `Failed to create scratch migrations directory (${scratchMigDir}, exit ${mkdirRes.exitCode}): ${mkdirRes.stderr.trim()}`,
      )
    }

    const configFile = Bun.file(configPath)
    if (await configFile.exists()) {
      await Bun.write(`${tmpDir}/supabase/config.toml`, await configFile.text())
    }
    await Bun.write(`${scratchMigDir}/${options.filename}`, options.baseline)

    const result: DiffCommandResult = options.runDiff
      ? await options.runDiff({
          workdir: tmpDir,
          projectRef: options.projectRef,
        })
      : await (async () => {
          const proc = Bun.spawn(
            [
              "bunx",
              "supabase",
              "db",
              "diff",
              "--workdir",
              tmpDir,
              `--remote=${options.projectRef}`,
              "--schema",
              "public",
            ],
            { stdout: "pipe", stderr: "pipe" },
          )
          const [stdout, stderr] = await Promise.all([
            new Response(proc.stdout).text(),
            new Response(proc.stderr).text(),
          ])
          const exitCode = await proc.exited
          return { exitCode, stdout, stderr }
        })()

    assertCleanDbDiffResult(result, options.projectRef)
  } finally {
    cleanupScratchDir(runShell, tmpDir)
  }
}

async function assertSourceFilesUnchanged(
  migrationsDir: string,
  baselineFilenameToWrite: string,
  sourceFiles: ReadonlyArray<{ name: string; sql: string }>,
  expectedHashes: ReadonlyMap<string, ReturnType<typeof Bun.hash>>,
): Promise<void> {
  const addedFiles = listSqlFiles(migrationsDir).filter(
    f => f !== baselineFilenameToWrite && !expectedHashes.has(f),
  )
  if (addedFiles.length > 0) {
    throw new Error(
      `New migration file(s) appeared during verification (${addedFiles.join(", ")}); aborting without publishing or deleting.`,
    )
  }

  for (const f of sourceFiles) {
    const file = Bun.file(`${migrationsDir}/${f.name}`)
    if (!(await file.exists())) {
      throw new Error(
        `Source migration disappeared during verification (${f.name}); aborting without publishing or deleting.`,
      )
    }
    if (Bun.hash(await file.text()) !== expectedHashes.get(f.name)) {
      throw new Error(
        `Source migration changed during verification (${f.name}); aborting without publishing or deleting.`,
      )
    }
  }
}

async function bestEffortDeleteTemp(
  tmpPath: string,
  deleteFile: (path: string) => Promise<void>,
  context: string,
): Promise<void> {
  // INTENTIONAL: best-effort cleanup of temp file must warn without masking primary publish error.
  try {
    await deleteFile(tmpPath)
  } catch (cleanupErr) {
    console.warn(
      `Warning: failed to remove temporary file ${tmpPath} after ${context}: ${cleanupErr instanceof Error ? cleanupErr.message : String(cleanupErr)}`,
    )
  }
}

async function atomicWriteFile(options: {
  dir: string
  filename: string
  content: string
  allowOverwrite?: boolean
  runShell?: ShellRunner
  writeFile?: (path: string, content: string) => Promise<number | void>
  deleteFile?: (path: string) => Promise<void>
}): Promise<string> {
  const filepath = `${options.dir}/${options.filename}`
  if (!options.allowOverwrite && (await Bun.file(filepath).exists())) {
    throw new Error(`Refusing to overwrite existing file at ${filepath}.`)
  }

  const tmpPath = `${options.dir}/.${options.filename}.tmp`
  const writeFile = options.writeFile ?? ((p, c) => Bun.write(p, c))
  const deleteFile = options.deleteFile ?? (p => Bun.file(p).delete())
  const runShell = options.runShell ?? defaultShellRunner

  try {
    await writeFile(tmpPath, options.content)
  } catch (err) {
    await bestEffortDeleteTemp(tmpPath, deleteFile, "write failure")
    throw err
  }

  let mv: ShellCmdResult
  try {
    mv = runShell(["mv", "-f", tmpPath, filepath])
  } catch (err) {
    await bestEffortDeleteTemp(tmpPath, deleteFile, "mv failure")
    throw new Error(
      `Failed to atomically publish file to ${filepath}: ${err instanceof Error ? err.message : String(err)}`,
    )
  }

  if (mv.exitCode !== 0) {
    await bestEffortDeleteTemp(tmpPath, deleteFile, "mv failure")
    throw new Error(
      `Failed to atomically publish file to ${filepath} (mv exit ${mv.exitCode}): ${mv.stderr.trim()}`,
    )
  }
  return filepath
}

async function publishAndCleanupBaseline(options: {
  migrationsDir: string
  filename: string
  content: string
  sourceFiles: ReadonlyArray<{ name: string; sql: string }>
  runShell?: ShellRunner
  writeFile?: (path: string, content: string) => Promise<number | void>
  deleteFile?: (filepath: string) => Promise<void>
}): Promise<{ filepath: string; deletedCount: number }> {
  const filepath = await atomicWriteFile({
    dir: options.migrationsDir,
    filename: options.filename,
    content: options.content,
    allowOverwrite: false,
    runShell: options.runShell,
    writeFile: options.writeFile,
    deleteFile: options.deleteFile,
  })

  const toDelete = options.sourceFiles
    .map(f => f.name)
    .filter(f => f !== options.filename)
  const deleteFile = options.deleteFile ?? (path => Bun.file(path).delete())
  const deleted: string[] = []
  for (let i = 0; i < toDelete.length; i++) {
    const f = toDelete[i] as string
    try {
      await deleteFile(`${options.migrationsDir}/${f}`)
      deleted.push(f)
    } catch (err) {
      const remaining = toDelete.slice(i)
      throw new Error(
        `Baseline was published to ${filepath}, but cleanup of source migrations failed at ${f}: ` +
          `${err instanceof Error ? err.message : String(err)}. ` +
          `Deleted (${deleted.length}): [${deleted.join(", ")}]. ` +
          `Remaining (${remaining.length}): [${remaining.join(", ")}].`,
      )
    }
  }
  return { filepath, deletedCount: deleted.length }
}

export async function stageAndVerifyBaseline(options: {
  filename: string
  baseline: string
  sourceFiles: ReadonlyArray<{ name: string; sql: string }>
  migrationsDir?: string
  tempDir?: string
  configPath?: string
  projectRef?: string
  skipVerify?: boolean
  isCi?: boolean
  runShell?: ShellRunner
  writeFile?: (path: string, content: string) => Promise<number | void>
  verifyDiff?: (args: {
    filename: string
    baseline: string
    projectRef: string
    configPath: string
  }) => Promise<void>
  deleteFile?: (filepath: string) => Promise<void>
}): Promise<{ filepath: string; deletedCount: number; unverified: boolean }> {
  const migrationsDir = options.migrationsDir ?? MIGRATIONS_DIR
  const tempDir = options.tempDir ?? "supabase/.temp"
  const configPath = options.configPath ?? "supabase/config.toml"
  const skipVerify = options.skipVerify ?? false
  const isCi = options.isCi ?? Boolean(process.env.CI)
  const runShell = options.runShell ?? defaultShellRunner

  if (skipVerify && isCi) {
    throw new Error(
      "--skip-verify is forbidden in CI; schema diff verification must run.",
    )
  }

  if (skipVerify) {
    console.warn(
      "  ! UNVERIFIED SNAPSHOT (--skip-verify): schema diff verification skipped; " +
        "supabase/migrations/ and remote ledger were not modified.",
    )
    const mkdirRes = runShell(["mkdir", "-p", tempDir])
    if (mkdirRes.exitCode !== 0) {
      throw new Error(
        `Failed to create temp directory (${tempDir}, exit ${mkdirRes.exitCode}): ${mkdirRes.stderr.trim()}`,
      )
    }
    const draftContent =
      `-- UNVERIFIED SNAPSHOT (--skip-verify): schema diff verification was skipped.\n` +
      options.baseline
    const draftPath = await atomicWriteFile({
      dir: tempDir,
      filename: "unverified_baseline_schema.sql",
      content: draftContent,
      allowOverwrite: true,
      runShell,
      writeFile: options.writeFile,
      deleteFile: options.deleteFile,
    })
    return { filepath: draftPath, deletedCount: 0, unverified: true }
  }

  if (!options.projectRef) {
    throw new Error("Missing verified projectRef for schema diff verification.")
  }

  const expectedBaselineHash = Bun.hash(options.baseline)
  const expectedHashes = new Map(
    options.sourceFiles.map(f => [f.name, Bun.hash(f.sql)]),
  )

  const verifyDiff =
    options.verifyDiff ??
    (args =>
      verifyBaselineDiff({
        filename: args.filename,
        baseline: args.baseline,
        projectRef: args.projectRef,
        configPath: args.configPath,
        runShell,
      }))
  await verifyDiff({
    filename: options.filename,
    baseline: options.baseline,
    projectRef: options.projectRef,
    configPath,
  })

  await assertSourceFilesUnchanged(
    migrationsDir,
    options.filename,
    options.sourceFiles,
    expectedHashes,
  )
  if (Bun.hash(options.baseline) !== expectedBaselineHash) {
    throw new Error("Baseline bytes changed unexpectedly before publish.")
  }

  const { filepath, deletedCount } = await publishAndCleanupBaseline({
    migrationsDir,
    filename: options.filename,
    content: options.baseline,
    sourceFiles: options.sourceFiles,
    runShell,
    writeFile: options.writeFile,
    deleteFile: options.deleteFile,
  })
  return { filepath, deletedCount, unverified: false }
}

async function main() {
  const dryRun = process.argv.includes("--dry-run")
  const skipVerify = process.argv.includes("--skip-verify")
  const repairOnly =
    process.argv.includes("--repair-only") || process.argv.includes("--apply")

  if (repairOnly) {
    await runRepairOnly(dryRun)
    return
  }

  console.log("Snapshot: squashing migrations into one baseline.\n")

  // 1. Environment & target identity
  const env = loadEnv()
  const projectRef = await resolveVerifiedProjectRef(env.supabaseUrl)
  console.log(`Source: ${env.supabaseUrl} (ref: ${projectRef})`)

  // 2. Schema dump from linked DB
  console.log("\n[1/5] Dumping schema from linked project...")
  const ddlBody = await dumpSchema()
  console.log(`  ${ddlBody.length} bytes of DDL captured.`)

  // Every table the dump declares must have been classified as carried or
  // transient. Unclassified means nobody has decided whether its rows belong in
  // a baseline, and the default outcome of not deciding is silent data loss.
  const unclassified = unclassifiedTables(tablesFromDdl(ddlBody))
  if (unclassified.length > 0) {
    throw new Error(
      `Unclassified table(s): ${unclassified.join(", ")}.\n` +
        `Add each to CARRIED_TABLES (configuration, safe in every environment) ` +
        `or TRANSIENT_TABLES (belongs to one environment) in scripts/db/snapshot.ts. ` +
        `Refusing to snapshot rather than drop data nobody decided about.`,
    )
  }

  // 3. Config data from linked DB
  console.log("\n[2/5] Fetching carried config tables...")
  const tableData = await Promise.all(
    CARRIED_TABLES.map(async table => ({
      table,
      rows: await fetchConfigTable(env, table),
    })),
  )

  // 4. Compose and write baseline
  console.log("\n[3/5] Composing baseline...")
  const preamble = composePreamble()

  // The migrations about to be deleted are read for their top-level DML and DO
  // blocks first. Without this the squash keeps every object and loses every
  // data migration and every proof block that came with them.
  const migrationFiles = await Promise.all(
    (await listMigrationFiles()).map(async name => ({
      name,
      sql: await Bun.file(`${MIGRATIONS_DIR}/${name}`).text(),
    })),
  )
  const migrationCarry = carryFromMigrations(migrationFiles)
  console.log(
    `  Carried ${migrationCarry.count} statement(s) from ${migrationFiles.length} migration(s).`,
  )
  for (const stmt of migrationCarry.needsReview) {
    console.warn(`  ! no ON CONFLICT, review: ${stmt.slice(0, 90)}…`)
  }

  const carriedDml = [
    generateCarriedInserts(tableData),
    "",
    migrationCarry.block,
  ].join("\n")
  const baseline = composeBaseline(preamble, ddlBody, carriedDml)
  const filename = baselineFilename()
  const baselineVersion = versionFromFilename(filename)
  const filepath = `${MIGRATIONS_DIR}/${filename}`

  const oldFiles = await listMigrationFiles()
  const toDelete = oldFiles.filter(f => f !== filename)

  let unverified = skipVerify
  if (dryRun) {
    if (skipVerify) {
      console.log(
        `  Would write unverified draft (${baseline.length} bytes) to supabase/.temp/unverified_baseline_schema.sql`,
      )
      console.log(
        "  Would leave supabase/migrations/ and remote ledger untouched.",
      )
    } else {
      console.log(`  Would write ${baseline.length} bytes to ${filepath}`)
      console.log(
        `  Would verify baseline via \`supabase db diff --remote=${projectRef} --schema public\` in isolated workdir`,
      )
      console.log("\n[4/5] Cleaning local migrations...")
      console.log(
        `  Would delete ${toDelete.length} files, keeping ${filename}`,
      )
    }
  } else {
    console.log("\n[3b/5] Verifying generated baseline schema parity...")
    const staged = await stageAndVerifyBaseline({
      filename,
      baseline,
      sourceFiles: migrationFiles,
      migrationsDir: MIGRATIONS_DIR,
      projectRef,
      skipVerify,
    })
    unverified = staged.unverified
    if (unverified) {
      console.log(
        `  Wrote unverified draft (${baseline.length} bytes) to ${staged.filepath}`,
      )
      console.log(
        "  supabase/migrations/ was NOT modified and this draft is not usable until verified.",
      )
    } else {
      console.log(`  Wrote ${baseline.length} bytes to ${staged.filepath}`)
      console.log("\n[4/5] Cleaning local migrations...")
      console.log(`  Deleted ${staged.deletedCount} files. Kept: ${filename}`)
    }
  }

  // 6. Repair the remote ledger so it holds exactly one row: the baseline.
  if (unverified) {
    console.log(
      "\n[5/5] Skipping remote ledger repair (--skip-verify): repo and remote remain in sync.",
    )
  } else {
    console.log("\n[5/5] Repairing remote ledger...")
    console.log("  Fetching current ledger from linked project...")
    try {
      await repairRemoteLedger({ baselineVersion, dryRun })
    } catch (err) {
      if (dryRun) throw err
      throw new Error(
        `Baseline ${filename} was already published and source migrations were deleted, ` +
          `but remote ledger repair failed (remote ledger may be partially updated): ` +
          `${err instanceof Error ? err.message : String(err)}. ` +
          `Verify target link and run \`bun scripts/db/snapshot.ts --repair-only\` to finish reconciling the ledger.`,
      )
    }
  }

  console.log("\nSnapshot complete.")
  if (dryRun) {
    console.log("(Dry run — nothing was written or repaired.)")
  }
}

// Run when executed directly.
if (import.meta.main) {
  main().catch((err: unknown) => {
    console.error("Snapshot failed:", err)
    process.exit(1)
  })
}
