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

import { lstatSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, resolve } from "node:path"
import { createInterface } from "node:readline/promises"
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
  "payment_attempts",
  "payment_outbox",
  "unmatched_mpesa_callbacks",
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
  "payment_attempts",
  "payment_outbox",
  "unmatched_mpesa_callbacks",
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

function isSqlIdentChar(ch: string | undefined): boolean {
  return ch !== undefined && /[A-Za-z0-9_$]/.test(ch)
}

function readBlockCommentEnd(sql: string, start: number): number {
  let depth = 1
  let i = start + 2
  while (i < sql.length) {
    if (sql[i] === "/" && sql[i + 1] === "*") {
      depth += 1
      i += 2
      continue
    }
    if (sql[i] === "*" && sql[i + 1] === "/") {
      depth -= 1
      i += 2
      if (depth === 0) return i
      continue
    }
    i += 1
  }
  throw new Error(
    "Unterminated SQL block comment while filtering carried migration DML.",
  )
}

function readSingleQuoteEnd(
  sql: string,
  quoteStart: number,
  escapeBackslash: boolean,
): number {
  let i = quoteStart + 1
  while (i < sql.length) {
    if (escapeBackslash && sql[i] === "\\") {
      if (i + 1 >= sql.length) break
      i += 2
      continue
    }
    if (sql[i] === "'") {
      if (sql[i + 1] === "'") {
        i += 2
        continue
      }
      return i + 1
    }
    i += 1
  }
  throw new Error(
    "Unterminated SQL string literal while filtering carried migration DML.",
  )
}

function readDoubleQuoteEnd(sql: string, quoteStart: number): number {
  let i = quoteStart + 1
  while (i < sql.length) {
    if (sql[i] === '"') {
      if (sql[i + 1] === '"') {
        i += 2
        continue
      }
      return i + 1
    }
    i += 1
  }
  throw new Error(
    "Unterminated SQL quoted identifier while filtering carried migration DML.",
  )
}

function matchDollarTag(sql: string, start: number): string | null {
  const m = /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(start))
  return m ? m[0] : null
}

function readDollarQuoteEnd(sql: string, start: number, tag: string): number {
  const endIdx = sql.indexOf(tag, start + tag.length)
  if (endIdx === -1) {
    throw new Error(
      `Unterminated SQL dollar-quoted literal (${tag}) while filtering carried migration DML.`,
    )
  }
  return endIdx + tag.length
}

const E_STRING_ESCAPES: Record<string, string> = {
  n: "\n",
  r: "\r",
  t: "\t",
  b: "\b",
  f: "\f",
}

function unescapeSingleQuotedBody(
  raw: string,
  escapeBackslash: boolean,
): string {
  let out = ""
  let i = 0
  while (i < raw.length) {
    if (escapeBackslash && raw[i] === "\\" && i + 1 < raw.length) {
      const esc = raw[i + 1] as string
      out += E_STRING_ESCAPES[esc] ?? esc
      i += 2
      continue
    }
    if (raw[i] === "'" && raw[i + 1] === "'") {
      out += "'"
      i += 2
      continue
    }
    out += raw[i]
    i += 1
  }
  return out
}

function skipFragmentBlockComment(fragment: string, start: number): number {
  let depth = 1
  let j = start + 2
  while (j < fragment.length && depth > 0) {
    if (fragment[j] === "/" && fragment[j + 1] === "*") {
      depth += 1
      j += 2
    } else if (fragment[j] === "*" && fragment[j + 1] === "/") {
      depth -= 1
      j += 2
    } else {
      j += 1
    }
  }
  return j
}

function skipFragmentSingleQuote(fragment: string, start: number): number {
  let j = start + 1
  while (j < fragment.length) {
    if (fragment[j] === "'") {
      if (fragment[j + 1] === "'") {
        j += 2
        continue
      }
      return j + 1
    }
    j += 1
  }
  return j
}

function skipFragmentEQuote(fragment: string, start: number): number {
  let j = start + 2
  while (j < fragment.length) {
    if (fragment[j] === "\\" && j + 1 < fragment.length) {
      j += 2
    } else if (fragment[j] === "'" && fragment[j + 1] === "'") {
      j += 2
    } else if (fragment[j] === "'") {
      return j + 1
    } else {
      j += 1
    }
  }
  return j
}

function skipFragmentDoubleQuote(fragment: string, start: number): number {
  let j = start + 1
  while (j < fragment.length) {
    if (fragment[j] === '"' && fragment[j + 1] === '"') {
      j += 2
    } else if (fragment[j] === '"') {
      return j + 1
    } else {
      j += 1
    }
  }
  return j
}

