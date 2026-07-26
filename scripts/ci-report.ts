/**
 * Builds the CI report: runs every gate, emits GitHub annotations so findings
 * land on the exact offending line, and writes a single markdown summary for the
 * PR comment.
 *
 * The report never fails the build. A red gate is information, not a gate —
 * this repo is mid-migration with a large, deliberately-baselined debt, so a
 * failing job would just be permanently red and stop being read. Findings go in
 * the comment; the ratcheted guards (`bun guards`) are what actually block new
 * debt, and they report through here too.
 *
 * Usage:
 *   bun scripts/ci-report.ts                 # run all gates, write the report
 *   bun scripts/ci-report.ts --out report.md # choose the output path
 *
 * Annotations: printed as `::error file=...,line=...,col=...::message` on
 * stdout, which GitHub renders inline on the diff. `oxlint --format=github`
 * already emits these; tsc/tsgo and the guards are translated here.
 */

import { writeFileSync } from "node:fs"

type Gate = {
  /** Short label used in the summary table. */
  name: string
  /** What a failure means, one line, for the report. */
  blurb: string
  /** Command to run. */
  command: string[]
  /** Turns raw output into annotations. Returns the finding count. */
  annotate: (output: string) => number
}

type Result = {
  gate: Gate
  findings: number
  exitCode: number
  output: string
}

const MAX_ANNOTATIONS = 50

let annotationsEmitted = 0

/** Emits a GitHub annotation, up to the platform's practical rendering limit. */
function annotate(
  file: string,
  line: number,
  title: string,
  message: string,
  column?: number,
): void {
  if (annotationsEmitted >= MAX_ANNOTATIONS) return
  annotationsEmitted += 1
  const col = column === undefined ? "" : `,col=${column}`
  // Newlines would terminate the workflow command early.
  const flat = message.replace(/\r?\n/g, " ").trim()
  console.info(
    `::error file=${file},line=${line}${col},title=${title}::${flat}`,
  )
}

/** oxlint already speaks GitHub's annotation dialect; pass it through. */
function annotateOxlint(output: string): number {
  const lines = output.split("\n").filter(l => l.startsWith("::error"))
  for (const line of lines) {
    if (annotationsEmitted >= MAX_ANNOTATIONS) break
    annotationsEmitted += 1
    console.info(line)
  }
  return lines.length
}

/** `src/lib/x.ts(12,5): error TS2322: Type ...` */
const TSC_LINE = /^(.+?)\((\d+),(\d+)\):\s+error\s+(TS\d+):\s+(.*)$/

function annotateTypes(output: string): number {
  let count = 0
  for (const line of output.split("\n")) {
    const match = TSC_LINE.exec(line.trim())
    if (match === null) continue
    const [, file, lineNumber, column, code, message] = match
    if (file === undefined || lineNumber === undefined) continue
    count += 1
    annotate(
      file,
      Number(lineNumber),
      code ?? "tsc",
      message ?? "",
      Number(column),
    )
  }
  return count
}

/** `src/lib/x.ts:1: Missing colocated test: ...` */
const GUARD_LINE = /^(.+?):(\d+):\s+(.*)$/

function annotateGuards(output: string): number {
  let count = 0
  for (const line of output.split("\n")) {
    if (line.startsWith("guard ") || line.trim() === "") continue
    const match = GUARD_LINE.exec(line.trim())
    if (match === null) continue
    const [, file, lineNumber, message] = match
    if (file === undefined || lineNumber === undefined) continue
    count += 1
    annotate(file, Number(lineNumber), "pedie(guard)", message ?? "")
  }
  return count
}

/**
 * bun test prints a ` N fail` summary line; surface that count rather than
 * parsing every case. Matched loosely because the line carries leading padding
 * and, on a TTY, colour codes.
 */
function annotateTests(output: string): number {
  const match = /(\d+)\s+fail\b/.exec(output)
  return match?.[1] === undefined ? 0 : Number(match[1])
}

/** next build failures are surfaced whole; there is no per-line format. */
function annotateBuild(output: string): number {
  return /Failed to compile|Build error occurred/.test(output) ? 1 : 0
}

const GATES: Gate[] = [
  {
    name: "lint",
    blurb: "oxlint, including the local `pedie` convention rules",
    command: ["bun", "run", "lint", "--", "--format=github"],
    annotate: annotateOxlint,
  },
  {
    name: "types",
    blurb: "tsgo against `tsconfig.dev.json`",
    command: ["bun", "run", "types"],
    annotate: annotateTypes,
  },
  {
    name: "guards",
    blurb: "colocated tests, Effect boundary, SQL logging (ratcheted)",
    command: ["bun", "run", "guards"],
    annotate: annotateGuards,
  },
  {
    name: "tests",
    blurb: "`bun test`",
    // Via the package script, so the gate is whatever the repo defines as its
    // test command rather than a second, drifting definition here.
    command: ["bun", "run", "test"],
    annotate: annotateTests,
  },
  {
    name: "build",
    blurb: "`next build`",
    command: ["bun", "run", "build"],
    annotate: annotateBuild,
  },
]

