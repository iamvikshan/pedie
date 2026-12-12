import { describe, expect, it } from "bun:test"
import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

/**
 * Behavioural tests for the repo guards. Each case builds a throwaway git repo,
 * runs the real script inside it, and asserts on the output — so the tests cover
 * what CI will actually report, including the baseline ratchet and the exemption
 * rules that keep the guards honest.
 */

const GUARDS = join(import.meta.dir, "guards.ts")

type Run = { stdout: string; code: number }

/** Creates a git repo with `files`, then runs the guard script in it. */
async function runGuards(
  files: Record<string, string>,
  args: string[] = [],
): Promise<Run> {
  const dir = await mkdtemp(join(tmpdir(), "pedie-guards-"))
  try {
    for (const [path, contents] of Object.entries(files)) {
      const full = join(dir, path)
      await mkdir(join(full, ".."), { recursive: true })
      await writeFile(full, contents)
    }
    // The guards enumerate files via git, so the fixture needs to be a repo.
    Bun.spawnSync(["git", "init", "-q"], { cwd: dir })

    const proc = Bun.spawnSync([process.execPath, GUARDS, ...args], {
      cwd: dir,
      stdout: "pipe",
      stderr: "pipe",
    })
    return {
      stdout: proc.stdout.toString() + proc.stderr.toString(),
      code: proc.exitCode,
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

/** The "N new" count the script reports for one guard. */
function newCount(stdout: string, guard: string): number {
  const match = new RegExp(`guard ${guard} \\([^)]*\\): (\\d+) new`).exec(
    stdout,
  )
  return match?.[1] === undefined ? Number.NaN : Number(match[1])
}

describe("guard: colocated tests", () => {
  it("flags a source file with no sibling test", async () => {
    const run = await runGuards({
      "src/lib/thing.ts": "export function thing() {\n  return 1\n}\n",
    })
    expect(newCount(run.stdout, "tests")).toBe(1)
    expect(run.stdout).toContain("src/lib/thing.ts:1")
    expect(run.code).toBe(1)
  })

  it("passes when the sibling test exists", async () => {
    const run = await runGuards({
      "src/lib/thing.ts": "export function thing() {\n  return 1\n}\n",
      "src/lib/thing.test.ts": "// covered\nexport {}\n",
    })
    expect(newCount(run.stdout, "tests")).toBe(0)
  })

  it("exempts Next.js framework shells", async () => {
    // page/layout/route are composition + metadata; a unit test would assert
    // the framework rather than our logic.
    const run = await runGuards({
      "src/app/(store)/page.tsx":
        "export default function P() {\n  return null\n}\n",
      "src/app/(store)/layout.tsx":
        "export default function L() {\n  return null\n}\n",
      "src/app/api/thing/route.ts":
        "export function GET() {\n  return null\n}\n",
    })
    expect(newCount(run.stdout, "tests")).toBe(0)
  })

  it("exempts modules with no callable logic", async () => {
    // Constant tables and type-only modules have no behaviour to assert.
    const run = await runGuards({
      "src/config/counties.ts": `export const COUNTIES = ["Nairobi", "Mombasa"]\n`,
      "src/types/thing.ts": "export type Thing = { id: string }\n",
    })
    expect(newCount(run.stdout, "tests")).toBe(0)
  })
})

describe("guard: Effect at the data boundary", () => {
  it("flags a raw .rpc() call", async () => {
    const run = await runGuards({
      "src/lib/data/thing.ts": `export async function get(supabase: Client) {
  const { data } = await supabase.rpc("some_fn")
  return data
}
`,
      "src/lib/data/thing.test.ts": "export {}\n",
    })
    expect(newCount(run.stdout, "effect")).toBe(1)
    expect(run.stdout).toContain("Raw .rpc() outside Effect")
  })

  it("passes when the call is inside an Effect wrapper", async () => {
    const run = await runGuards({
      "src/lib/data/thing.ts": `import { Effect, rpcEffect } from "@lib/effect"

export async function get(supabase: Client) {
  return await Effect.runPromiseExit(
    rpcEffect(async () => {
      const { data, error } = await supabase.rpc("some_fn")
      if (error) throw error
      return data
    }, "some_fn"),
  )
}
`,
      "src/lib/data/thing.test.ts": "export {}\n",
    })
    expect(newCount(run.stdout, "effect")).toBe(0)
  })

  it("exempts the supabase client factories", async () => {
    // These modules ARE the boundary, so they may talk to Supabase directly.
    const run = await runGuards({
      "src/lib/supabase/server.ts": `export async function ping(c: Client) {
  return await c.rpc("noop")
}
`,
    })
    expect(newCount(run.stdout, "effect")).toBe(0)
  })

  it("flags a raw .from() query outside Effect", async () => {
    const run = await runGuards({
      "src/lib/data/thing.ts": `export async function get(supabase: Client) {
  const { data } = await supabase.from("orders").select("*")
  return data
}
`,
      "src/lib/data/thing.test.ts": "export {}\n",
    })
    expect(newCount(run.stdout, "effect")).toBe(1)
    expect(run.stdout).toContain("Raw .from() outside Effect")
  })

  it("passes when .from() is inside queryEffect", async () => {
    const run = await runGuards({
      "src/lib/data/thing.ts": `import { Effect, queryEffect } from "@lib/effect"

export async function get(supabase: Client) {
  return await Effect.runPromiseExit(
    queryEffect(
      "orders",
      supabase.from("orders").select("*"),
    ),
  )
}
`,
      "src/lib/data/thing.test.ts": "export {}\n",
    })
    expect(newCount(run.stdout, "effect")).toBe(0)
  })

  it("reports variable arguments and matches each receiver on a shared line", async () => {
    const run = await runGuards(
      {
        "src/raw.ts": "supabase.from(table)\n",
        "src/mixed.ts":
          'Array.from(items); Buffer.from("bytes"); supabase.from(table)\n',
      },
      ["effect"],
    )
    expect(newCount(run.stdout, "effect")).toBe(2)
    expect(run.stdout).toContain("src/raw.ts:1")
    expect(run.stdout).toContain("src/mixed.ts:1")
  })

  it("accepts generic wrappers and reports calls outside the callback", async () => {
    const comments = Array(14).fill("// callback comment").join("\n")
    const run = await runGuards(
      {
        "src/boundary.tsx": [
          "queryEffect<Promise<Array<Order>>>(() => {",
          comments,
          '  return supabase.from(table).select("*")',
          '}, supabase.from("orders"))',
          'supabase.from("orders")',
          'queryEffect<Order>("orders", supabase.from(table).single())',
          'queryEffect(() => supabase.from(table)); supabase.rpc("raw")',
        ].join("\n"),
      },
      ["effect"],
    )
    expect(newCount(run.stdout, "effect")).toBe(3)
    expect(run.stdout).toContain("src/boundary.tsx:17")
    expect(run.stdout).toContain("src/boundary.tsx:18")
    expect(run.stdout).toContain("src/boundary.tsx:20")
  })

  it("ignores Array.from, Buffer.from, and typed-array .from()", async () => {
    const run = await runGuards({
      "src/lib/data/thing.ts": `export function decode(bytes: Uint8Array) {
  return [Array.from("abc"), Buffer.from("abc", "base64"), Uint8Array.from(bytes)]
}
`,
      "src/lib/data/thing.test.ts": "export {}\n",
    })
    expect(newCount(run.stdout, "effect")).toBe(0)
  })
})

describe("guard: structured logging in SQL", () => {
  const definer = (body: string): string => `
CREATE OR REPLACE FUNCTION public.thing(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
${body}
END;
$$;
`

  it("flags a RAISE EXCEPTION with no preceding RAISE LOG", async () => {
    const run = await runGuards({
      "supabase/migrations/20260101000000_thing.sql": definer(
        `  IF p_id IS NULL THEN
    RAISE EXCEPTION 'missing id';
  END IF;`,
      ),
    })
    expect(newCount(run.stdout, "sql")).toBe(1)
  })

  it("passes when a RAISE LOG precedes the raise", async () => {
    const run = await runGuards({
      "supabase/migrations/20260101000000_thing.sql": definer(
        `  IF p_id IS NULL THEN
    RAISE LOG 'thing failed: id=%, reason=missing id', p_id;
    RAISE EXCEPTION 'missing id';
  END IF;`,
      ),
    })
    expect(newCount(run.stdout, "sql")).toBe(0)
  })

  it("counts a RAISE LOG that spans several lines", async () => {
    // The statement scanner must not be fooled by wrapped SQL.
    const run = await runGuards({
      "supabase/migrations/20260101000000_thing.sql": definer(
        `  IF p_id IS NULL THEN
    RAISE LOG 'thing failed: id=%, reason=%',
      p_id,
      'missing id';
    RAISE EXCEPTION 'missing id';
  END IF;`,
      ),
    })
    expect(newCount(run.stdout, "sql")).toBe(0)
  })

  it("ignores functions that are not SECURITY DEFINER", async () => {
    const run = await runGuards({
      "supabase/migrations/20260101000000_thing.sql": `
CREATE OR REPLACE FUNCTION public.plain()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'boom';
END;
$$;
`,
    })
    expect(newCount(run.stdout, "sql")).toBe(0)
  })
})

describe("baseline ratchet", () => {
  it("reports a baselined violation as known and exits 0", async () => {
    const run = await runGuards({
      "src/lib/thing.ts": "export function thing() {\n  return 1\n}\n",
      "scripts/guards.baseline.json": JSON.stringify({
        tests: ["src/lib/thing.ts"],
        effect: [],
        sql: [],
      }),
    })
    expect(newCount(run.stdout, "tests")).toBe(0)
    expect(run.stdout).toContain("known")
    expect(run.code).toBe(0)
  })

  it("still fails on a violation that is not baselined", async () => {
    const run = await runGuards({
      "src/lib/known.ts": "export function known() {\n  return 1\n}\n",
      "src/lib/fresh.ts": "export function fresh() {\n  return 1\n}\n",
      "scripts/guards.baseline.json": JSON.stringify({
        tests: ["src/lib/known.ts"],
        effect: [],
        sql: [],
      }),
    })
    expect(newCount(run.stdout, "tests")).toBe(1)
    expect(run.stdout).toContain("src/lib/fresh.ts")
    expect(run.code).toBe(1)
  })

  it("catches a brand-new untracked file", async () => {
    // git ls-files alone lists only tracked files, which would let a new file
    // slip past the very ratchet that exists to catch it.
    const run = await runGuards({
      "src/lib/untracked.ts": "export function u() {\n  return 1\n}\n",
    })
    expect(run.stdout).toContain("src/lib/untracked.ts")
  })
})