function skipFragmentLiteralOrIdent(
  fragment: string,
  i: number,
): number | null {
  const ch = fragment[i]
  const prev = i > 0 ? fragment[i - 1] : undefined
  if (
    (ch === "e" || ch === "E") &&
    fragment[i + 1] === "'" &&
    !isSqlIdentChar(prev)
  ) {
    return skipFragmentEQuote(fragment, i)
  }
  if (ch === "'") return skipFragmentSingleQuote(fragment, i)
  if (ch === '"') return skipFragmentDoubleQuote(fragment, i)
  if (ch === "$" && !isSqlIdentChar(prev)) {
    const tag = matchDollarTag(fragment, i)
    if (tag) {
      const endIdx = fragment.indexOf(tag, i + tag.length)
      return endIdx === -1 ? fragment.length : endIdx + tag.length
    }
  }
  return null
}

function stripSqlCommentsInFragment(fragment: string): string {
  const out: string[] = []
  let i = 0
  while (i < fragment.length) {
    const ch = fragment[i]
    if (ch === "-" && fragment[i + 1] === "-") {
      const nl = fragment.indexOf("\n", i + 2)
      out.push(" ")
      i = nl === -1 ? fragment.length : nl + 1
    } else if (ch === "/" && fragment[i + 1] === "*") {
      out.push(" ")
      i = skipFragmentBlockComment(fragment, i)
    } else {
      const litEnd = skipFragmentLiteralOrIdent(fragment, i)
      if (litEnd !== null) {
        out.push(fragment.slice(i, litEnd))
        i = litEnd
      } else {
        out.push(ch as string)
        i += 1
      }
    }
  }
  return out.join("")
}

type SqlScanStep = { nextIdx: number; emitted: string }

function scanSqlComment(sql: string, i: number): SqlScanStep | null {
  const ch = sql[i]
  if (ch === "-" && sql[i + 1] === "-") {
    const nl = sql.indexOf("\n", i + 2)
    return { nextIdx: nl === -1 ? sql.length : nl + 1, emitted: " " }
  }
  if (ch === "/" && sql[i + 1] === "*") {
    return { nextIdx: readBlockCommentEnd(sql, i), emitted: " " }
  }
  return null
}

function scanSqlQuotedOrDollar(
  sql: string,
  i: number,
  retainExecuteBody: boolean,
): SqlScanStep | null {
  const ch = sql[i]
  const prev = i > 0 ? sql[i - 1] : undefined
  if (
    (ch === "e" || ch === "E") &&
    sql[i + 1] === "'" &&
    !isSqlIdentChar(prev)
  ) {
    const end = readSingleQuoteEnd(sql, i + 1, true)
    const emitted = retainExecuteBody
      ? ` ${stripSqlCommentsInFragment(unescapeSingleQuotedBody(sql.slice(i + 2, end - 1), true))} `
      : " "
    return { nextIdx: end, emitted }
  }
  if (ch === "'") {
    const end = readSingleQuoteEnd(sql, i, false)
    const emitted = retainExecuteBody
      ? ` ${stripSqlCommentsInFragment(unescapeSingleQuotedBody(sql.slice(i + 1, end - 1), false))} `
      : " "
    return { nextIdx: end, emitted }
  }
  if (ch === '"') {
    const end = readDoubleQuoteEnd(sql, i)
    return { nextIdx: end, emitted: sql.slice(i, end) }
  }
  if (ch === "$" && !isSqlIdentChar(prev)) {
    const tag = matchDollarTag(sql, i)
    if (tag) {
      const end = readDollarQuoteEnd(sql, i, tag)
      const body = sql.slice(i + tag.length, end - tag.length)
      return {
        nextIdx: end,
        emitted: retainExecuteBody
          ? ` ${stripSqlCommentsInFragment(body)} `
          : " ",
      }
    }
  }
  return null
}

export function stripSqlCommentsAndLiterals(
  sql: string,
  options?: { keepExecuteLiterals?: boolean },
): string {
  const keepLiterals = options?.keepExecuteLiterals ?? false
  const out: string[] = []
  let i = 0
  while (i < sql.length) {
    const commentStep = scanSqlComment(sql, i)
    if (commentStep) {
      out.push(commentStep.emitted)
      i = commentStep.nextIdx
      continue
    }
    const quotedStep = scanSqlQuotedOrDollar(sql, i, keepLiterals)
    if (quotedStep) {
      out.push(quotedStep.emitted)
      i = quotedStep.nextIdx
      continue
    }
    out.push(sql[i] as string)
    i += 1
  }
  return out.join("")
}

