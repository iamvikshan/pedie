import { describe, expect, test } from "bun:test"
import {
  publicOrderItemsRowSchema,
  publicOrdersRowSchema,
} from "@schemas/supazod"
import {
  BadRequestError,
  Cause,
  ConflictError,
  Effect,
  ForbiddenError,
  GatewayError,
  Layer,
  NotFoundError,
  OrderCallerService,
  RateLimitError,
  RateLimiterService,
  ServiceUnavailableError,
  SupabaseQueryError,
  SupabaseRPCError,
  UnauthorizedError,
  ValidationError,
  queryEffect,
  rpcEffect,
  Exit,
  validatedRpcEffect,
} from "./effect"

describe("tagged domain errors", () => {
  test("constructs all tagged error variants with expected _tag", () => {
    expect(new UnauthorizedError({ message: "Auth required" })._tag).toBe(
      "UnauthorizedError",
    )
    expect(new ForbiddenError({ message: "Forbidden" })._tag).toBe(
      "ForbiddenError",
    )
    expect(new BadRequestError({ message: "Bad input" })._tag).toBe(
      "BadRequestError",
    )
    expect(new ConflictError({ message: "Conflict" })._tag).toBe(
      "ConflictError",
    )
    expect(new RateLimitError({ message: "Too many" })._tag).toBe(
      "RateLimitError",
    )
    expect(
      new GatewayError({
        gateway: "mpesa",
        message: "Timeout",
        status: 504,
      })._tag,
    ).toBe("GatewayError")
    expect(new ServiceUnavailableError({ message: "Disabled" })._tag).toBe(
      "ServiceUnavailableError",
    )
  })
})

describe("queryEffect", () => {
  test("returns data when query succeeds", async () => {
    const result = await Effect.runPromise(
      queryEffect(
        "orders",
        Promise.resolve({ data: { id: "1" }, error: null }),
      ),
    )
    expect(result).toEqual({ id: "1" })
  })

  test("fails with NotFoundError when data is null", async () => {
    const exit = await Effect.runPromiseExit(
      queryEffect("orders", Promise.resolve({ data: null, error: null })),
    )
    expect(exit._tag).toBe("Failure")
    if (Exit.isFailure(exit)) {
      const failure = Cause.findErrorOption(exit.cause)
      expect(failure._tag).toBe("Some")
      if (failure._tag === "Some") {
        expect(failure.value).toBeInstanceOf(NotFoundError)
      }
    }
  })

  test("fails with SupabaseQueryError when error is returned", async () => {
    const exit = await Effect.runPromiseExit(
      queryEffect(
        "orders",
        Promise.resolve({
          data: null,
          error: { code: "PGRST116", message: "Row not found" },
        }),
      ),
    )
    expect(exit._tag).toBe("Failure")
    if (Exit.isFailure(exit)) {
      const failure = Cause.findErrorOption(exit.cause)
      expect(failure._tag).toBe("Some")
      if (failure._tag === "Some") {
        expect(failure.value).toBeInstanceOf(SupabaseQueryError)
      }
    }
  })
})

describe("rpcEffect and validatedRpcEffect", () => {
  test("validatedRpcEffect parses valid RPC payload", async () => {
    const schema = publicOrderItemsRowSchema.shape.quantity
    const value = await Effect.runPromise(
      validatedRpcEffect(
        () => Promise.resolve(3),
        "claim_guest_orders",
        schema,
        "claim_count",
      ),
    )
    expect(value).toBe(3)
  })

  test("validatedRpcEffect fails with ValidationError on schema mismatch", async () => {
    const schema = publicOrdersRowSchema.pick({ id: true })
    const exit = await Effect.runPromiseExit(
      validatedRpcEffect(
        () => Promise.resolve("not-an-object" as unknown as number),
        "claim_guest_orders",
        schema,
        "claim_object",
      ),
    )
    expect(exit._tag).toBe("Failure")
    if (Exit.isFailure(exit)) {
      const failure = Cause.findErrorOption(exit.cause)
      expect(failure._tag).toBe("Some")
      if (failure._tag === "Some") {
        expect(failure.value).toBeInstanceOf(ValidationError)
      }
    }
  })

  test("rpcEffect fails with SupabaseRPCError on rejection", async () => {
    const exit = await Effect.runPromiseExit(
      rpcEffect(
        () => Promise.reject({ code: "P0001", message: "Invalid state" }),
        "checkout_bag",
      ),
    )
    expect(Exit.isFailure(exit)).toBe(true)
    if (Exit.isFailure(exit)) {
      const failure = Cause.findErrorOption(exit.cause)
      expect(failure._tag).toBe("Some")
      if (failure._tag === "Some") {
        expect(failure.value).toBeInstanceOf(SupabaseRPCError)
        expect(failure.value.message).toBe("Invalid state")
      }
    }
  })
})

describe("Context.Tag service injection", () => {
  test("provides OrderCallerService and RateLimiterService via Layer", async () => {
    const program = Effect.gen(function* () {
      const caller = yield* OrderCallerService
      const limiter = yield* RateLimiterService
      yield* limiter.limit("test", caller.userId ?? "anon", 5, "1 m")
      return caller.userId
    })

    const TestLayer = Layer.mergeAll(
      Layer.succeed(OrderCallerService, {
        userId: "user-123",
        sessionId: null,
      }),
      Layer.succeed(RateLimiterService, {
        limit: () => Effect.void,
      }),
    )

    const result = await Effect.runPromise(Effect.provide(program, TestLayer))
    expect(result).toBe("user-123")
  })
})
