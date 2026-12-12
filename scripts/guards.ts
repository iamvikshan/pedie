/**
 * Repo guards that a per-file AST linter structurally cannot enforce.
 *
 * oxlint sees one JavaScript/TypeScript file at a time. Three of the AGENTS.md
 * laws are not expressible that way:
 *
 *  - **Colocated tests** need the filesystem (does a sibling `.test.ts` exist?).
 *  - **Effect at the data boundary** needs to know a `.rpc()` call is not
 *    already inside an `rpcEffect`/`queryEffect` wrapper, which is a
 *    whole-function question, and needs to exempt the wrapper module itself.
 *  - **Structured logging in PL/pgSQL** lives in `.sql` files, which oxlint
 *    does not parse at all.
 *
 * Each guard prints `file:line: message` so CI can turn findings into
 * annotations, and reports a count. Run `bun scripts/guards.ts` for all of
 * them, or pass a name (`tests`, `effect`, `sql`) to run one.
 *
 * Baseline: known pre-existing violations are frozen in
 * `scripts/guards.baseline.json`. A file in the baseline is reported as
 * `known` and does not fail; anything new fails. Regenerate deliberately with
 * `--update-baseline` when a batch of debt is genuinely paid down.
 */

import { parse } from "@babel/parser"
import { isFunction, traverse } from "@babel/types"
import { readFileSync, writeFileSync, existsSync } from "node:fs"
import { basename, join } from "node:path"

type Finding = { file: string; line: number; message: string }

type Baseline = {
  /** Files with no colocated test, frozen at adoption. */
  tests: string[]
  /** `file:line` sites calling `.rpc()` outside an Effect wrapper. */
  effect: string[]
  /** `file:line` sites raising without a preceding `RAISE LOG`. */
  sql: string[]
}

/**
 * Resolved against the working directory, not this file's location, so the
 * guards check the repo they are run in. That keeps the script testable: a
 * fixture repo supplies its own baseline.
 */
const BASELINE_PATH = join(process.cwd(), "scripts", "guards.baseline.json")

const EMPTY_BASELINE: Baseline = { tests: [], effect: [], sql: [] }

function loadBaseline(): Baseline {
  if (!existsSync(BASELINE_PATH)) return EMPTY_BASELINE
  const raw: unknown = JSON.parse(readFileSync(BASELINE_PATH, "utf8"))
  if (typeof raw !== "object" || raw === null) return EMPTY_BASELINE
  const b = raw as Partial<Baseline>
  return {
    tests: b.tests ?? [],
    effect: b.effect ?? [],
    sql: b.sql ?? [],
  }
}

/**
 * Files under `prefix` that git knows about OR that are new-but-not-ignored.
 *
 * `git ls-files <prefix>` alone lists only *tracked* files, which would let a
 * brand-new unstaged file slip past every guard — precisely the case the
 * ratchet exists to catch. `--cached --others --exclude-standard` adds
 * untracked files while still honouring .gitignore, so build output and
 * node_modules stay out.
 */
function trackedFiles(prefix: string): string[] {
  const out = Bun.spawnSync([
    "git",
    "ls-files",
    "--cached",
    "--others",
    "--exclude-standard",
    prefix,
  ]).stdout.toString()
  // `--cached` reads the INDEX, which names paths that need not exist on disk:
  // a staged delete, or a rename (`git mv a b` stages `a` as deleted), is
  // enough. Every guard downstream reads file contents, so an unfiltered list
  // aborts the whole run with ENOENT on a path the author legitimately removed.
  // A file that does not exist cannot violate anything, so it is dropped here
  // rather than making each guard defensive.
  return [...new Set(out.split("\n").filter(Boolean))].filter(f =>
    existsSync(f),
  )
}

const IS_TEST = /\.(?:test|spec)\.tsx?$/
const IS_SOURCE = /\.tsx?$/

/**
 * Next.js reserves these filenames. They are framework composition shells —
 * metadata exports and layout wiring — so a unit test asserts the framework,
 * not our logic. Behaviour that matters lives in the components they compose,
 * which are themselves covered.
 */
const NEXT_SPECIAL =
  /^(?:page|layout|route|loading|error|not-found|template|default|sitemap|robots|opengraph-image|twitter-image|icon|middleware|proxy)\.tsx?$/

/** Paths that are dead or generated, and owe nothing. */
const TEST_EXEMPT_PATHS = [
  "src/schemas/supazod.ts", // generated
]

/**
 * A module with no callable of its own — constant tables, token maps, type-only
 * modules. There is no behaviour to assert; a test would restate the literal.
 */
function hasNoLogic(source: string): boolean {
  return !/\b(?:function\b|=>)/.test(source)
}

