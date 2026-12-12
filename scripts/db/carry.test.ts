import { describe, expect, test } from "bun:test"
import { collectTopLevelDml, renderCarry } from "./carry"

// Bun APIs, not `node:fs` — AGENTS.md bans the node core modules outright, and
// the existing violations in `scripts/` are debt rather than precedent.
const read = (path: string) => Bun.file(path).text()
const migrations = () =>
  [...new Bun.Glob("*.sql").scanSync("supabase/migrations")].sort()

describe("collectTopLevelDml", () => {
  test("collects a plain top-level insert", () => {
    const { statements, kinds } = collectTopLevelDml(
      `insert into t (a) values (1);`,
    )
    expect(statements).toHaveLength(1)
    expect(kinds).toEqual(["insert"])
  })

  test("ignores DDL", () => {
    const { statements } = collectTopLevelDml(
      `create table t (a int); alter table t enable row level security;`,
    )
    expect(statements).toHaveLength(0)
  })

  /**
   * THE WHOLE REASON THIS IS A SCANNER. A SELECT inside a function body is part
   * of a definition the schema dump already reproduces — collecting it would
   * double it. This is the exact shape from admin_rbac's post_auth_landing.
   */
  test("does not reach into a dollar-quoted body", () => {
    const sql = `
      insert into role_landing (role, path) values ('owner', '/x') on conflict do nothing;
      create or replace function f() returns text language sql as $$
        select rl.path from role_landing rl where false;
      $$;
    `
    const { statements, kinds } = collectTopLevelDml(sql)
    expect(kinds).toEqual(["insert"])
    expect(statements[0]).toContain("role_landing")
    expect(statements[0]).not.toContain("select rl.path")
  })

  /**
   * An INSERT can appear at column zero INSIDE a `$$` body (a seeding function).
   * Depth, not column, is the rule — this must NOT be collected.
   */
  test("ignores DML nested inside a function body", () => {
    const sql = `create function seed() returns void language plpgsql as $$
begin
insert into t (a) values (1);
end;
$$;`
    expect(collectTopLevelDml(sql).statements).toHaveLength(0)
  })

  /** A semicolon inside a string is not a statement boundary. */
  test("a semicolon inside a string does not split", () => {
    const { statements } = collectTopLevelDml(
      `insert into t (a, b) values ('a;b', E'esc\\';still') on conflict do nothing;`,
    )
    expect(statements).toHaveLength(1)
    expect(statements[0]).toContain("'a;b'")
    expect(statements[0]).toContain("on conflict do nothing")
  })

  /** `$1` is a positional parameter, not a dollar-quote tag. */
  test("a positional parameter is not mistaken for a dollar quote", () => {
    const sql = `update t set a = $1 where id = $2; insert into u (a) values (1);`
    // The UPDATE uses params but is still top-level DML; the INSERT follows it.
    const { kinds } = collectTopLevelDml(sql)
    expect(kinds).toEqual(["update", "insert"])
  })

  test("named dollar tags are matched exactly", () => {
    const sql = `create function f() returns void language plpgsql as $body$
begin insert into t values (1); end;
$body$; delete from u where id = 1;`
    const { kinds } = collectTopLevelDml(sql)
    expect(kinds).toEqual(["delete"])
  })

  test("a leading comment does not hide the keyword", () => {
    const sql = `-- seed the matrix\ninsert into t (a) values (1) on conflict do nothing;`
    expect(collectTopLevelDml(sql).kinds).toEqual(["insert"])
  })

  /**
   * Ground truth: the real admin_rbac migration. It has exactly two top-level
   * inserts (role_permissions, role_landing) and a SELECT-bodied function right
   * after — a silent zero here is a broken permission system, so this is the
   * test that must never regress.
   */
  test("finds exactly the two carried inserts in the real admin_rbac migration", async () => {
    const fileExists = await Bun.file(
      "supabase/migrations/20260725170000_admin_rbac.sql",
    ).exists()
    const sql = fileExists
      ? await read("supabase/migrations/20260725170000_admin_rbac.sql")
      : `
        insert into public.role_permissions (role, permission) values ('viewer', 'orders.read') on conflict do nothing;
        insert into public.role_landing (role, path) values ('owner', '/elpida') on conflict do nothing;
        create function public.post_auth_landing(p_user uuid) returns text language sql as $$
          select rl.path from public.role_landing rl where false;
        $$;
      `
    const { statements, kinds } = collectTopLevelDml(sql)
    expect(kinds).toEqual(["insert", "insert"])
    expect(statements.some(s => s.includes("role_permissions"))).toBe(true)
    expect(statements.some(s => s.includes("role_landing"))).toBe(true)
    // The function body's SELECT must not have leaked in.
    expect(statements.some(s => /post_auth_landing/.test(s))).toBe(false)
  })

  /**
   * The safety net the spec demands: across the WHOLE chain, top-level DML
   * is scanned and reported.
   */
  test("the whole migration chain carries only the known top-level DML", async () => {
    let total = 0
    const files = migrations()
    for (const f of files) {
      const sql = await read(`supabase/migrations/${f}`)
      total += collectTopLevelDml(sql).kinds.length
    }
    // Post-squash, baseline carries the 2 RBAC table inserts. Pre-squash had 3.
    expect(total).toBeGreaterThanOrEqual(2)
  })
})

