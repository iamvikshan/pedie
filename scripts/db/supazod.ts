/**
 * Generate `src/schemas/supazod.ts` (Zod schemas) from a Supabase types file.
 *
 * Ported out of `scripts/db/supabase.sh` so a regen can run WITHOUT the Supabase
 * CLI or an access token: produce `types/supabase.ts` any way you like (e.g. the
 * Supabase MCP `generate_typescript_types`, or the CLI), then:
 *
 *   bun scripts/supazod.ts [inputTypesPath]   # default: types/supabase.ts
 *
 * Handles the ts-to-zod TS-v7 syntax shim, indented numeric field wrapping
 * (`pgNumber()` / `pgNonnegativeNumber()` via `coerceNumericString`), and the
 * auto-gen header with the re-exported `z`.
 */
import { dirname, join } from "node:path"

/**
 * Makes every generated number field survive PostgREST, and marks the money ones
 * non-negative.
 *
 * PostgREST 14.5 uses PostgreSQL JSON aggregation for ordinary responses,
 * emitting `numeric` values as JSON numbers rather than precision-preserving
 * strings, while custom JSON payloads or RPC shapes can still send numeric
 * strings. A plain `z.number()` rejects string inputs, `.parse()` throws, the
 * fetcher's catch returns `[]`, and the page renders empty with nothing but a
 * console line.
 *
 * COERCION DOES NOT ASK WHAT A COLUMN IS CALLED. A name list cannot know which
 * columns are numeric — `msrp` is money and matches no money-ish word — and the
 * cost of a miss is silence, not an error. Every indented `field: z.number()`
 * line becomes `pgNumber()` (or `pgNonnegativeNumber()` for money-named fields):
 *   - `coerceNumericString` only converts non-empty trimmed strings via `Number(v)`,
 *     so `""`, `"   "`, booleans, `NaN`, and `"1e309"` (`Infinity`) are rejected
 *     rather than collapsing to `0` or `1` as `z.coerce.number()` would;
 *   - `.nullable()`/`.optional()` WRAP this, so `null` and `undefined` still
 *     short-circuit;
 *   - transformation is scoped to indented `field: z.number()` lines (including
 *     nested object/array fields in generated RPC return types), leaving inline
 *     expressions untouched.
 *
 * The substring heuristic (`price|amount|msrp|cost|fee|margin|subtotal|value`,
 * excluding `*id*`) has the narrower job of adding `.nonnegative()`, which is a
 * constraint rather than a conversion. That keeps it additive: a name it misses
 * is merely less constrained, never unparseable.
 *
 * Rationale and the wider blueprint: openwiki/architecture/type-boundary.md.
 */
export function coerceNumerics(input: string): { src: string; count: number } {
  let count = 0

  // `id` fields are excluded from the money constraint only; a bigint id still
  // gets plain coercion below like any other number.
  const moneyName =
    /^(\s+)(?!\w*id\w*)(\w*(?:price|amount|msrp|cost|fee|margin|subtotal|value)\w*)\s*:\s*(?:z\.(?:coerce\.)?number\(\)|pgNumber\(\))(?!\.nonnegative\(\))(.*)$/gim

  let src = input.replace(
    moneyName,
    (_m, sp: string, field: string, rest: string) => {
      count++
      return `${sp}${field}: pgNonnegativeNumber()${rest}`
    },
  )

  // Everything else that is a bare number. Anchored on the field position so it
  // cannot touch an already-coerced field or a nested expression.
  src = src.replace(
    /^(\s+)(\w+)\s*:\s*z\.number\(\)(.*)$/gim,
    (_m, sp: string, field: string, rest: string) => {
      count++
      return `${sp}${field}: pgNumber()${rest}`
    },
  )

  return { src, count }
}

/**
 * Tightens Supabase UUID columns (`id` and `*_id`, excluding external/session
 * string IDs) from `z.string()` to `z.uuid()`, so API params and SupaZod
 * consumers share strict UUID validation from the generated schema.
 */
