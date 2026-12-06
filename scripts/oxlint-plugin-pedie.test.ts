import { describe, expect, it } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

/**
 * Behavioural tests for the local oxlint plugin: each rule is exercised by
 * running the REAL oxlint against a fixture, so the tests verify what CI will
 * actually report (rule id, and that compliant code stays silent) rather than
 * re-implementing the visitor logic.
 *
 * The plugin path in a config is resolved relative to the CONFIG file, so the
 * fixture config points back at the plugin by absolute path.
 */

const PLUGIN = join(import.meta.dir, "oxlint-plugin-pedie.ts")
const OXLINT = join(
  import.meta.dir,
  "..",
  "node_modules",
  "oxlint",
  "dist",
  "cli.js",
)

/**
 * oxlint's CLI must run under **node**, not the runner. Under `bun test`,
 * `process.execPath` is bun, which cannot host oxlint's native binding — the
 * run dies in the allocator instead of linting. Resolve node explicitly.
 */
const NODE = Bun.which("node") ?? "node"

const RULES = {
  "pedie/no-inline-motion": "error",
  "pedie/no-ad-hoc-zod": "error",
  "pedie/no-legacy-tokens": "error",
  "pedie/no-emoji": "error",
  "pedie/no-silent-catch": "error",
  "pedie/no-ui-enums": "error",
  "pedie/no-client-money-math": "error",
  "pedie/no-native-disclosure": "error",
  "pedie/no-inline-alert": "error",
  "pedie/no-inline-badge": "error",
  "pedie/no-inline-skeleton": "error",
  "pedie/no-stretched-button": "error",
  "pedie/no-button-as-container": "error",
  "pedie/require-scoped-suppression": "error",
  "pedie/no-hover-reveal": "error",
  "pedie/no-archaeology": "error",
  "pedie/no-sr-only-control": "error",
  "pedie/no-double-assertion": "error",
  "pedie/no-handwritten-db-type": "error",
} as const

/** Lints `source` with only the pedie rules on, returning the raw diagnostics. */
async function lint(source: string, filename = "fixture.tsx"): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "pedie-lint-"))
  try {
    await writeFile(join(dir, filename), source)
    await writeFile(
      join(dir, ".oxlintrc.json"),
      JSON.stringify({ jsPlugins: [PLUGIN], rules: RULES }),
    )
    const proc = Bun.spawn([NODE, OXLINT, "-c", ".oxlintrc.json", filename], {
      cwd: dir,
      stdout: "pipe",
      stderr: "pipe",
      // Inherit LD_PRELOAD so a sandbox running the allocator shim keeps it;
      // on a normal machine this is simply unset and nothing changes.
      env: { ...process.env },
    })
    const [stdout, stderr] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
    ])
    await proc.exited
    return stdout + stderr
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

/** Diagnostic lines attributable to one pedie rule. */
function hits(output: string, rule: string): string[] {
  return output.split("\n").filter(line => line.includes(`pedie(${rule})`))
}

describe("pedie/no-inline-motion", () => {
  it("flags an inline variants or transition object", async () => {
    const out = await lint(
      `export const C = () => <motion.div variants={{ hidden: { opacity: 0 } }} transition={{ duration: 0.2 }} />`,
    )
    expect(hits(out, "no-inline-motion")).toHaveLength(2)
  })

  it("allows a named export from @lib/motion", async () => {
    const out = await lint(
      `export const C = () => <motion.div variants={fadeInUp} transition={springTransition} />`,
    )
    expect(hits(out, "no-inline-motion")).toHaveLength(0)
  })
})