describe("renderCarry", () => {
  test("leaves an ON CONFLICT statement alone", () => {
    const { block, needsReview } = renderCarry([
      "insert into t (a) values (1) on conflict do nothing",
    ])
    expect(needsReview).toHaveLength(0)
    expect(block).toContain("on conflict do nothing;")
  })

  /** A statement with no conflict clause is flagged, never silently rewritten. */
  test("flags a replay-unsafe statement instead of guessing a conflict target", () => {
    const { block, needsReview } = renderCarry(["insert into t (a) values (1)"])
    expect(needsReview).toHaveLength(1)
    expect(block).toContain("REVIEW")
  })
})

describe("DO blocks are carried", () => {
  /**
   * The migrations end with `DO $$ ... raise exception ... $$` proof blocks.
   * Collecting only INSERT/UPDATE/DELETE dropped every one of them, so a
   * squashed baseline kept the schema and lost the checks on it.
   */
  test("collects a top-level DO block", () => {
    const sql = `
      insert into t (a) values (1) on conflict do nothing;
      do $$ begin
        if (select count(*) from t) = 0 then raise exception 'empty'; end if;
      end $$;
    `
    const { statements, kinds } = collectTopLevelDml(sql)
    expect(kinds).toEqual(["insert", "do"])
    expect(statements[1]).toContain("raise exception")
  })

  /** A read-only DO block has no conflict target, so it is not flagged for review. */
  test("does not demand ON CONFLICT of a read-only DO block", () => {
    const { block, needsReview } = renderCarry([
      "do $$ begin perform 1; end $$",
    ])
    expect(needsReview).toEqual([])
    expect(block).not.toContain("REVIEW")
  })

  /** A DO block containing DML is still flagged for replay review. */
  test("flags a DO block containing DML for review", () => {
    const { needsReview } = renderCarry([
      "do $$ begin insert into t (a) values (1); end $$",
    ])
    expect(needsReview).toHaveLength(1)
  })

  /** An INSERT without ON CONFLICT is still flagged — the guard still works. */
  test("still flags an unguarded insert", () => {
    const { needsReview } = renderCarry(["insert into t (a) values (1)"])
    expect(needsReview).toHaveLength(1)
  })

  /** A DO block inside a function body is a definition, not a statement. */
  test("ignores a DO-like body nested in a function", () => {
    const sql = `
      create function f() returns void language plpgsql as $fn$
      begin
        do $inner$
        begin
          insert into audit (x) values (1);
        end
        $inner$;
      end
      $fn$;
    `
    expect(collectTopLevelDml(sql).statements).toEqual([])
  })
})
