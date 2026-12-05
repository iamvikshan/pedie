import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { createApp } from "../../src/server/app"

export const OPENAPI_OUT_PATH = join(process.cwd(), "contracts", "openapi.json")

/** Recursively sort object keys so JSON output is 100% deterministic. */
export function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep)
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>
    const sorted: Record<string, unknown> = {}
    for (const key of Object.keys(record).sort()) {
      sorted[key] = sortKeysDeep(record[key])
    }
    return sorted
  }
  return value
}

export async function generateOpenApiJson(): Promise<string> {
  const app = createApp()
  const res = await app.request("/api/openapi.json")
  if (!res.ok) {
    throw new Error(`Failed to fetch /api/openapi.json: ${res.status}`)
  }
  const doc: unknown = await res.json()
  return `${JSON.stringify(sortKeysDeep(doc), null, 2)}\n`
}

async function main() {
  const outPath = process.argv[2] ?? OPENAPI_OUT_PATH
  const content = await generateOpenApiJson()
  mkdirSync(dirname(outPath), { recursive: true })
  writeFileSync(outPath, content, "utf8")
  Bun.spawnSync(["oxfmt", "--write", outPath], {
    stdout: "ignore",
    stderr: "inherit",
  })
  console.info(`Exported deterministic OpenAPI spec → ${outPath}`)
}

if (import.meta.main) {
  await main()
}