function skipWsAndCommentsWithNewline(
  stmt: string,
  start: number,
): { nextIdx: number; sawNewline: boolean } {
  let i = start
  let sawNewline = false
  while (i < stmt.length) {
    const commentStep = scanSqlComment(stmt, i)
    if (commentStep) {
      if (stmt.slice(i, commentStep.nextIdx).includes("\n")) {
        sawNewline = true
      }
      i = commentStep.nextIdx
      continue
    }
    if (/\s/.test(stmt[i] as string)) {
      if (stmt[i] === "\n") sawNewline = true
      i += 1
      continue
    }
    break
  }
  return { nextIdx: i, sawNewline }
}

function readSingleQuotedWithContinuations(
  stmt: string,
  start: number,
  escapeBackslash: boolean,
): string {
  let i = start
  let body = ""
  let first = true
  while (i < stmt.length) {
    if (!first) {
      const gap = skipWsAndCommentsWithNewline(stmt, i)
      if (!gap.sawNewline || stmt[gap.nextIdx] !== "'") break
      i = gap.nextIdx
    }
    const end = readSingleQuoteEnd(stmt, i, escapeBackslash)
    body += unescapeSingleQuotedBody(
      stmt.slice(i + 1, end - 1),
      escapeBackslash,
    )
    i = end
    first = false
  }
  return body
}

function unwrapDoBlockBody(stmt: string): string | null {
  let i = 0
  while (i < stmt.length) {
    const commentStep = scanSqlComment(stmt, i)
    if (commentStep) {
      i = commentStep.nextIdx
      continue
    }
    const ch = stmt[i]
    const prev = i > 0 ? stmt[i - 1] : undefined
    if (
      (ch === "e" || ch === "E") &&
      stmt[i + 1] === "'" &&
      !isSqlIdentChar(prev)
    ) {
      return readSingleQuotedWithContinuations(stmt, i + 1, true)
    }
    if (ch === "'") {
      return readSingleQuotedWithContinuations(stmt, i, false)
    }
    if (ch === "$" && !isSqlIdentChar(prev)) {
      const tag = matchDollarTag(stmt, i)
      if (tag) {
        const end = readDollarQuoteEnd(stmt, i, tag)
        return stmt.slice(i + tag.length, end - tag.length)
      }
    }
    i += 1
  }
  return null
}

export function stripCarriedStatement(stmt: string): string {
  const doBody = /^do\b/i.test(stmt.trimStart())
    ? unwrapDoBlockBody(stmt)
    : null
  if (doBody === null) return stripSqlCommentsAndLiterals(stmt)
  const withoutLiterals = stripSqlCommentsAndLiterals(doBody)
  if (!/\bexecute\b/i.test(withoutLiterals)) return withoutLiterals
  return stripSqlCommentsAndLiterals(doBody, { keepExecuteLiterals: true })
}

function targetsCarriedTable(cleanStmt: string): boolean {
  return CARRIED_TABLES.some(t => {
    const unquoted = new RegExp(
      `\\b(?:into|from|update)\\s+(?:(?:public|%I|%s)\\.|"public"\\.)?(?<!")${t}(?!")\\b`,
      "i",
    )
    const quoted = new RegExp(
      `\\b(?:[Ii][Nn][Tt][Oo]|[Ff][Rr][Oo][Mm]|[Uu][Pp][Dd][Aa][Tt][Ee])\\s+(?:(?:[Pp][Uu][Bb][Ll][Ii][Cc]|"public"|%I|%s)\\.)?"${t}"`,
    )
    return unquoted.test(cleanStmt) || quoted.test(cleanStmt)
  })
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
      const cleanStmt = stripCarriedStatement(stmt)
      if (targetsCarriedTable(cleanStmt)) continue
      if (RETIRED_SQL_REFS.test(cleanStmt)) continue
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
  projectRef: string,
): { revert: string[]; apply: string[]; commands: string[][] } {
  if (!projectRef.trim()) {
    throw new Error("Missing verified projectRef for ledger repair.")
  }
  const remoteVersions = ledger.map(e => e.remote).filter(v => v !== "")

  const revert = remoteVersions.filter(v => v !== baselineVersion)
  const alreadyApplied = remoteVersions.includes(baselineVersion)
  const apply = alreadyApplied ? [] : [baselineVersion]

  const commands: string[][] = []
  if (revert.length > 0) {
    commands.push([
      "migration",
      "repair",
      "--yes",
      `--remote=${projectRef}`,
      "--status",
      "reverted",
      ...revert,
    ])
  }
  if (apply.length > 0) {
    commands.push([
      "migration",
      "repair",
      "--yes",
      `--remote=${projectRef}`,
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

function loadSupabaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!url) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL in environment. " +
        "Load .env or export it before running the snapshot.",
    )
  }
  return url
}

