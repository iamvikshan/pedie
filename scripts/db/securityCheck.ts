/**
 * Database security invariant checker:
 * 1. Every `public` view must set `security_invoker = true`.
 * 2. Every `SECURITY DEFINER` function in `public` must explicitly pin `search_path`.
 *
 * Supports:
 *   - `--remote` (uses `SUPABASE_ACCESS_TOKEN` + `SUPABASE_PROJECT_REF` via Management API)
 *   - `--db-url <url>` or local Supabase (`psql` against `postgresql://postgres:postgres@localhost:54322/postgres`)
 */

export type ViewRow = {
  view_name: string
  reloptions: string[] | null
}

export type DefinerFuncRow = {
  proname: string
  proconfig: string[] | null
}

export const VIEWS_SQL = `
  SELECT c.relname AS view_name, c.reloptions
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind IN ('v', 'm')
  ORDER BY c.relname;
`.trim()

export const DEFINER_FUNCS_SQL = `
  SELECT p.proname, p.proconfig
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.prosecdef = true
  ORDER BY p.proname;
`.trim()

export function findInsecureViews(views: ViewRow[]): string[] {
  return views
    .filter(
      v =>
        !v.reloptions?.some(opt => {
          const [key, value] = opt.split("=")
          // PostgreSQL accepts unique prefixes of true, yes, and on.
          return (
            key === "security_invoker" &&
            /^(t(r(u(e)?)?)?|y(e(s)?)?|on|1)$/i.test(value?.trim() ?? "")
          )
        }),
    )
    .map(v => v.view_name)
}

export function findMissingSearchPathFunctions(
  funcs: DefinerFuncRow[],
): string[] {
  return funcs
    .filter(
      f => !(f.proconfig ?? []).some(opt => opt.startsWith("search_path=")),
    )
    .map(f => f.proname)
}

async function queryViaManagementApi<T>(
  projectRef: string,
  token: string,
  sql: string,
): Promise<T[]> {
  const res = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: sql }),
    },
  )
  const text = await res.text()
  if (!res.ok) {
    throw new Error(`Supabase Management API error (${res.status}): ${text}`)
  }
  return JSON.parse(text) as T[]
}

function queryViaPsql<T>(dbUrl: string, sql: string): T[] {
  const wrapped = `SELECT COALESCE(json_agg(t), '[]'::json) FROM (${sql.replace(/;\s*$/, "")}) t;`
  const proc = Bun.spawnSync(["psql", dbUrl, "-Atq", "-c", wrapped], {
    stdout: "pipe",
    stderr: "pipe",
  })
  if (proc.exitCode !== 0) {
    throw new Error(
      `psql failed (${proc.exitCode}): ${proc.stderr.toString().trim()}`,
    )
  }
  return JSON.parse(proc.stdout.toString().trim() || "[]") as T[]
}

async function main() {
  const args = process.argv.slice(2)
  const useRemote = args.includes("--remote")
  const dbUrlIdx = args.indexOf("--db-url")
  const dbUrlArg = dbUrlIdx !== -1 ? args[dbUrlIdx + 1] : undefined
  const dbUrl =
    dbUrlArg ??
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres@localhost:54322/postgres"

  let views: ViewRow[]
  let funcs: DefinerFuncRow[]

  if (useRemote) {
    const token = process.env.SUPABASE_ACCESS_TOKEN
    const projectRef = process.env.SUPABASE_PROJECT_REF
    if (!token || !projectRef) {
      console.error(
        "Missing SUPABASE_ACCESS_TOKEN or SUPABASE_PROJECT_REF for --remote mode.",
      )
      process.exit(1)
    }
    views = await queryViaManagementApi<ViewRow>(projectRef, token, VIEWS_SQL)
    funcs = await queryViaManagementApi<DefinerFuncRow>(
      projectRef,
      token,
      DEFINER_FUNCS_SQL,
    )
  } else {
    views = queryViaPsql<ViewRow>(dbUrl, VIEWS_SQL)
    funcs = queryViaPsql<DefinerFuncRow>(dbUrl, DEFINER_FUNCS_SQL)
  }

  const insecureViews = findInsecureViews(views)
  const missingSearchPath = findMissingSearchPathFunctions(funcs)

  if (insecureViews.length > 0) {
    console.error(
      `Views missing security_invoker=true: ${insecureViews.join(", ")}`,
    )
  }
  if (missingSearchPath.length > 0) {
    console.error(
      `SECURITY DEFINER functions missing search_path: ${missingSearchPath.join(", ")}`,
    )
  }

  if (insecureViews.length > 0 || missingSearchPath.length > 0) {
    process.exit(1)
  }

  console.info(
    `DB security check passed: ${views.length} views (all security_invoker=true), ${funcs.length} SECURITY DEFINER functions (all pin search_path).`,
  )
}

if (import.meta.main) {
  await main()
}