describe("pedie/no-ad-hoc-zod", () => {
  it("flags a hand-written zod primitive", async () => {
    const out = await lint(`export const s = z.string()`)
    expect(hits(out, "no-ad-hoc-zod")).toHaveLength(1)
  })

  it("allows type-level use of the namespace", async () => {
    // `z.infer<typeof schema>` is how a narrowed type is derived from supazod;
    // only CALLS re-coerce, so type position must stay legal.
    const out = await lint(
      `import type { z } from "zod"\nexport type Row = z.infer<typeof rowSchema>`,
      "fixture.ts",
    )
    expect(hits(out, "no-ad-hoc-zod")).toHaveLength(0)
  })
})

describe("pedie/no-legacy-tokens", () => {
  it("flags legacy ink and surface token names", async () => {
    // Assembled rather than written literally: a literal legacy class here
    // would make this test file violate the very rule it is testing.
    const legacy = `"text-${"ink"}", "bg-${"surface"}-variant"`
    const out = await lint(
      `export const C = () => <div className={cn(${legacy})} />`,
    )
    expect(hits(out, "no-legacy-tokens")).toHaveLength(2)
  })

  it("flags raw hex used to style an element", async () => {
    const out = await lint(
      `export const C = () => <path fill="#4285F4" className="bg-[#22c55e]" />`,
    )
    expect(hits(out, "no-legacy-tokens")).toHaveLength(2)
  })

  it("allows hex carried as data, not styling", async () => {
    // Catalog colour swatches (`color_hex`) and fixtures are data.
    const out = await lint(
      `export const swatch = { color_hex: "#cccccc" }\nexport const list = ["#ffffff", "#f5e6d3"]`,
      "fixture.ts",
    )
    expect(hits(out, "no-legacy-tokens")).toHaveLength(0)
  })

  it("allows the standard semantic tokens", async () => {
    const out = await lint(
      `export const C = () => <div className="bg-card text-muted-foreground border-border" />`,
    )
    expect(hits(out, "no-legacy-tokens")).toHaveLength(0)
  })
})

describe("pedie/no-emoji", () => {
  it("flags emoji in a string and in a comment", async () => {
    const out = await lint(
      `// celebrate\u{1F389}\nexport const label = "done \u{2705}"`,
      "fixture.ts",
    )
    expect(hits(out, "no-emoji")).toHaveLength(2)
  })

  it("allows typographic arrows used in prose", async () => {
    // `role -> permission` style comments are everywhere in this codebase and
    // are not emoji; a naive symbol range would flag them.
    const out = await lint(
      `// maps role\u{2192}permission, and a\u{2194}b\nexport const x = 1`,
      "fixture.ts",
    )
    expect(hits(out, "no-emoji")).toHaveLength(0)
  })
})

describe("pedie/no-silent-catch", () => {
  it("flags a catch that swallows without logging", async () => {
    const out = await lint(
      `export function f() {
  try {
    risky()
  } catch {
    setError("failed")
  }
}`,
      "fixture.ts",
    )
    expect(hits(out, "no-silent-catch")).toHaveLength(1)
  })

  it("allows a catch that logs with context", async () => {
    const out = await lint(
      `export function f() {
  try {
    risky()
  } catch (error) {
    console.error("f failed", { error, context: { function: "f" } })
  }
}`,
      "fixture.ts",
    )
    expect(hits(out, "no-silent-catch")).toHaveLength(0)
  })

  it("allows a catch that rethrows to a logging caller", async () => {
    const out = await lint(
      `export function f() {
  try {
    risky()
  } catch (error) {
    throw error
  }
}`,
      "fixture.ts",
    )
    expect(hits(out, "no-silent-catch")).toHaveLength(0)
  })
})

describe("pedie/no-ui-enums", () => {
  it("flags a hand-written union of domain values", async () => {
    const out = await lint(
      `export type OrderStatus = "bag" | "processing" | "fulfilled"`,
      "fixture.ts",
    )
    expect(hits(out, "no-ui-enums")).toHaveLength(1)
  })

  it("allows presentational unions that no ENUM owns", async () => {
    // A control size and a scroll direction describe presentation, not domain
    // state, so Postgres has no opinion about them.
    const out = await lint(
      `export type SearchFieldSize = "sm" | "md"
export type ScrollDirection = "up" | "down"`,
      "fixture.ts",
    )
    expect(hits(out, "no-ui-enums")).toHaveLength(0)
  })
})