function loadEnv(): Env {
  const url = loadSupabaseUrl()
  const key = process.env.SUPABASE_SECRET_KEY
  if (!key) {
    throw new Error(
      "Missing SUPABASE_SECRET_KEY in environment. " +
        "Load .env or export it before running the snapshot.",
    )
  }
  return { supabaseUrl: url, serviceRoleKey: key }
}

// ── I/O: schema dump ────────────────────────────────────────────────────────

async function dumpSchema(projectRef: string): Promise<string> {
  const proc = Bun.spawn(
    [
      "bunx",
      "supabase",
      "db",
      "dump",
      `--remote=${projectRef}`,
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
      `Schema dump looks empty — no CREATE TABLE found for project ${projectRef}.`,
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

async function fetchRemoteLedger(projectRef: string): Promise<LedgerEntry[]> {
  const proc = Bun.spawn(
    [
      "bunx",
      "supabase",
      "migration",
      "list",
      `--remote=${projectRef}`,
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

  return parseRemoteLedgerJson(stdout)
}

export function parseRemoteLedgerJson(stdout: string): LedgerEntry[] {
  // The CLI writes "Connecting to remote database..." to stdout before the
  // JSON. Find the JSON object start.
  const jsonStart = stdout.indexOf("{")
  if (jsonStart === -1) {
    throw new Error(
      `migration list returned no JSON. Raw output:\n${stdout.slice(0, 500)}`,
    )
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(stdout.slice(jsonStart))
  } catch (err) {
    throw new Error(
      `migration list returned invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
    )
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("migrations" in parsed) ||
    !Array.isArray((parsed as { migrations: unknown }).migrations)
  ) {
    throw new Error(
      "migration list JSON has unexpected shape: missing `migrations` array.",
    )
  }

  const entries = (parsed as { migrations: unknown[] }).migrations
  for (const [idx, entry] of entries.entries()) {
    if (
      typeof entry !== "object" ||
      entry === null ||
      typeof (entry as { remote?: unknown }).remote !== "string" ||
      typeof (entry as { local?: unknown }).local !== "string"
    ) {
      throw new Error(
        `migration list JSON has malformed entry at index ${idx}: expected string \`local\` and \`remote\`.`,
      )
    }
  }

  return entries as LedgerEntry[]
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
export type ApprovalRequest = {
  action: "publish-baseline" | "repair-ledger"
  projectRef: string
  summary: string
}

export type ConfirmApprovalFn = (req: ApprovalRequest) => Promise<boolean>

export function buildConfirmApproval(options: {
  yes: boolean
  isTty?: boolean
  promptFn?: (question: string) => Promise<string>
}): ConfirmApprovalFn {
  return async req => {
    if (options.yes) return true
    const isTty = options.isTty ?? (process.stdin.isTTY && process.stdout.isTTY)
    if (!isTty) {
      throw new Error(
        `Refusing ${req.action} on ${req.projectRef} in non-interactive mode without --yes.`,
      )
    }
    console.log(`\n${req.summary}`)
    if (options.promptFn) {
      const ans = await options.promptFn("Proceed? [y/N] ")
      return ["y", "yes"].includes(ans.trim().toLowerCase())
    }
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    })
    try {
      const ans = await rl.question("Proceed? [y/N] ")
      return ["y", "yes"].includes(ans.trim().toLowerCase())
    } finally {
      rl.close()
    }
  }
}

export async function repairRemoteLedger(options: {
  baselineVersion: string
  dryRun: boolean
  projectRef: string
  yes?: boolean
  confirmApproval?: ConfirmApprovalFn | undefined
  fetchLedger?: ((projectRef: string) => Promise<LedgerEntry[]>) | undefined
  execRepair?: ((argv: string[]) => Promise<void>) | undefined
}): Promise<void> {
  const fetchLedger = options.fetchLedger ?? fetchRemoteLedger
  const execRepair = options.execRepair ?? executeRepairCommand

  const ledger = await fetchLedger(options.projectRef)
  const remoteCount = ledger.filter(e => e.remote !== "").length
  console.log(`  ${remoteCount} versions in remote ledger.`)

  const plan = planLedgerCollapse(
    ledger,
    options.baselineVersion,
    options.projectRef,
  )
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

  const confirm =
    options.confirmApproval ??
    buildConfirmApproval({ yes: options.yes ?? false })
  const approved = await confirm({
    action: "repair-ledger",
    projectRef: options.projectRef,
    summary:
      `About to repair remote migration ledger on ${options.projectRef}:\n` +
      `  Baseline version: ${options.baselineVersion}\n` +
      `  Revert (${plan.revert.length}): ${plan.revert.join(", ") || "none"}\n` +
      `  Apply (${plan.apply.length}): ${plan.apply.join(", ") || "none"}`,
  })
  if (!approved) {
    throw new Error(
      `Aborted remote ledger repair on ${options.projectRef} (operator declined).`,
    )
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
    yes?: boolean
    confirmApproval?: ConfirmApprovalFn | undefined
    loadSupabaseUrlFn?: (() => string) | undefined
    verifyRefFn?: ((url: string) => Promise<string>) | undefined
    findBaselineFn?:
      | (() => Promise<{ filename: string; version: string }>)
      | undefined
    fetchLedger?: ((projectRef: string) => Promise<LedgerEntry[]>) | undefined
    execRepair?: ((argv: string[]) => Promise<void>) | undefined
  },
): Promise<void> {
  console.log("Snapshot: repairing remote ledger to match existing baseline.\n")
  const supabaseUrl = (deps?.loadSupabaseUrlFn ?? loadSupabaseUrl)()
  const projectRef = await (deps?.verifyRefFn ?? resolveVerifiedProjectRef)(
    supabaseUrl,
  )
  console.log(`Target: ${supabaseUrl} (ref: ${projectRef})`)

  const { filename, version: baselineVersion } = await (
    deps?.findBaselineFn ?? findBaselineVersion
  )()
  console.log(`Baseline file: ${filename} (version ${baselineVersion})`)

  console.log(`\nFetching current ledger from ${projectRef}...`)
  await repairRemoteLedger({
    baselineVersion,
    dryRun,
    projectRef,
    yes: deps?.yes ?? false,
    confirmApproval: deps?.confirmApproval,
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

const ANSI_ESC = String.fromCodePoint(0x1b)
const ANSI_BEL = String.fromCodePoint(0x07)
const ANSI_CSI_RE = new RegExp(`${ANSI_ESC}\\[[0-9;?]*[A-Za-z]`, "g")
const ANSI_OSC_BEL_RE = new RegExp(
  `${ANSI_ESC}\\][^${ANSI_BEL}]*${ANSI_BEL}`,
  "g",
)

const ANSI_OSC_ST_RE = new RegExp(
  `${ANSI_ESC}\\][^\\n\\r]*?${ANSI_ESC}\\\\`,
  "g",
)

function stripAnsiAndControl(text: string): string {
  // Strip CSI/OSC (BEL and ST) ANSI escape sequences and carriage returns.
  return text
    .replace(ANSI_CSI_RE, "")
    .replace(ANSI_OSC_BEL_RE, "")
    .replace(ANSI_OSC_ST_RE, "")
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

const SCRATCH_DIR_PREFIX = "pedie-snapshot-diff."
const SCRATCH_BASENAME_RE = /^pedie-snapshot-diff\.[A-Za-z0-9]{6}$/

function isValidScratchPath(rawOut: string, tmpRoot: string): boolean {
  if (
    rawOut === "" ||
    rawOut.includes("\n") ||
    rawOut.includes("\r") ||
    !rawOut.startsWith("/") ||
    rawOut === "/"
  ) {
    return false
  }
  return (
    !rawOut.split("/").includes("..") &&
    dirname(rawOut) === tmpRoot &&
    SCRATCH_BASENAME_RE.test(basename(rawOut))
  )
}

function createScratchDir(runShell: ShellRunner): string {
  const tmpRoot = resolve(tmpdir())
  let mktemp: ShellCmdResult
  try {
    mktemp = runShell([
      "mktemp",
      "-d",
      `${tmpRoot}/${SCRATCH_DIR_PREFIX}XXXXXX`,
    ])
  } catch (err) {
    throw new Error(
      `Failed to create scratch directory for schema diff: ${err instanceof Error ? err.message : String(err)}`,
    )
  }
  const rawOut = mktemp.stdout.replace(/\r?\n$/, "")
  if (mktemp.exitCode !== 0 || !isValidScratchPath(rawOut, tmpRoot)) {
    throw new Error(
      `Failed to create scratch directory for schema diff (exit ${mktemp.exitCode}): ${mktemp.stderr.trim() || rawOut}`,
    )
  }
  if (runShell === defaultShellRunner) {
    const st = lstatSync(rawOut)
    if (!st.isDirectory() || st.isSymbolicLink()) {
      throw new Error(
        `mktemp did not return a non-symlink directory: ${rawOut}`,
      )
    }
  }
  return rawOut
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
  runShell?: ShellRunner | undefined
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
  runShell?: ShellRunner | undefined
  writeFile?:
    | ((path: string, content: string) => Promise<number | void>)
    | undefined
  deleteFile?: ((path: string) => Promise<void>) | undefined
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
  runShell?: ShellRunner | undefined
  writeFile?:
    | ((path: string, content: string) => Promise<number | void>)
    | undefined
  deleteFile?: ((filepath: string) => Promise<void>) | undefined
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

async function requirePublishApproval(args: {
  projectRef: string
  filename: string
  sourceCount: number
  yes: boolean
  confirmApproval?: ConfirmApprovalFn | undefined
}): Promise<void> {
  const confirm =
    args.confirmApproval ?? buildConfirmApproval({ yes: args.yes })
  const approved = await confirm({
    action: "publish-baseline",
    projectRef: args.projectRef,
    summary:
      `About to publish baseline ${args.filename} and delete ` +
      `${args.sourceCount} local migration(s) for ${args.projectRef}.`,
  })
  if (!approved) {
    throw new Error(
      `Aborted baseline publish for ${args.projectRef} (operator declined).`,
    )
  }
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
  yes?: boolean
  confirmApproval?: ConfirmApprovalFn | undefined
  runShell?: ShellRunner | undefined
  writeFile?:
    | ((path: string, content: string) => Promise<number | void>)
    | undefined
  verifyDiff?: (args: {
    filename: string
    baseline: string
    projectRef: string
    configPath: string
  }) => Promise<void>
  deleteFile?: ((filepath: string) => Promise<void>) | undefined
}): Promise<{ filepath: string; deletedCount: number; unverified: boolean }> {
  const migrationsDir = options.migrationsDir ?? MIGRATIONS_DIR
  const tempDir = options.tempDir ?? "supabase/.temp"
  const configPath = options.configPath ?? "supabase/config.toml"
  const skipVerify = options.skipVerify ?? false
  const isCi = options.isCi ?? isCiEnv(process.env)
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

  await requirePublishApproval({
    projectRef: options.projectRef,
    filename: options.filename,
    sourceCount: options.sourceFiles.length,
    yes: options.yes ?? false,
    confirmApproval: options.confirmApproval,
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

const KNOWN_CLI_FLAGS = new Set([
  "--dry-run",
  "--skip-verify",
  "--repair-only",
  "--apply",
  "--yes",
])

export function isCiEnv(
  env: Record<string, string | undefined> = process.env,
): boolean {
  const raw = (env.CI ?? "").trim().toLowerCase()
  return raw !== "" && raw !== "false" && raw !== "0"
}

export type SnapshotCliFlags = {
  dryRun: boolean
  skipVerify: boolean
  repairOnly: boolean
  yes: boolean
  isCi: boolean
}

export function parseSnapshotCliArgs(
  args: readonly string[],
  env: Record<string, string | undefined> = process.env,
): SnapshotCliFlags {
  const unknown = args.filter(arg => !KNOWN_CLI_FLAGS.has(arg))
  if (unknown.length > 0) {
    throw new Error(
      `Unknown CLI argument(s): ${unknown.join(", ")}. ` +
        `Allowed flags: ${[...KNOWN_CLI_FLAGS].join(", ")}`,
    )
  }

  const dryRun = args.includes("--dry-run")
  const skipVerify = args.includes("--skip-verify")
  const repairOnly = args.includes("--repair-only") || args.includes("--apply")
  const yes = args.includes("--yes")
  const isCi = isCiEnv(env)

  if (skipVerify && repairOnly) {
    throw new Error(
      "Cannot combine --skip-verify with --repair-only or --apply.",
    )
  }
  if (skipVerify && isCi) {
    throw new Error(
      "--skip-verify is forbidden in CI; schema diff verification must run.",
    )
  }

  return { dryRun, skipVerify, repairOnly, yes, isCi }
}

type SnapshotCliDeps = {
  env?: Record<string, string | undefined>
  confirmApprovalFn?: ConfirmApprovalFn | undefined
  loadSupabaseUrlFn?: (() => string) | undefined
  loadEnvFn?: (() => Env) | undefined
  verifyRefFn?: ((url: string) => Promise<string>) | undefined
  dumpSchemaFn?: ((projectRef: string) => Promise<string>) | undefined
  fetchConfigTableFn?:
    | ((env: Env, table: string) => Promise<ConfigRow[]>)
    | undefined
  listMigrationFilesFn?: (() => Promise<string[]>) | undefined
  readMigrationFileFn?: ((name: string) => Promise<string>) | undefined
  findBaselineFn?:
    | (() => Promise<{ filename: string; version: string }>)
    | undefined
  fetchLedgerFn?: ((projectRef: string) => Promise<LedgerEntry[]>) | undefined
  execRepairFn?: ((argv: string[]) => Promise<void>) | undefined
  stageAndVerifyFn?: typeof stageAndVerifyBaseline | undefined
}

export async function runCli(
  args: readonly string[] = process.argv.slice(2),
  deps?: SnapshotCliDeps,
): Promise<void> {
  const flags = parseSnapshotCliArgs(args, deps?.env ?? process.env)

  if (flags.repairOnly) {
    const loadUrlFromEnv = deps?.loadEnvFn
    await runRepairOnly(flags.dryRun, {
      yes: flags.yes,
      confirmApproval: deps?.confirmApprovalFn,
      loadSupabaseUrlFn:
        deps?.loadSupabaseUrlFn ??
        (loadUrlFromEnv ? () => loadUrlFromEnv().supabaseUrl : undefined),
      verifyRefFn: deps?.verifyRefFn,
      findBaselineFn: deps?.findBaselineFn,
      fetchLedger: deps?.fetchLedgerFn,
      execRepair: deps?.execRepairFn,
    })
    return
  }

  await runSnapshotWorkflow(flags, deps)
}

function resolveSnapshotWorkflowDeps(rawDeps?: SnapshotCliDeps) {
  const d = rawDeps ?? {}
  return {
    loadEnvFn: d.loadEnvFn ?? loadEnv,
    verifyRefFn: d.verifyRefFn ?? resolveVerifiedProjectRef,
    dumpSchemaFn: d.dumpSchemaFn ?? dumpSchema,
    fetchConfigTableFn: d.fetchConfigTableFn ?? fetchConfigTable,
    listMigrationFilesFn: d.listMigrationFilesFn ?? listMigrationFiles,
    readMigrationFileFn: d.readMigrationFileFn,
    stageAndVerifyFn: d.stageAndVerifyFn ?? stageAndVerifyBaseline,
    confirmApprovalFn: d.confirmApprovalFn,
    fetchLedgerFn: d.fetchLedgerFn,
    execRepairFn: d.execRepairFn,
  }
}

async function runSnapshotWorkflow(
  flags: SnapshotCliFlags,
  rawDeps?: SnapshotCliDeps,
): Promise<void> {
  const { dryRun, skipVerify, yes, isCi } = flags
  const deps = resolveSnapshotWorkflowDeps(rawDeps)
  console.log("Snapshot: squashing migrations into one baseline.\n")

  // 1. Environment & target identity
  const env = deps.loadEnvFn()
  const projectRef = await deps.verifyRefFn(env.supabaseUrl)
  console.log(`Source: ${env.supabaseUrl} (ref: ${projectRef})`)

  // 2. Schema dump from remote DB
  console.log(`\n[1/5] Dumping schema from ${projectRef}...`)
  const ddlBody = await deps.dumpSchemaFn(projectRef)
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

  // 3. Config data from remote DB
  console.log("\n[2/5] Fetching carried config tables...")
  const tableData = await Promise.all(
    CARRIED_TABLES.map(async table => ({
      table,
      rows: await deps.fetchConfigTableFn(env, table),
    })),
  )

  // 4. Compose and write baseline
  console.log("\n[3/5] Composing baseline...")
  const preamble = composePreamble()

  // The migrations about to be deleted are read for their top-level DML and DO
  // blocks first. Without this the squash keeps every object and loses every
  // data migration and every proof block that came with them.
  const listFiles = deps.listMigrationFilesFn
  const migrationFiles = await loadMigrationSources(
    listFiles,
    deps.readMigrationFileFn,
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

  const oldFiles = await listFiles()
  const toDelete = oldFiles.filter(f => f !== filename)

  const unverified = dryRun
    ? logDryRunPublish({
        baselineLength: baseline.length,
        filepath,
        filename,
        projectRef,
        skipVerify,
        deleteCount: toDelete.length,
      })
    : await executePublishAndCleanup({
        filename,
        baseline,
        migrationFiles,
        projectRef,
        skipVerify,
        isCi,
        yes,
        confirmApprovalFn: deps.confirmApprovalFn,
        stageAndVerifyFn: deps.stageAndVerifyFn,
      })

  await reconcileLedgerAfterPublish({
    unverified,
    baselineVersion,
    dryRun,
    projectRef,
    filename,
    yes,
    confirmApprovalFn: deps.confirmApprovalFn,
    fetchLedgerFn: deps.fetchLedgerFn,
    execRepairFn: deps.execRepairFn,
  })

  console.log("\nSnapshot complete.")
  if (dryRun) {
    console.log("(Dry run — nothing was written or repaired.)")
  }
}

async function loadMigrationSources(
  listFiles: () => Promise<string[]>,
  readFile?: (name: string) => Promise<string>,
): Promise<{ name: string; sql: string }[]> {
  const names = await listFiles()
  return Promise.all(
    names.map(async name => ({
      name,
      sql: readFile
        ? await readFile(name)
        : await Bun.file(`${MIGRATIONS_DIR}/${name}`).text(),
    })),
  )
}

function logDryRunPublish(args: {
  baselineLength: number
  filepath: string
  filename: string
  projectRef: string
  skipVerify: boolean
  deleteCount: number
}): boolean {
  if (args.skipVerify) {
    console.log(
      `  Would write unverified draft (${args.baselineLength} bytes) to supabase/.temp/unverified_baseline_schema.sql`,
    )
    console.log(
      "  Would leave supabase/migrations/ and remote ledger untouched.",
    )
    return true
  }
  console.log(`  Would write ${args.baselineLength} bytes to ${args.filepath}`)
  console.log(
    `  Would verify baseline via \`supabase db diff --remote=${args.projectRef} --schema public\` in isolated workdir`,
  )
  console.log("\n[4/5] Cleaning local migrations...")
  console.log(
    `  Would delete ${args.deleteCount} files, keeping ${args.filename}`,
  )
  return false
}

async function executePublishAndCleanup(args: {
  filename: string
  baseline: string
  migrationFiles: { name: string; sql: string }[]
  projectRef: string
  skipVerify: boolean
  isCi: boolean
  yes: boolean
  confirmApprovalFn?: ConfirmApprovalFn | undefined
  stageAndVerifyFn?: typeof stageAndVerifyBaseline | undefined
}): Promise<boolean> {
  console.log("\n[3b/5] Verifying generated baseline schema parity...")
  const staged = await (args.stageAndVerifyFn ?? stageAndVerifyBaseline)({
    filename: args.filename,
    baseline: args.baseline,
    sourceFiles: args.migrationFiles,
    migrationsDir: MIGRATIONS_DIR,
    projectRef: args.projectRef,
    skipVerify: args.skipVerify,
    isCi: args.isCi,
    yes: args.yes,
    confirmApproval: args.confirmApprovalFn,
  })
  if (staged.unverified) {
    console.log(
      `  Wrote unverified draft (${args.baseline.length} bytes) to ${staged.filepath}`,
    )
    console.log(
      "  supabase/migrations/ was NOT modified and this draft is not usable until verified.",
    )
    return true
  }
  console.log(`  Wrote ${args.baseline.length} bytes to ${staged.filepath}`)
  console.log("\n[4/5] Cleaning local migrations...")
  console.log(`  Deleted ${staged.deletedCount} files. Kept: ${args.filename}`)
  return false
}

async function reconcileLedgerAfterPublish(args: {
  unverified: boolean
  baselineVersion: string
  dryRun: boolean
  projectRef: string
  filename: string
  yes: boolean
  confirmApprovalFn?: ConfirmApprovalFn | undefined
  fetchLedgerFn?: ((projectRef: string) => Promise<LedgerEntry[]>) | undefined
  execRepairFn?: ((argv: string[]) => Promise<void>) | undefined
}): Promise<void> {
  if (args.unverified) {
    console.log(
      "\n[5/5] Skipping remote ledger repair (--skip-verify): repo and remote remain in sync.",
    )
    return
  }
  console.log("\n[5/5] Repairing remote ledger...")
  console.log(`  Fetching current ledger from ${args.projectRef}...`)
  try {
    await repairRemoteLedger({
      baselineVersion: args.baselineVersion,
      dryRun: args.dryRun,
      projectRef: args.projectRef,
      yes: args.yes,
      confirmApproval: args.confirmApprovalFn,
      fetchLedger: args.fetchLedgerFn,
      execRepair: args.execRepairFn,
    })
  } catch (err) {
    if (args.dryRun) throw err
    throw new Error(
      `Baseline ${args.filename} was already published and source migrations were deleted, ` +
        `but remote ledger repair failed (remote ledger may be partially updated): ` +
        `${err instanceof Error ? err.message : String(err)}. ` +
        `Verify target link and run \`bun scripts/db/snapshot.ts --repair-only\` to finish reconciling the ledger.`,
    )
  }
}

// Run when executed directly.
if (import.meta.main) {
  runCli().catch((err: unknown) => {
    console.error("Snapshot failed:", err)
    process.exit(1)
  })
}
