/**
 * Plans a `supabase migration repair` from the gap between the repo's migration
 * files and a database's ledger (`supabase_migrations.schema_migrations`).
 *
 * The Supabase MCP stamps its own version when it applies a migration, so a
 * migration authored as `20260803090000_offer_siblings` lands in the ledger as
 * `20260803091106_offer_siblings` — same name, different version. The repo and
 * the ledger drift, and the next `db push` tries to replay a repo version the
 * ledger never recorded, failing on the object that already exists.
 *
 * The plan reconciles them WITHOUT touching the database schema — repair only
 * rewrites the history table:
 *   - a version in both is already correct;
 *   - an MCP twin (same name, different version) is paired: revert the ledger's
 *     stamp, mark the repo's version applied, because the name match is real
 *     evidence the work landed;
 *   - a ledger row with no repo twin is a fold-away (an intermediate MCP fix
 *     since squashed into a repo file): revert it;
 *   - a repo file with no ledger row and no twin is UNRESOLVED. It is never
 *     auto-applied, because marking it applied would lie if its DDL never ran.
 *     A human confirms whether the objects exist first.
 *
 * Pure: it decides, it does not execute. The executor lives beside it and does
 * nothing this planner did not print.
 */

export type Version = { version: string; name: string }

export type RepairPlan = {
  /** Versions already agreed between repo and ledger. No action. */
  matched: string[]
  /** Ledger versions to mark `reverted` — MCP twins and folded-away fixes. */
  revert: string[]
  /** Repo versions to mark `applied` — the surviving half of a twin pair. */
  apply: string[]
  /** The name-based pairings, so the reasoning is visible before anything runs. */
  pairings: { name: string; repo: string; ledger: string }[]
  /** Repo files with no ledger row and no twin. Printed, never acted on. */
  unresolved: Version[]
}

export function planRepair(
  repo: readonly Version[],
  ledger: readonly Version[],
): RepairPlan {
  const ledgerVersions = new Set(ledger.map(v => v.version))
  const repoVersions = new Set(repo.map(v => v.version))

  const matched = repo
    .filter(v => ledgerVersions.has(v.version))
    .map(v => v.version)

  const repoOnly = repo.filter(v => !ledgerVersions.has(v.version))
  const ledgerOnly = ledger.filter(v => !repoVersions.has(v.version))

  // Index the ledger-only rows by name so twins can be found. A name with more
  // than one ledger-only row is ambiguous and left for the unresolved bucket
  // rather than paired by guess.
  const ledgerByName = new Map<string, Version[]>()
  for (const v of ledgerOnly) {
    const list = ledgerByName.get(v.name) ?? []
    list.push(v)
    ledgerByName.set(v.name, list)
  }

  const pairings: RepairPlan["pairings"] = []
  const apply: string[] = []
  const unresolved: Version[] = []

  for (const r of repoOnly) {
    const twins = ledgerByName.get(r.name) ?? []
    if (twins.length === 1) {
      const twin = twins[0] as Version
      pairings.push({ name: r.name, repo: r.version, ledger: twin.version })
      // Apply the repo version so `push` skips it; the twin's drifted stamp is
      // reverted below like any other ledger-only row.
      apply.push(r.version)
    } else {
      // No twin, or an ambiguous many — do not guess whether the DDL landed.
      unresolved.push(r)
    }
  }

  // EVERY ledger-only row is reverted: fold-aways because nothing replaces
  // them, twins because their clean repo version is applied in their place.
  // The ledger ends holding exactly the repo's versions.
  const revert = ledgerOnly.map(v => v.version)

  return { matched, revert, apply, pairings, unresolved }
}

/** Parses `<version>_<name>.sql` filenames into versions. Ignores non-matches. */
export function versionsFromFilenames(files: readonly string[]): Version[] {
  const out: Version[] = []
  for (const f of files) {
    const base = f.replace(/^.*\//, "").replace(/\.sql$/, "")
    const m = /^(\d{14})_(.+)$/.exec(base)
    if (m) out.push({ version: m[1] as string, name: m[2] as string })
  }
  return out.sort((a, b) => a.version.localeCompare(b.version))
}

/**
 * The `supabase migration repair` invocations the plan implies, as argv arrays
 * ready to hand to a spawn. Reverts first, then applies, so a fold-away can
 * never collide with the twin that replaces it. Empty when there is nothing to
 * do; unresolved versions produce no command by design.
 */
export function repairCommands(plan: RepairPlan): string[][] {
  const cmds: string[][] = []
  if (plan.revert.length > 0) {
    cmds.push(["migration", "repair", "--status", "reverted", ...plan.revert])
  }
  if (plan.apply.length > 0) {
    cmds.push(["migration", "repair", "--status", "applied", ...plan.apply])
  }
  return cmds
}