describe("pedie/no-client-money-math", () => {
  it("flags a total derived in the client", async () => {
    const out = await lint(
      `export function f(totals: Totals) {
  return totals.subtotal - totals.discount
}`,
      "fixture.ts",
    )
    expect(hits(out, "no-client-money-math")).toHaveLength(1)
  })

  it("allows a sort comparator on one money field", async () => {
    // `a.price - b.price` compares the same field across two records; it never
    // produces a new monetary value.
    const out = await lint(
      `export const cheapest = (offers: Offer[]) =>
  [...offers].sort((a, b) => a.price - b.price)`,
      "fixture.ts",
    )
    expect(hits(out, "no-client-money-math")).toHaveLength(0)
  })

  it("allows arithmetic on counts that merely sound monetary", async () => {
    const out = await lint(
      `export const f = (totalPages: number) => totalPages - 2`,
      "fixture.ts",
    )
    expect(hits(out, "no-client-money-math")).toHaveLength(0)
  })
})

describe("inline imposters", () => {
  it("flags a status-tinted div standing in for Alert", async () => {
    const out = await lint(
      `export const C = () => <div className="rounded-xl p-3 text-sm bg-destructive/15">err</div>`,
    )
    expect(hits(out, "no-inline-alert")).toHaveLength(1)
  })

  it("allows the real Alert primitive", async () => {
    const out = await lint(
      `export const C = () => <Alert variant="destructive">err</Alert>`,
    )
    expect(hits(out, "no-inline-alert")).toHaveLength(0)
  })

  it("flags a rounded small-text filled span standing in for Badge", async () => {
    const out = await lint(
      `export const C = () => <span className="rounded-full bg-primary/10 px-2 text-[10px]">New</span>`,
    )
    expect(hits(out, "no-inline-badge")).toHaveLength(1)
  })

  it("does not flag a bare dot, which is not a badge", async () => {
    // Round + filled but no text: an indicator dot, not a pill.
    const out = await lint(
      `export const C = () => <span className="size-1.5 rounded-full bg-primary" />`,
    )
    expect(hits(out, "no-inline-badge")).toHaveLength(0)
  })

  it("flags animate-pulse standing in for Skeleton", async () => {
    const out = await lint(
      `export const C = () => <div className="h-4 w-32 animate-pulse rounded bg-muted" />`,
    )
    expect(hits(out, "no-inline-skeleton")).toHaveLength(1)
  })

  it("flags a stretched Button", async () => {
    const out = await lint(
      `export const C = () => <Button className="w-full">Checkout</Button>`,
    )
    expect(hits(out, "no-stretched-button")).toHaveLength(1)
  })

  it("allows a Button that sizes to its content", async () => {
    const out = await lint(
      `export const C = () => <Button size="sm">Save</Button>`,
    )
    expect(hits(out, "no-stretched-button")).toHaveLength(0)
  })

  it("flags a Button stripped of its own shape", async () => {
    const out = await lint(
      `export const C = () => <Button className="block w-full p-0 h-auto text-left">card</Button>`,
    )
    expect(hits(out, "no-button-as-container")).toHaveLength(1)
  })

  it("allows a Button carrying a single positioning utility", async () => {
    // One utility is layout glue, not dismantling the primitive.
    const out = await lint(
      `export const C = () => <Button className="ml-2">Save</Button>`,
    )
    expect(hits(out, "no-button-as-container")).toHaveLength(0)
  })
})