export function coerceUuids(input: string): { src: string; count: number } {
  let count = 0
  const uuidField =
    /^(\s+)(?!(?:p_)?gateway_tx_id\b|gateway_transaction_id\b|provider_message_id\b|(?:p_)?checkout_request_id\b|p_session_id\b|session_id\b)(id|[a-z0-9_]+_id)\s*:\s*z\.string\(\)(.*)$/gm

  let src = input.replace(
    uuidField,
    (_m, sp: string, field: string, rest: string) => {
      count++
      return `${sp}${field}: z.uuid()${rest}`
    },
  )

  // Tighten UUID-valued scalar and array RPC return schemas.
  const uuidScalarRpcReturns =
    /^(export const public(?:CheckoutBag|GenRandomUuidV7)ReturnsSchema = )z\.string\(\)(;)$/gm
  src = src.replace(
    uuidScalarRpcReturns,
    (_m, prefix: string, suffix: string) => {
      count++
      return `${prefix}z.uuid()${suffix}`
    },
  )

  const uuidArrayRpcReturns =
    /^(export const publicCollectionProductIdsReturnsSchema = )z\.array\(z\.string\(\)\)(;)$/gm
  src = src.replace(
    uuidArrayRpcReturns,
    (_m, prefix: string, suffix: string) => {
      count++
      return `${prefix}z.array(z.uuid())${suffix}`
    },
  )

  const appendModifier = (
    block: string,
    pattern: RegExp,
    modifier: ".nullable()" | ".nullish()",
  ): string =>
    block.replace(pattern, (_m, field: string) => {
      count += 1
      return `${field}${modifier}`
    })

  src = src.replace(
    /export const publicReserveReceiptResendReturnsSchema = z\.array\([\s\S]*?\);/,
    block => {
      let updated = appendModifier(
        block,
        /(lease_token: z\.string\(\))(?!\.(?:nullable|nullish)\(\))/,
        ".nullish()",
      )
      updated = appendModifier(
        updated,
        /(reservation_token: z\.string\(\))(?!\.nullable\(\))/,
        ".nullable()",
      )
      return appendModifier(
        updated,
        /(retry_after_seconds: (?:pgNumber|z\.coerce\.number)\(\))(?!\.nullable\(\))/,
        ".nullable()",
      )
    },
  )

  src = src.replace(
    /export const publicClaimNotificationSendReturnsSchema = z\.array\([\s\S]*?\);/,
    block =>
      appendModifier(
        block,
        /(lease_token: z\.string\(\))(?!\.nullable\(\))/,
        ".nullable()",
      ),
  )

  src = src.replace(
    /export const publicStartPaymentOutboxAttemptReturnsSchema = z\.array\([\s\S]*?\);/,
    block =>
      appendModifier(
        block,
        /(lease_expires_at: z\.string\(\))(?!\.nullable\(\))/,
        ".nullable()",
      ),
  )

  src = src.replace(
    /export const publicPublicOfferDestinationReturnsSchema = z\.array\([\s\S]*?\);/,
    block => {
      const updated = appendModifier(
        block,
        /(source: z\.string\(\))(?!\.nullable\(\))/,
        ".nullable()",
      )
      return appendModifier(
        updated,
        /(source_url: z\.string\(\))(?!\.nullable\(\))/,
        ".nullable()",
      )
    },
  )

  return { src, count }
}

