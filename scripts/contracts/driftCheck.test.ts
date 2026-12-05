import { describe, expect, test } from "bun:test"
import { buildDriftSteps, TRACKED_CONTRACT_PATHS } from "./driftCheck"

describe("buildDriftSteps", () => {
  test("runs supazod, OpenAPI export, and Kotlin codegen by default", () => {
    expect(buildDriftSteps(false)).toEqual([
      ["bun", "scripts/db/supazod.ts"],
      ["bun", "scripts/openapi/export.ts"],
      ["bun", "scripts/openapi/kotlinCodegen.ts"],
    ])
  })

  test("uses local DB type and SupaZod generation when --with-db-types is enabled", () => {
    const steps = buildDriftSteps(true)
    expect(steps[0]).toEqual(["bun", "run", "db", "types"])
    expect(steps.slice(1)).toEqual(buildDriftSteps(false).slice(1))
  })
})

describe("TRACKED_CONTRACT_PATHS", () => {
  test("covers supabase types, supazod, OpenAPI snapshot, and Kotlin artifacts", () => {
    expect(TRACKED_CONTRACT_PATHS).toContain("types/supabase.ts")
    expect(TRACKED_CONTRACT_PATHS).toContain("src/schemas/supazod.ts")
    expect(TRACKED_CONTRACT_PATHS).toContain("contracts/openapi.json")
    expect(TRACKED_CONTRACT_PATHS).toContain("contracts/kotlin/PedieDto.kt")
    expect(TRACKED_CONTRACT_PATHS).toContain(
      "contracts/kotlin/PedieApiClient.kt",
    )
  })
})