describe("pedie/no-native-disclosure", () => {
  it("flags native details and summary", async () => {
    const out = await lint(
      `export const C = () => <details><summary>More</summary>body</details>`,
    )
    expect(hits(out, "no-native-disclosure")).toHaveLength(2)
  })

  it("allows the Accordion primitive", async () => {
    const out = await lint(
      `export const C = () => <Accordion><AccordionTrigger>More</AccordionTrigger></Accordion>`,
    )
    expect(hits(out, "no-native-disclosure")).toHaveLength(0)
  })
})

describe("pedie/no-hover-reveal", () => {
  const RULE = "no-hover-reveal"

  it("flags chrome revealed on hover with no focus equivalent", async () => {
    const out = await lint(
      `export const C = () => <div className='opacity-0 group-hover:opacity-100'><button /></div>`,
    )
    expect(hits(out, RULE)).toHaveLength(1)
  })

  // The exact spelling the hero pill used.
  it("flags the responsive form", async () => {
    const out = await lint(
      `export const C = () => <div className='md:opacity-0 md:group-hover:opacity-100'><button /></div>`,
    )
    expect(hits(out, RULE)).toHaveLength(1)
  })

  it("allows it when focus reveals it too", async () => {
    const out = await lint(
      `export const C = () => <div className='opacity-0 hover:opacity-100 focus-within:opacity-100'><button /></div>`,
    )
    expect(hits(out, RULE)).toHaveLength(0)
  })

  // The shape ControlIsland settled on: always present, merely quieter.
  it("allows quiet-at-rest chrome that never fully hides", async () => {
    const out = await lint(
      `export const C = () => <div className='opacity-70 hover:opacity-100 focus-within:opacity-100'><button /></div>`,
    )
    expect(hits(out, RULE)).toHaveLength(0)
  })

  /**
   * A self-closing element cannot contain a focusable descendant, so there is
   * nothing for a keyboard user to fall into and a decorative reveal is
   * legitimate. `promise-card`'s hover glow is the real instance of this.
   */
  it("allows a decorative self-closing hover glow", async () => {
    const out = await lint(
      `export const C = () => <div className='opacity-0 group-hover:opacity-100 blur-3xl' />`,
    )
    expect(hits(out, RULE)).toHaveLength(0)
  })

  it("ignores a hover effect that is not a reveal", async () => {
    const out = await lint(
      `export const C = () => <div className='bg-muted hover:bg-accent'><button /></div>`,
    )
    expect(hits(out, RULE)).toHaveLength(0)
  })
})

describe("pedie/require-scoped-suppression", () => {
  const RULE = "require-scoped-suppression"

  it("flags a ts-expect-error that names no error code", async () => {
    const out = await lint(
      [
        `// @ts-expect-error the types disagree here`,
        `// INTENTIONAL: a reason long enough to satisfy the explainer check`,
        `export const a: number = "x"`,
      ].join("\n"),
      "fixture.ts",
    )
    expect(hits(out, RULE)).toHaveLength(1)
  })

  it("flags a suppression with no INTENTIONAL explainer", async () => {
    const out = await lint(
      [
        `// @ts-expect-error TS2322 string is not assignable to number`,
        `export const a: number = "x"`,
      ].join("\n"),
      "fixture.ts",
    )
    expect(hits(out, RULE)).toHaveLength(1)
  })

  it("flags a file-wide disable even when it names a rule", async () => {
    const out = await lint(
      [
        `/* eslint-disable typescript/no-explicit-any */`,
        `// INTENTIONAL: a reason long enough to satisfy the explainer check`,
        `export const a = 1`,
      ].join("\n"),
      "fixture.ts",
    )
    expect(hits(out, RULE)).toHaveLength(1)
  })

  it("allows a scoped, coded, explained suppression", async () => {
    const out = await lint(
      [
        `// @ts-expect-error TS2322 string is not assignable to number`,
        `// INTENTIONAL: the fixture asserts the compliant shape stays silent`,
        `export const a: number = "x"`,
      ].join("\n"),
      "fixture.ts",
    )
    expect(hits(out, RULE)).toHaveLength(0)
  })

  // Prose that merely names a directive must stay silent — otherwise the rule
  // flags its own documentation, and every comment about a suppression.
  it("ignores prose that only mentions a directive", async () => {
    const out = await lint(
      [
        `// The @ts-expect-error above is load-bearing; see eslint-disable docs.`,
        `export const a = 1`,
      ].join("\n"),
      "fixture.ts",
    )
    expect(hits(out, RULE)).toHaveLength(0)
  })

  // Each `//` line is its own comment node, so the explainer walk has to span
  // the whole block: read one line only, and a multi-line reason registers as
  // an unexplained suppression.
  it("accepts an explainer spanning several comment lines", async () => {
    const out = await lint(
      [
        `export const C = () => (`,
        `  // INTENTIONAL: the reason runs past one line, which is normal for a`,
        `  // suppression worth keeping, and the walk must span the whole block.`,
        `  // oxlint-disable-next-line react/forbid-elements`,
        `  <button type='button' />`,
        `)`,
      ].join("\n"),
    )
    expect(hits(out, RULE)).toHaveLength(0)
  })
})