// ── CLI ──────────────────────────────────────────────────────────────────────
//
// Guarded so importing this module regenerates nothing. `coerceNumerics` is
// exported for testing, and an unguarded body would make every import a codegen
// run against whatever types happen to be on disk.
if (import.meta.main) {
  const input = process.argv[2] ?? "types/supabase.ts"
  const output = "src/schemas/supazod.ts"

  // 1. Supazod + TS v7 syntax-compatibility shim: ts-to-zod expects an older
  //    SyntaxKind, so alias `typescript` to ts-to-zod's bundled compiler.
  // INTENTIONAL: ts-to-zod resolves its own bundled TypeScript, and supazod is made to use it by patching require.cache before the library loads. ESM has no equivalent: its module registry is not writable.
  // oxlint-disable-next-line unicorn/prefer-module
  const tsToZodDir = dirname(require.resolve("ts-to-zod/package.json"))
  // INTENTIONAL: supazod and the ts-to-zod compiler ship no types; the any is confined to this shim and never reaches an export. ts-to-zod resolves its own bundled TypeScript, and supazod is made to use it by patching require.cache before the library loads. ESM has no equivalent: its module registry is not writable. supazod and the ts-to-zod compiler ship no types; the any stays inside this shim and never reaches an export. ts-to-zod resolves its own bundled TypeScript; supazod is made to use it by patching require.cache before the library loads, which ESM cannot express.
  // oxlint-disable-next-line typescript/no-unsafe-assignment, unicorn/prefer-module
  const tsCompiler = require(
    join(tsToZodDir, "node_modules/typescript/lib/typescript.js"),
  )
  // INTENTIONAL: supazod and the ts-to-zod compiler ship no types; the any is confined to this shim and never reaches an export.
  // oxlint-disable-next-line typescript/no-unsafe-member-access
  tsCompiler.SyntaxKind.JSDocComment = 320
  // INTENTIONAL: ts-to-zod resolves its own bundled TypeScript, and supazod is made to use it by patching require.cache before the library loads. ESM has no equivalent: its module registry is not writable.
  // oxlint-disable-next-line unicorn/prefer-module
  const tsDir = dirname(require.resolve("typescript/package.json"))
  const tsVersionPath = join(tsDir, "lib/version.cjs")
  // @ts-expect-error TS2740 the stub is missing Module's children, isPreloading,
  // parent, path and two further properties
  // INTENTIONAL: only the four fields below are read when the cache entry is
  // resolved. A full Module would have to fabricate a parent chain that no loader
  // ever walks for this entry.
  // INTENTIONAL: ts-to-zod resolves its own bundled TypeScript, and supazod is made to use it by patching require.cache before the library loads. ESM has no equivalent: its module registry is not writable.
  // oxlint-disable-next-line unicorn/prefer-module
  require.cache[tsVersionPath] = {
    id: tsVersionPath,
    filename: tsVersionPath,
    loaded: true,
    // INTENTIONAL: supazod and the ts-to-zod compiler ship no types; the any is confined to this shim and never reaches an export.
    // oxlint-disable-next-line typescript/no-unsafe-assignment
    exports: tsCompiler,
  }
  // INTENTIONAL: ts-to-zod resolves its own bundled TypeScript, and supazod is made to use it by patching require.cache before the library loads. ESM has no equivalent: its module registry is not writable.
  // oxlint-disable-next-line unicorn/prefer-module
  require.cache["typescript"] = require.cache[tsVersionPath]

  // 2. Generate Zod schemas in-process via the library API.
  // INTENTIONAL: supazod and the ts-to-zod compiler ship no types; the any is confined to this shim and never reaches an export. ts-to-zod resolves its own bundled TypeScript, and supazod is made to use it by patching require.cache before the library loads. ESM has no equivalent: its module registry is not writable. supazod and the ts-to-zod compiler ship no types; the any stays inside this shim and never reaches an export. ts-to-zod resolves its own bundled TypeScript; supazod is made to use it by patching require.cache before the library loads, which ESM cannot express.
  // oxlint-disable-next-line typescript/no-unsafe-assignment, unicorn/prefer-module
  const { default: supabaseToZod, supabaseToZodOptionsSchema } = require(
    // INTENTIONAL: ts-to-zod resolves its own bundled TypeScript, and supazod is made to use it by patching require.cache before the library loads. ESM has no equivalent: its module registry is not writable.
    // oxlint-disable-next-line unicorn/prefer-module
    require.resolve("supazod"),
  )
  // INTENTIONAL: supazod and the ts-to-zod compiler ship no types; the any is confined to this shim and never reaches an export. supazod and the ts-to-zod compiler ship no types; the any stays inside this shim and never reaches an export.
  // oxlint-disable-next-line typescript/no-unsafe-assignment, typescript/no-unsafe-call, typescript/no-unsafe-member-access
  const genOpts = supabaseToZodOptionsSchema.parse({
    input,
    output,
    schema: [],
    inlineTypes: true,
  })
  // INTENTIONAL: supazod and the ts-to-zod compiler ship no types; the any is confined to this shim and never reaches an export.
  // oxlint-disable-next-line typescript/no-unsafe-call
  await supabaseToZod(genOpts)

  // 3. Coerce money fields and prepend the canonical header (with re-exported z).
  let src = await Bun.file(output).text()
  const coerced = coerceNumerics(src)
  const uuids = coerceUuids(coerced.src)
  src = uuids.src
  const coercedCount = coerced.count

  // Strip the original zod import so we can place it cleanly under our header.
  src = src.replace('import { z } from "zod";\n', "")

  /**
   * Annotate the recursive JSON schema.
   *
   * supazod emits `export const jsonSchema = z.lazy(() => ... jsonSchema ...)`,
   * which TypeScript cannot infer (TS7022/TS7024: referenced directly or
   * indirectly in its own initializer). The inferred `any` then cascades: every
   * schema that embeds it goes unsafe, which is what produced 117 lint findings
   * and made the file look like it needed a blanket escape. It never did — it
   * needed one type annotation.
   *
   * The alias matters. supazod also emits `export type Json = z.infer<typeof
   * jsonSchema>`, so annotating with the LOCAL `Json` is circular by
   * construction; the structural definition in `types/supabase.ts` is the one
   * that terminates.
   */
  const RECURSIVE_JSON = "export const jsonSchema = z.lazy(() =>"
  if (!src.includes(RECURSIVE_JSON)) {
    throw new Error(
      `supazod output no longer contains "${RECURSIVE_JSON}". The jsonSchema annotation below is what keeps this file typecheckable and lintable without a blanket escape — re-point it at the new shape rather than dropping it.`,
    )
  }
  src = src.replace(
    RECURSIVE_JSON,
    "export const jsonSchema: z.ZodType<SupabaseJson> = z.lazy(() =>",
  )

  const header = [
    "// auto-generated by supabase.sh -- manual edits will be overwritten",
    'import { z } from "zod";',
    'import type { Json as SupabaseJson } from "@app-types/supabase";',
    "// Re-exported so app code imports z from @schemas/supazod (Three-Layer Import Map), never zod directly.",
    "export { z };",
    "const coerceNumericString = (v: unknown) => typeof v === 'string' && v.trim() !== '' ? Number(v) : v;",
    "const pgNumber = () => z.preprocess(coerceNumericString, z.number());",
    "const pgNonnegativeNumber = () => z.preprocess(coerceNumericString, z.number().nonnegative());",
    "",
    "",
  ].join("\n")

  await Bun.write(output, header + src)
  console.log(`Coerced ${coercedCount} money field(s) → ${output}`)
}