/**
 * `bun run <script>` echoes the resolved command line back as `$ <command>`.
 * That echo can itself look like tool output — a script whose body contains a
 * `file:line:` string, or the word `fail`, would be parsed as a finding and
 * inflate every count. Drop those lines before parsing.
 */
function stripRunnerEcho(output: string): string {
  return output
    .split("\n")
    .filter(line => !line.startsWith("$ "))
    .join("\n")
}

function run(gate: Gate): Result {
  const proc = Bun.spawnSync(gate.command, {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" },
  })
  const output = stripRunnerEcho(
    proc.stdout.toString() + proc.stderr.toString(),
  )
  return {
    gate,
    findings: gate.annotate(output),
    exitCode: proc.exitCode,
    output,
  }
}

/** Groups oxlint's github-format lines by rule, for the summary table. */
function summariseByRule(output: string): Map<string, number> {
  const counts = new Map<string, number>()
  for (const line of output.split("\n")) {
    const match = /title=([^:]+)::/.exec(line)
    const rule = match?.[1]
    if (rule === undefined) continue
    counts.set(rule, (counts.get(rule) ?? 0) + 1)
  }
  return new Map([...counts.entries()].sort((a, b) => b[1] - a[1]))
}

/** The last lines of output, for a collapsed detail block. */
function tail(output: string, lines = 30): string {
  return output.split("\n").filter(Boolean).slice(-lines).join("\n")
}

function icon(result: Result): string {
  if (result.gate.name === "guards") {
    return result.exitCode === 0 ? "pass" : "NEW DEBT"
  }
  if (result.findings === 0 && result.exitCode === 0) return "pass"
  return "findings"
}

function buildReport(results: Result[]): string {
  const parts: string[] = []
  parts.push("## Code health report")
  parts.push("")
  parts.push(
    "Advisory, not a gate: findings are listed here and annotated inline on the diff. The **guards** row is the one that ratchets — it fails only on debt that is *new* relative to `scripts/guards.baseline.json`.",
  )
  parts.push("")
  parts.push("| Gate | Result | Findings | What it checks |")
  parts.push("| --- | --- | --- | --- |")
  for (const result of results) {
    parts.push(
      `| \`${result.gate.name}\` | ${icon(result)} | ${result.findings} | ${result.gate.blurb} |`,
    )
  }
  parts.push("")

  const lint = results.find(r => r.gate.name === "lint")
  if (lint !== undefined && lint.findings > 0) {
    const byRule = summariseByRule(lint.output)
    parts.push("<details>")
    parts.push("<summary>Lint findings by rule</summary>")
    parts.push("")
    parts.push("| Rule | Count |")
    parts.push("| --- | --- |")
    for (const [rule, count] of byRule) {
      parts.push(`| \`${rule}\` | ${count} |`)
    }
    parts.push("")
    parts.push("</details>")
    parts.push("")
  }

  for (const result of results) {
    const failed = result.exitCode !== 0 || result.findings > 0
    if (!failed) continue
    parts.push("<details>")
    parts.push(
      `<summary>${result.gate.name} output (exit ${result.exitCode})</summary>`,
    )
    parts.push("")
    parts.push("```")
    parts.push(tail(result.output))
    parts.push("```")
    parts.push("")
    parts.push("</details>")
    parts.push("")
  }

  const newDebt = results.find(r => r.gate.name === "guards")
  if (newDebt !== undefined && newDebt.exitCode !== 0) {
    parts.push(
      "> **New debt detected.** A guard found a violation that is not in the baseline. Either fix it, or if the debt is deliberate, run `bun guards:accept` and commit the updated baseline with a note explaining why.",
    )
    parts.push("")
  }

  return parts.join("\n")
}

function main(): void {
  const args = Bun.argv.slice(2)
  const outIndex = args.indexOf("--out")
  const out =
    outIndex === -1 ? "ci-report.md" : (args[outIndex + 1] ?? "ci-report.md")

  const results = GATES.map(run)
  const report = buildReport(results)
  writeFileSync(out, `${report}\n`)

  // Console summary for the job log; the comment carries the detail.
  for (const result of results) {
    console.info(
      `gate ${result.gate.name}: ${icon(result)} (${result.findings} findings, exit ${result.exitCode})`,
    )
  }
  console.info(`report written to ${out}`)

  if (annotationsEmitted >= MAX_ANNOTATIONS) {
    console.info(
      `annotation cap reached (${MAX_ANNOTATIONS}); the full list is in the report`,
    )
  }
}

main()
