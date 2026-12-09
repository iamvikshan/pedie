/**
 * Collects the top-level DML a schema-only dump drops, so a squash-to-baseline
 * can re-emit it.
 *
 * A `pg_dump --schema-only` reproduces every table, function and policy but not
 * the `INSERT`/`UPDATE`/`DELETE` a migration ran — the RBAC matrix, in this
 * repo. Losing it yields a database where every staff permission check returns
 * false, so the baseline has to carry it forward by hand, and this is the hand.
 *
 * THE HARD PART IS TELLING TOP-LEVEL DML FROM DML INSIDE A FUNCTION BODY. A
 * `SELECT ... FROM role_landing` inside a `$$ ... $$` body is part of a
 * definition the dump already reproduces; collecting it would double it, and
 * collecting a `values` row out of an `INSERT`'s body would emit a fragment
 * that fails to parse. So this is a real scanner that tracks where it is —
 * string literals, line and block comments, and dollar-quote tags — and only
 * ever collects at nesting depth zero. Column position is not a proxy for depth
 * and is not used.
 */

/**
 * What a schema-only dump loses and the baseline has to keep.
 *
 * `do` is here because a proof block is not decoration. The migrations in this
 * repo end with `DO $$ ... raise exception ...$$` blocks that assert the
 * invariants they just established, and a snapshot that drops them produces a
 * baseline nobody checks. Collecting only INSERT/UPDATE/DELETE also silently
 * lost any DATA MIGRATION written procedurally, which is a correctness bug
 * rather than a missing nicety.
 */
const CARRIED = /^(insert|update|delete|do)\b/i

type Scan = {
  /** The statements found at depth zero, trimmed, without the semicolon. */
  statements: string[]
  /** Every statement's leading keyword, for the caller to sanity-check counts. */
  kinds: string[]
}

/**
 * Splits SQL into top-level statements and keeps the DML ones.
 *
 * The scanner walks character by character because every shortcut — split on
 * `;`, match at column zero — breaks on the dollar-quoted bodies this schema is
 * full of. It recognises, and refuses to split inside:
 *   '...'      single-quoted string (with '' escape)
 *   --...      line comment
 *   /* ... *\/  block comment (Postgres does not nest these by default; we do
 *              not either, matching pg_dump output)
 *   $tag$...$tag$  dollar-quoted body, tag matched exactly
 */
export function collectTopLevelDml(sql: string): Scan {
  const statements: string[] = []
  const kinds: string[] = []
  let buf = ""
  let i = 0
  const n = sql.length

  while (i < n) {
    const c = sql[i]

    // Each guarded region (comment, string, dollar body) consumes itself and
    // returns where to resume; `skipRegion` returns i unchanged for a plain
    // character, keeping the branch count out of this loop.
    const stop = skipRegion(sql, i)
    if (stop > i) {
      buf += sql.slice(i, stop)
      i = stop
      continue
    }

    // Statement boundary at depth zero — every region above has been consumed,
    // so a `;` reached here is genuinely top-level.
    if (c === ";") {
      pushIfDml(buf, statements, kinds)
      buf = ""
      i++
      continue
    }

    buf += c
    i++
  }

  // Trailing statement with no closing semicolon.
  pushIfDml(buf, statements, kinds)

  return { statements, kinds }
}

/**
 * If a guarded region opens at `i` — line/block comment, single-quoted string,
 * or dollar-quoted body — returns the index just past its close. Otherwise
 * returns `i`, meaning "ordinary character, handle it in the caller". Pulling
 * the four region kinds out here keeps the scan loop's branch count sane.
 */
function isSqlIdentChar(ch: string | undefined): boolean {
  return ch !== undefined && /[A-Za-z0-9_$]/.test(ch)
}

function findContinuationQuote(sql: string, start: number): number | null {
  let j = start
  let sawNewline = false
  while (j < sql.length) {
    const commentEnd = skipComment(sql, j)
    if (commentEnd > j) {
      if (sql.slice(j, commentEnd).includes("\n")) sawNewline = true
      j = commentEnd
      continue
    }
    if (/\s/.test(sql[j] as string)) {
      if (sql[j] === "\n") sawNewline = true
      j += 1
      continue
    }
    break
  }
  return sawNewline && sql[j] === "'" ? j : null
}

function skipSingleQuoted(
  sql: string,
  quoteStart: number,
  escapeBackslash: boolean,
): number {
  const n = sql.length
  let j = quoteStart + 1
  while (j < n) {
    if (escapeBackslash && sql[j] === "\\") {
      if (j + 1 >= n) return n
      j += 2
      continue
    }
    if (sql[j] === "'") {
      if (sql[j + 1] === "'") {
        j += 2
        continue
      }
      const nextQuote = findContinuationQuote(sql, j + 1)
      if (nextQuote !== null) {
        j = nextQuote + 1
        continue
      }
      return j + 1
    }
    j++
  }
  return n
}