function guardColocatedTests(): Finding[] {
  const files = trackedFiles("src").filter(f => IS_SOURCE.test(f))
  const tests = new Set(files.filter(f => IS_TEST.test(f)))
  const findings: Finding[] = []

  for (const file of files) {
    if (IS_TEST.test(file)) continue
    if (file.endsWith(".d.ts")) continue
    if (NEXT_SPECIAL.test(basename(file))) continue
    if (TEST_EXEMPT_PATHS.some(p => file.startsWith(p))) continue

    const source = readFileSync(file, "utf8")
    if (hasNoLogic(source)) continue

    const stem = file.replace(/\.tsx?$/, "")
    const hasTest = ["test", "spec"].some(
      kind =>
        tests.has(`${stem}.${kind}.ts`) || tests.has(`${stem}.${kind}.tsx`),
    )
    if (hasTest) continue

    findings.push({
      file,
      line: 1,
      message: `Missing colocated test: create ${basename(stem)}.test.${file.endsWith(".tsx") ? "tsx" : "ts"} next to this file. Tests are mandatory for new components, actions, and logic (AGENTS.md, Testing Conventions).`,
    })
  }
  return findings
}

/**
 * Modules that legitimately call Supabase directly: the Effect wrapper itself,
 * the client factories, and the auth/access tier that must stay dependency-free
 * to avoid a cycle with the wrapper.
 */
const EFFECT_EXEMPT = ["src/lib/effect.ts", "src/lib/supabase/"]

const QUERY_METHODS = new Set(["from", "rpc"])
const NON_SUPABASE_FROM = new Set([
  "Array",
  "Buffer",
  "Uint8Array",
  "Uint8ClampedArray",
  "Int8Array",
  "Uint16Array",
  "Int16Array",
  "Uint32Array",
  "Int32Array",
  "Float32Array",
  "Float64Array",
  "BigInt64Array",
  "BigUint64Array",
  "Float16Array",
])

const EFFECT_WRAPPERS = new Set([
  "rpcEffect",
  "validatedRpcEffect",
  "queryEffect",
])

/** Flags raw .rpc() and .from() calls using syntax, without type checking. */
function guardEffectBoundary(): Finding[] {
  const files = trackedFiles("src").filter(
    f => IS_SOURCE.test(f) && !IS_TEST.test(f),
  )
  const findings: Finding[] = []

  for (const file of files) {
    if (EFFECT_EXEMPT.some(p => file.startsWith(p))) continue
    const source = readFileSync(file, "utf8")
    if (!/\b(?:from|rpc)\b/.test(source)) continue
    const ast = parse(source, {
      sourceType: "unambiguous",
      plugins: file.endsWith(".tsx") ? ["typescript", "jsx"] : ["typescript"],
    })

    traverse(
      // @babel/parser bundles its own @babel/types copy whose File node differs structurally from @babel/types Node
      ast as Parameters<typeof traverse>[0],
      (call, ancestors) => {
        if (
          call.type !== "CallExpression" &&
          call.type !== "OptionalCallExpression"
        )
          return
        const member = call.callee
        if (
          member.type !== "MemberExpression" &&
          member.type !== "OptionalMemberExpression"
        )
          return
        if (member.computed || member.property.type !== "Identifier") return
        const method = member.property.name
        if (!QUERY_METHODS.has(method)) return
        if (
          method === "from" &&
          member.object.type === "Identifier" &&
          NON_SUPABASE_FROM.has(member.object.name)
        )
          return

        const wrapped = ancestors.some(({ node, key, index }) => {
          if (
            node.type !== "CallExpression" ||
            node.callee.type !== "Identifier" ||
            key !== "arguments" ||
            index === undefined
          )
            return false
          const name = node.callee.name
          if (!EFFECT_WRAPPERS.has(name)) return false
          const argument = node.arguments[index]
          // queryEffect(table, builder) takes a query directly as argument two.
          if (
            name === "queryEffect" &&
            index === 1 &&
            !isFunction(node.arguments[0])
          )
            return true
          return index === 0 && isFunction(argument)
        })
        if (wrapped) return

        findings.push({
          file,
          line: member.property.loc?.start.line ?? 1,
          message:
            method === "rpc"
              ? "Raw .rpc() outside Effect: wrap the call in rpcEffect or validatedRpcEffect from @lib/effect (and run at HTTP boundaries via runEffectOrThrow from @server/effectHttp), so failures become tagged errors with structured context instead of an unhandled rejection. See AGENTS.md, Error Handling with Effect-TS."
              : "Raw .from() outside Effect: wrap the query in queryEffect from @lib/effect (and run at HTTP boundaries via runEffectOrThrow from @server/effectHttp), so failures become tagged errors with structured context instead of an unhandled rejection. See AGENTS.md, Error Handling with Effect-TS.",
        })
      },
    )
  }
  return findings
}

/**
 * Structured logging, Principle 13: inside a `SECURITY DEFINER` PL/pgSQL
 * function every `RAISE EXCEPTION` is preceded by a `RAISE LOG` carrying the
 * function name, the relevant inputs, and the failed condition — otherwise a
 * production failure is undiagnosable from the logs alone.
 *
 * Scoped to `SECURITY DEFINER` bodies (those are the privileged write paths) and
 * statement-aware, so a `RAISE LOG` split across lines still counts.
 */