describe("pedie/no-archaeology", () => {
  const RULE = "no-archaeology"

  it("flags a comment describing code that was replaced", async () => {
    const out = await lint(
      [
        `// The plate used to be the wrapper itself carrying the pulse.`,
        `export const a = 1`,
      ].join("\n"),
      "fixture.ts",
    )
    expect(hits(out, RULE)).toHaveLength(1)
  })

  it("flags a comment naming the approach that was discarded", async () => {
    const out = await lint(
      [`// Replaces the old three-card stack.`, `export const a = 1`].join(
        "\n",
      ),
      "fixture.ts",
    )
    expect(hits(out, RULE)).toHaveLength(1)
  })

  /**
   * The purpose sense of "used to" is ordinary English and appears throughout
   * the codebase — it either follows a copula or elides its subject. Flagging
   * it would make the rule unsatisfiable in prose that has nothing to do with
   * history.
   */
  it("allows the purpose sense of the same phrase", async () => {
    const out = await lint(
      [
        `/**`,
        ` * Magic byte signatures.`,
        ` * Used to validate that content matches the claimed MIME type.`,
        ` */`,
        `// The map is keyed by offer_id (used to remove the item).`,
        `// A literal that is used to style an element is a design token.`,
        `export const a = 1`,
      ].join("\n"),
      "fixture.ts",
    )
    expect(hits(out, RULE)).toHaveLength(0)
  })

  /**
   * `previous` and `last` name real runtime concepts. A rule that cannot tell
   * "the previous render" from "the previous implementation" would fire on
   * every React comment in the repo.
   */
  it("allows runtime uses of previous", async () => {
    const out = await lint(
      [
        `// Rendered more hooks than during the previous render.`,
        `// ArrowLeft moves to the previous tab.`,
        `export const a = 1`,
      ].join("\n"),
      "fixture.ts",
    )
    expect(hits(out, RULE)).toHaveLength(0)
  })

  // A suppression directive is machine syntax. Its wording is fixed by the
  // linter, so the prose rules cannot apply to it.
  it("ignores suppression directives", async () => {
    const out = await lint(
      [
        `// oxlint-disable-next-line no-unused-vars -- the old name is kept`,
        `// INTENTIONAL: fixture asserts directives are exempt from prose rules`,
        `export const a = 1`,
      ].join("\n"),
      "fixture.ts",
    )
    expect(hits(out, RULE)).toHaveLength(0)
  })
})

