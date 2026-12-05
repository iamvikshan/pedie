/**
 * Contract & schema drift gate:
 * Re-runs deterministic generators (SupaZod, OpenAPI snapshot, Kotlin DTO/Ktor
 * codegen, and optionally local database types) and fails
 * with `git diff --exit-code` if any tracked artifact is out of date.
 */

export const TRACKED_CONTRACT_PATHS = [
  "types/supabase.ts",
  "src/schemas/supazod.ts",
  "contracts/openapi.json",
  "contracts/kotlin/PedieDto.kt",
  "contracts/kotlin/PedieApiClient.kt",
] as const

export function buildDriftSteps(withDbTypes: boolean): string[][] {
  const steps: string[][] = []
  steps.push(
    withDbTypes
      ? ["bun", "run", "db", "types"]
      : ["bun", "scripts/db/supazod.ts"],
  )
  steps.push(["bun", "scripts/openapi/export.ts"])
  steps.push(["bun", "scripts/openapi/kotlinCodegen.ts"])
  return steps
}

function runChecked(cmd: string[]): void {
  const proc = Bun.spawnSync(cmd, {
    stdout: "inherit",
    stderr: "inherit",
  })
  if (proc.exitCode !== 0) {
    throw new Error(`Command failed (${proc.exitCode}): ${cmd.join(" ")}`)
  }
}

function main() {
  runChecked([
    "git",
    "ls-files",
    "--error-unmatch",
    "--",
    ...TRACKED_CONTRACT_PATHS,
  ])
  const withDbTypes = process.argv.includes("--with-db-types")
  for (const step of buildDriftSteps(withDbTypes)) {
    runChecked(step)
  }

  const checkedPaths = withDbTypes
    ? [...TRACKED_CONTRACT_PATHS]
    : TRACKED_CONTRACT_PATHS.filter(p => p !== "types/supabase.ts")

  const diff = Bun.spawnSync(
    ["git", "diff", "--exit-code", "--", ...checkedPaths],
    {
      stdout: "inherit",
      stderr: "inherit",
    },
  )
  if (diff.exitCode !== 0) {
    console.error(
      "\nContract drift detected! Re-run generators and commit updated artifacts:",
    )
    console.error("  bun run contracts:check")
    process.exit(diff.exitCode)
  }

  console.info(
    withDbTypes
      ? `Contract drift check passed (${checkedPaths.length} regenerated artifacts up to date).`
      : `Contract drift check passed (${checkedPaths.length} regenerated artifacts up to date; types/supabase.ts skipped without --with-db-types).`,
  )
}

if (import.meta.main) {
  main()
}
