import type { Database } from "@app-types/supabase"
import { Effect, Data, pipe, flow } from "effect"

export { Effect, Data, pipe, flow }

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

export async function runSafe<T>(
  effect: Effect.Effect<T, SupabaseRPCError>,
): Promise<{ ok: true; data: T } | { ok: false; error: SupabaseRPCError }> {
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
