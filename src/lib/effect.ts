import type { Database } from "@app-types/supabase"
import type { createAdminClient } from "@lib/supabase/admin"
import type { z } from "@schemas/supazod"
import { Cause, Context, Data, Effect, Exit, Layer, flow, pipe } from "effect"

export { Cause, Context, Data, Effect, Exit, Layer, flow, pipe }

// ── Tagged Domain & Infrastructure Errors ────────────────────────────────────

export class SupabaseQueryError extends Data.TaggedError("SupabaseQueryError")<{
  readonly table: string
  readonly code: string
  readonly message: string
  readonly context?: Record<string, unknown>
}> {}

export class SupabaseRPCError extends Data.TaggedError("SupabaseRPCError")<{
  readonly rpc: string
  readonly code: string
  readonly message: string
  readonly context?: Record<string, unknown>
}> {}

export class ValidationError extends Data.TaggedError("ValidationError")<{
  readonly schema: string
  readonly message: string
  readonly input?: unknown
}> {}

export class NotFoundError extends Data.TaggedError("NotFoundError")<{
  readonly resource: string
  readonly identifier: string
}> {}

export class UnauthorizedError extends Data.TaggedError("UnauthorizedError")<{
  readonly message: string
}> {}

export class ForbiddenError extends Data.TaggedError("ForbiddenError")<{
  readonly message: string
}> {}

export class BadRequestError extends Data.TaggedError("BadRequestError")<{
  readonly message: string
}> {}

export class ConflictError extends Data.TaggedError("ConflictError")<{
  readonly message: string
}> {}

export class RateLimitError extends Data.TaggedError("RateLimitError")<{
  readonly message: string
}> {}

export class GatewayError extends Data.TaggedError("GatewayError")<{
  readonly gateway: "mpesa" | "paypal" | "resend"
  readonly message: string
  readonly status?: number
}> {}

export class ServiceUnavailableError extends Data.TaggedError(
  "ServiceUnavailableError",
)<{
  readonly message: string
}> {}

export type AppError =
  | SupabaseQueryError
  | SupabaseRPCError
  | ValidationError
  | NotFoundError
  | UnauthorizedError
  | ForbiddenError
  | BadRequestError
  | ConflictError
  | RateLimitError
  | GatewayError
  | ServiceUnavailableError

// ── Service Tags (Dependency Injection) ──────────────────────────────────────

export type AdminSupabaseClient = ReturnType<typeof createAdminClient>

export class SupabaseAdmin extends Context.Tag("SupabaseAdmin")<
  SupabaseAdmin,
  AdminSupabaseClient
>() {}

export type RateLimitWindow = `${number} s` | `${number} m` | `${number} h`

export class RateLimiterService extends Context.Tag("RateLimiterService")<
  RateLimiterService,
  {
    readonly limit: (
      prefix: string,
      key: string,
      requests: number,
      window: RateLimitWindow,
    ) => Effect.Effect<void, RateLimitError>
  }
>() {}

export type OrderCallerIdentity = Readonly<{
  userId: string | null
  sessionId: string | null
}>

export class OrderCallerService extends Context.Tag("OrderCallerService")<
  OrderCallerService,
  OrderCallerIdentity
>() {}

// ── Data-Boundary Effects ────────────────────────────────────────────────────

export function queryEffect<T>(
  table: string,
  query: PromiseLike<{
    data: T | null
    error: { code: string; message: string } | null
  }>,
): Effect.Effect<T, SupabaseQueryError | NotFoundError> {
  return Effect.tryPromise({
    try: async () => {
      const result = await query
      if (result.error) {
        throw new SupabaseQueryError({
          table,
          code: result.error.code,
          message: result.error.message,
        })
      }
      return result.data as T
    },
    catch: e =>
      e instanceof SupabaseQueryError
        ? e
        : new SupabaseQueryError({
            table,
            code: "UNKNOWN",
            message: String(e),
          }),
  }).pipe(
    Effect.flatMap(data =>
      data === null
        ? Effect.fail(
            new NotFoundError({
              resource: table,
              identifier: "query returned null",
            }),
          )
        : Effect.succeed(data),
    ),
  )
}

export function rpcEffect<FnName extends keyof Database["public"]["Functions"]>(
  call: () => Promise<Database["public"]["Functions"][FnName]["Returns"]>,
  rpcName: FnName,
  context?: Record<string, unknown>,
): Effect.Effect<
  Database["public"]["Functions"][FnName]["Returns"],
  SupabaseRPCError
> {
  return Effect.tryPromise({
    try: async () => {
      const data = await call()
      return data
    },
    catch: e => {
      const getCode = (err: unknown): string =>
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        typeof err.code === "string"
          ? err.code
          : "UNKNOWN"
      const getMessage = (err: unknown): string =>
        typeof err === "object" &&
        err !== null &&
        "message" in err &&
        typeof err.message === "string"
          ? err.message
          : String(err)
      return new SupabaseRPCError({
        rpc: rpcName,
        code: getCode(e),
        message: getMessage(e),
        ...(context ? { context } : {}),
      })
    },
  })
}

export function validatedRpcEffect<
  FnName extends keyof Database["public"]["Functions"],
  S extends z.ZodType,
>(
  call: () => Promise<Database["public"]["Functions"][FnName]["Returns"]>,
  rpcName: FnName,
  schema: S,
  schemaName: string,
  context?: Record<string, unknown>,
): Effect.Effect<z.infer<S>, SupabaseRPCError | ValidationError> {
  return rpcEffect(call, rpcName, context).pipe(
    Effect.flatMap(data => {
      const parsed = schema.safeParse(data)
      if (!parsed.success) {
        return Effect.logError("RPC payload validation failed").pipe(
          Effect.annotateLogs({
            rpc: rpcName,
            schema: schemaName,
            issues: parsed.error.issues.map(i => i.message).join("; "),
          }),
          Effect.flatMap(() =>
            Effect.fail(
              new ValidationError({
                schema: schemaName,
                message: parsed.error.issues[0]?.message ?? "Validation failed",
                input: data,
              }),
            ),
          ),
        )
      }
      return Effect.succeed(parsed.data as z.infer<S>)
    }),
  )
}

export async function runSafe<T, E = SupabaseRPCError>(
  effect: Effect.Effect<T, E>,
): Promise<{ ok: true; data: T } | { ok: false; error: E | SupabaseRPCError }> {
  const exit = await Effect.runPromiseExit(effect)
  if (exit._tag === "Success") {
    return { ok: true, data: exit.value }
  }
  const cause = exit.cause
  if (cause._tag === "Fail") {
    return { ok: false, error: cause.error }
  }
  return {
    ok: false,
    error: new SupabaseRPCError({
      rpc: "unknown",
      code: "DEFECT",
      message:
        cause._tag === "Die"
          ? String(cause.defect)
          : `Effect failure: ${cause._tag}`,
    }),
  }
}
