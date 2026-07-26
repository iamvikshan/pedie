import { describe, expect, it } from "bun:test"
import { mkdtemp, readFile, rm, writeFile, mkdir } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

/**
 * Tests for the CI report's parsers and its contract with GitHub.
 *
 * The parsers are the risky part: a regex that silently matches nothing turns
 * the whole report into a row of zeroes that looks like a green build. Each
 * translation is therefore exercised against real tool output, captured verbatim
 * from oxlint, tsgo, and the guards.
 *
 * The script runs the real gates, so these tests drive it through a fixture
 * package whose gate commands are stubs with known output — fast, and it lets a
 * failing gate be simulated deliberately.
 */

const REPORT = join(import.meta.dir, "ci-report.ts")

type Run = { stdout: string; report: string }

/**
 * Runs the report inside a throwaway package whose `lint`/`types`/`guards`/
 * `tests`/`build` scripts simply echo the supplied fixture output.
 */
async function runReport(scripts: Record<string, string>): Promise<Run> {
  const dir = await mkdtemp(join(tmpdir(), "pedie-report-"))
  try {
    await mkdir(join(dir, "scripts"), { recursive: true })
    await writeFile(
      join(dir, "package.json"),
      JSON.stringify({
        name: "fixture",
        scripts: {
          lint: "true",
          types: "true",
          guards: "true",
          test: "true",
          build: "true",
          ...scripts,
        },
      }),
    )
    const proc = Bun.spawnSync([process.execPath, REPORT, "--out", "out.md"], {
      cwd: dir,
      stdout: "pipe",
      stderr: "pipe",
    })
    const report = await readFile(join(dir, "out.md"), "utf8").catch(() => "")
    return { stdout: proc.stdout.toString() + proc.stderr.toString(), report }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

/** The findings count the summary reports for one gate. */
function findings(stdout: string, gate: string): number {
  const match = new RegExp(`gate ${gate}: \\S+ \\((\\d+) findings`).exec(stdout)
  return match?.[1] === undefined ? Number.NaN : Number(match[1])
}

describe("oxlint annotations", () => {
  it("passes through github-format annotations and counts them", async () => {
    // Verbatim oxlint --format=github output.
    const line =
      "::error file=src/a.tsx,line=24,endLine=24,col=1,endColumn=24,title=eslint(no-restricted-imports)::'zod' import is restricted."
    const run = await runReport({ lint: `echo "${line}"` })
    expect(findings(run.stdout, "lint")).toBe(1)
    expect(run.stdout).toContain("::error file=src/a.tsx,line=24")
  })

  it("groups lint findings by rule in the report", async () => {
    const a =
      "::error file=src/a.tsx,line=1,col=1,title=pedie(no-legacy-tokens)::legacy token"
    const b =
      "::error file=src/b.tsx,line=2,col=1,title=pedie(no-legacy-tokens)::legacy token"
    const c = "::error file=src/c.tsx,line=3,col=1,title=pedie(no-emoji)::emoji"
    const run = await runReport({
      lint: `printf '%s\\n%s\\n%s\\n' "${a}" "${b}" "${c}"`,
    })
    expect(findings(run.stdout, "lint")).toBe(3)
    expect(run.report).toContain("| `pedie(no-legacy-tokens)` | 2 |")
    expect(run.report).toContain("| `pedie(no-emoji)` | 1 |")
  })
})

describe("tsc/tsgo annotations", () => {
  it("translates a tsc error into a file/line annotation", async () => {
    // Verbatim tsgo output shape.
    const line =
      "src/lib/x.ts(12,5): error TS2322: Type 'string' is not assignable to type 'number'."
    const run = await runReport({ types: `echo "${line}"` })
    expect(findings(run.stdout, "types")).toBe(1)
    expect(run.stdout).toContain("::error file=src/lib/x.ts,line=12,col=5")
    expect(run.stdout).toContain("title=TS2322")
  })

  it("reports zero when the compiler is silent", async () => {
    const run = await runReport({ types: "true" })
    expect(findings(run.stdout, "types")).toBe(0)
  })
})

describe("guard annotations", () => {
  it("translates guard findings and ignores the summary lines", async () => {
    const finding = "src/lib/x.ts:1: Missing colocated test: create x.test.ts"
    const summary = "guard tests (colocated tests): 1 new, 0 known, 1 total"
    const run = await runReport({
      guards: `printf '%s\\n%s\\n' "${finding}" "${summary}"`,
    })
    // The `guard ...` summary line must not be counted as a finding.
    expect(findings(run.stdout, "guards")).toBe(1)
    expect(run.stdout).toContain("::error file=src/lib/x.ts,line=1")
  })

  it("calls out new debt when the guard exits nonzero", async () => {
    const run = await runReport({
      guards: `echo "src/lib/x.ts:1: Missing colocated test"; exit 1`,
    })
    expect(run.report).toContain("New debt detected")
    expect(run.report).toContain("bun guards:accept")
  })

  it("does not call out new debt when guards pass", async () => {
    const run = await runReport({ guards: "echo 'no new violations'" })
    expect(run.report).not.toContain("New debt detected")
  })
})

describe("test-suite reporting", () => {
  it("picks up the failure count from bun test output", async () => {
    const run = await runReport({
      test: `printf ' 251 pass\\n 2 fail\\n'; exit 1`,
    })
    expect(findings(run.stdout, "tests")).toBe(2)
  })
})

describe("report contract", () => {
  it("always writes a report and never fails the build", async () => {
    const run = await runReport({
      lint: `echo "::error file=a.ts,line=1,col=1,title=x::boom"; exit 1`,
      types: `echo "a.ts(1,1): error TS1: boom"; exit 2`,
      test: `printf ' 1 fail\\n'; exit 1`,
      build: `echo "Failed to compile"; exit 1`,
    })
    // Every gate red, yet the report exists and the script itself succeeded:
    // the report is advisory, so a red gate must not break the workflow.
    expect(run.report).toContain("## Code health report")
    expect(run.report).toContain("Advisory, not a gate")
    expect(run.stdout).toContain("report written to")
  })

  it("marks a clean run as passing", async () => {
    const run = await runReport({})
    expect(run.report).toContain("| `lint` | pass | 0 |")
    expect(run.report).toContain("| `build` | pass | 0 |")
  })
})