describe("pedie/no-sr-only-control", () => {
  const RULE = "no-sr-only-control"

  /**
   * The bug this exists for shipped. A colour swatch wrapped an 18px `Radio`
   * marked `sr-only`; the class lost the cascade to the primitive's own
   * `relative size-4.5`, so the control stayed in flow and squeezed the colour
   * fill from 32px to 20px. Invisible either way, which is why nobody caught it
   * by looking.
   */
  it("flags sr-only on a control that sizes itself", async () => {
    const out = await lint(
      `export const C = () => <Radio value='a' className='sr-only' />`,
    )
    expect(hits(out, RULE)).toHaveLength(1)
  })

  it("flags it among other classes", async () => {
    const out = await lint(
      `export const C = () => <Radio value='a' className='mt-2 sr-only shrink-0' />`,
    )
    expect(hits(out, RULE)).toHaveLength(1)
  })

  /**
   * `Checkbox` carries the identical hazard and now carries the prop, so it is
   * in scope. A control joins the set once its fix compiles, and not before.
   */
  it("covers Checkbox, which has the same hazard and the same escape", async () => {
    const out = await lint(
      `export const C = () => <Checkbox className='mt-2 sr-only shrink-0' />`,
    )
    expect(hits(out, RULE)).toHaveLength(1)
  })

  /**
   * Nothing in this codebase is a `Switch`, so naming one would guard a hazard
   * nobody can reach and give the rule a rule-shaped hole to grow into.
   */
  it("does not guard controls that do not exist", async () => {
    const out = await lint(
      `export const C = () => <Switch className='sr-only' />`,
    )
    expect(hits(out, RULE)).toHaveLength(0)
  })

  it("allows the prop that actually replaces the geometry", async () => {
    const out = await lint(
      `export const C = () => <Radio value='a' visuallyHidden />`,
    )
    expect(hits(out, RULE)).toHaveLength(0)
  })

  /**
   * Plain elements do not size themselves, so `sr-only` behaves there and is
   * the correct way to hide a caption or a live region.
   */
  it("leaves sr-only on ordinary elements alone", async () => {
    const out = await lint(
      `export const C = () => <span className='sr-only'>Slide 1 of 3</span>`,
    )
    expect(hits(out, RULE)).toHaveLength(0)
  })
})

describe("pedie/no-double-assertion", () => {
  const RULE = "no-double-assertion"

  it("flags an unexplained as unknown as cast", async () => {
    const out = await lint(`const x = 1 as unknown as string`)
    expect(hits(out, RULE)).toHaveLength(1)
  })

  it("allows as unknown as when accompanied by an INTENTIONAL explainer", async () => {
    const out = await lint(
      [
        "// INTENTIONAL: third-party SDK omits this generated table",
        "const x = 1 as unknown as string",
      ].join("\n"),
    )
    expect(hits(out, RULE)).toHaveLength(0)
  })

  it("does not exempt an as unknown as cast from an INTENTIONAL comment below it", async () => {
    const out = await lint(
      [
        "const x = 1 as unknown as string",
        "// INTENTIONAL: comment below must not exempt the cast above",
      ].join("\n"),
    )
    expect(hits(out, RULE)).toHaveLength(1)
  })
})

describe("pedie/no-handwritten-db-type", () => {
  const RULE = "no-handwritten-db-type"

  it("flags an inline object type literal on queryEffect", async () => {
    const out = await lint(`
      const x = queryEffect<{ id: string; gateway_amount: number | null }>(
        "orders",
        q,
      )
    `)
    expect(hits(out, RULE)).toHaveLength(1)
  })

  it("flags nested inline object type literals in array, union, and generic wrappers", async () => {
    const out = await lint(`
      const a = queryEffect<{ id: string }[]>("orders", q)
      const b = queryEffect<{ id: string } | null>("orders", q)
      const c = queryEffect<Partial<{ id: string }>>("orders", q)
    `)
    expect(hits(out, RULE)).toHaveLength(3)
  })

  it("allows generated row types and inferred queryEffect calls", async () => {
    const out = await lint(`
      const a = queryEffect<PublicOrdersRow>("orders", q)
      const b = queryEffect("orders", q)
    `)
    expect(hits(out, RULE)).toHaveLength(0)
  })
})