function guardSqlLogging(): Finding[] {
  const files = trackedFiles("supabase/migrations").filter(f =>
    f.endsWith(".sql"),
  )
  const findings: Finding[] = []

  for (const file of files) {
    const source = readFileSync(file, "utf8")
    const lines = source.split("\n")

    // Index the RAISE statements, anchored at the line the RAISE itself starts
    // on. A statement may wrap over several lines, so once a RAISE is seen it
    // stays "open" until a terminating semicolon — that way a multi-line
    // `RAISE LOG 'x=%',\n  a,\n  b;` counts as one preceding statement rather
    // than being missed or double-counted.
    const statements: { line: number; kind: string }[] = []
    let open = false
    for (const [index, raw] of lines.entries()) {
      const line = raw.trim()
      if (!open) {
        const match =
          /\bRAISE\s+(EXCEPTION|LOG|WARNING|NOTICE|DEBUG|INFO)\b/i.exec(line)
        if (match?.[1] !== undefined) {
          statements.push({ line: index + 1, kind: match[1].toUpperCase() })
          open = !line.endsWith(";")
        }
        continue
      }
      if (line.endsWith(";")) open = false
    }

    // Which line ranges are SECURITY DEFINER function bodies.
    const definerRanges: [number, number][] = []
    const fnPattern = /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\b/gi
    let fn: RegExpExecArray | null
    while ((fn = fnPattern.exec(source)) !== null) {
      const bodyEnd = source.indexOf("$$;", fn.index)
      const segment = source.slice(
        fn.index,
        bodyEnd === -1 ? undefined : bodyEnd,
      )
      if (!/SECURITY\s+DEFINER/i.test(segment)) continue
      const startLine = source.slice(0, fn.index).split("\n").length
      const endLine = startLine + segment.split("\n").length
      definerRanges.push([startLine, endLine])
    }

    const inDefiner = (line: number): boolean =>
      definerRanges.some(([a, b]) => line >= a && line <= b)

    for (const [index, statement] of statements.entries()) {
      if (statement.kind !== "EXCEPTION") continue
      if (!inDefiner(statement.line)) continue
      const previous = statements[index - 1]
      if (previous?.kind === "LOG") continue
      findings.push({
        file,
        line: statement.line,
        message:
          "RAISE EXCEPTION without a preceding RAISE LOG in a SECURITY DEFINER function. Log the function name, the relevant input parameters, and the failed condition first, so the failure is diagnosable from server logs alone. See AGENTS.md, Structured Logging (Principle 13).",
      })
    }
  }
  return findings
}

const GUARDS = {
  tests: { label: "colocated tests", run: guardColocatedTests },
  effect: { label: "Effect at the data boundary", run: guardEffectBoundary },
  sql: { label: "structured logging in SQL", run: guardSqlLogging },
} as const

type GuardName = keyof typeof GUARDS

/** Baseline key for a finding: whole-file for tests, file:line otherwise. */
function key(name: GuardName, finding: Finding): string {
  return name === "tests" ? finding.file : `${finding.file}:${finding.line}`
}

function main(): void {
  const args = Bun.argv.slice(2)
  const updating = args.includes("--update-baseline")
  const requested = args.filter(a => !a.startsWith("--")) as GuardName[]
  const names: GuardName[] =
    requested.length > 0 ? requested : (Object.keys(GUARDS) as GuardName[])

  const baseline = loadBaseline()
  const nextBaseline: Baseline = { tests: [], effect: [], sql: [] }
  let newCount = 0
  let knownCount = 0

  for (const name of names) {
    const guard = GUARDS[name]
    const findings = guard.run()
    const known = new Set(baseline[name])
    const fresh: Finding[] = []

    for (const finding of findings) {
      const id = key(name, finding)
      nextBaseline[name].push(id)
      if (known.has(id)) knownCount += 1
      else fresh.push(finding)
    }

    for (const finding of fresh) {
      // `file:line: message` — the shape CI parses into an annotation.
      console.info(`${finding.file}:${finding.line}: ${finding.message}`)
    }

    newCount += fresh.length
    console.info(
      `guard ${name} (${guard.label}): ${fresh.length} new, ${findings.length - fresh.length} known, ${findings.length} total`,
    )
  }

  if (updating) {
    for (const name of Object.keys(nextBaseline) as GuardName[]) {
      nextBaseline[name] = [...new Set(nextBaseline[name])].sort()
      // Preserve entries for guards that were not run this invocation.
      if (!names.includes(name)) nextBaseline[name] = baseline[name]
    }
    writeFileSync(BASELINE_PATH, `${JSON.stringify(nextBaseline, null, 2)}\n`)
    console.info(`baseline written to ${BASELINE_PATH}`)
    return
  }

  if (newCount > 0) {
    console.info(
      `\n${newCount} new violation(s). Fix them, or if this is deliberate debt, run: bun scripts/guards.ts --update-baseline`,
    )
    process.exitCode = 1
    return
  }
  console.info(`\nno new violations (${knownCount} known, baselined)`)
}

main()