function skipDoubleQuoted(sql: string, quoteStart: number): number {
  const n = sql.length
  let j = quoteStart + 1
  while (j < n) {
    if (sql[j] === '"') {
      if (sql[j + 1] === '"') {
        j += 2
        continue
      }
      return j + 1
    }
    j++
  }
  return n
}

function skipComment(sql: string, i: number): number {
  const n = sql.length
  const c = sql[i]
  const next = sql[i + 1]
  if (c === "-" && next === "-") {
    const end = sql.indexOf("\n", i)
    return end === -1 ? n : end
  }
  if (c === "/" && next === "*") {
    const end = sql.indexOf("*/", i + 2)
    return end === -1 ? n : end + 2
  }
  return i
}

function skipRegion(sql: string, i: number): number {
  const commentEnd = skipComment(sql, i)
  if (commentEnd > i) return commentEnd

  const c = sql[i]
  const prev = i > 0 ? sql[i - 1] : undefined
  if ((c === "e" || c === "E") && sql[i + 1] === "'" && !isSqlIdentChar(prev)) {
    return skipSingleQuoted(sql, i + 1, true)
  }
  if (c === "'") return skipSingleQuoted(sql, i, false)
  if (c === '"') return skipDoubleQuoted(sql, i)
  if (c === "$" && !isSqlIdentChar(prev)) {
    const tag = matchDollarTag(sql, i)
    if (tag !== null) {
      const close = sql.indexOf(tag, i + tag.length)
      return close === -1 ? sql.length : close + tag.length
    }
  }
  return i
}

/**
 * Returns the dollar-quote tag starting at `i` (`$$` or `$name$`), or null if
 * the `$` is not opening one — e.g. a `$1` positional parameter, whose first
 * post-`$` character is a digit and so cannot begin an identifier.
 */
function matchDollarTag(sql: string, i: number): string | null {
  let j = i + 1
  // Identifier chars only; a leading digit means positional param, not a tag.
  while (j < sql.length && /[A-Za-z0-9_]/.test(sql[j] as string)) {
    if (/[0-9]/.test(sql[j] as string) && j === i + 1) return null
    j++
  }
  if (sql[j] === "$") return sql.slice(i, j + 1)
  return null
}

function pushIfDml(raw: string, statements: string[], kinds: string[]): void {
  const trimmed = stripLeadingNoise(raw).trim()
  if (trimmed.length === 0) return
  const m = CARRIED.exec(trimmed)
  if (!m) return
  statements.push(trimmed)
  kinds.push((m[1] as string).toLowerCase())
}

/**
 * Drops leading comments and whitespace so the DML keyword test sees the real
 * first token. A statement often opens with a `-- explanation` line.
 */
function stripLeadingNoise(s: string): string {
  let t = s
  for (;;) {
    const before = t
    t = t.replace(/^\s+/, "")
    if (t.startsWith("--")) {
      const nl = t.indexOf("\n")
      t = nl === -1 ? "" : t.slice(nl + 1)
    } else if (t.startsWith("/*")) {
      const end = t.indexOf("*/")
      t = end === -1 ? "" : t.slice(end + 2)
    }
    if (t === before) return t
  }
}

/**
 * Re-emits collected statements as a carry-forward block, each made safe to
 * replay. A statement already ending in `on conflict ... do nothing` is left
 * alone; the rest are wrapped so the baseline stays idempotent on re-apply.
 * We do NOT rewrite the conflict target — guessing the constraint is how a
 * carry silently swallows rows — so a statement without its own `on conflict`
 * is emitted verbatim and flagged for the author.
 */
export function renderCarry(statements: string[]): {
  block: string
  needsReview: string[]
} {
  const needsReview: string[] = []
  const body = statements
    .map(s => {
      // A DO block is procedural and has no conflict target to name; replay
      // safety is the block's own business. Demanding ON CONFLICT of one would
      // flag every proof block in the repo as suspect.
      if (/^do\b/i.test(s.trim()) && !/\b(insert|update|delete)\b/i.test(s))
        return `${s};`
      if (/on\s+conflict/i.test(s)) return `${s};`
      needsReview.push(s)
      return `-- REVIEW: no ON CONFLICT — confirm this is safe to replay\n${s};`
    })
    .join("\n\n")

  const block = [
    "-- ─────────────────────────────────────────────────────────────────────",
    "-- Carried DML. A schema-only dump drops top-level INSERT/UPDATE/DELETE;",
    "-- these are re-emitted so a fresh apply reproduces the seeded rows.",
    "-- ─────────────────────────────────────────────────────────────────────",
    body,
  ].join("\n")

  return { block, needsReview }
}
