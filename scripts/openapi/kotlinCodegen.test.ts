import { describe, expect, test } from "bun:test"
import {
  buildOperationName,
  generateKotlinArtifacts,
  type OpenApiDoc,
} from "./kotlinCodegen"

describe("buildOperationName", () => {
  test("maps HTTP method and path to deterministic camelCase method names", () => {
    expect(buildOperationName("get", "/api/health")).toBe("getHealth")
    expect(buildOperationName("post", "/api/orders/{id}/cancel")).toBe(
      "postOrdersIdCancel",
    )
    expect(buildOperationName("delete", "/api/orders/items/{id}")).toBe(
      "deleteOrdersItemsId",
    )
  })
})

describe("generateKotlinArtifacts", () => {
  test("generates deterministic @Serializable DTOs and Ktor client from contracts/openapi.json", async () => {
    const doc = (await Bun.file(
      `${import.meta.dir}/../../contracts/openapi.json`,
    ).json()) as OpenApiDoc

    const first = generateKotlinArtifacts(doc)
    const second = generateKotlinArtifacts(doc)
    expect(first).toEqual(second)

    expect(first.dtoSource).toContain("@Serializable")
    expect(first.dtoSource).toContain("data class GetHealthResponse")
    expect(first.clientSource).toContain("class ApiClient(")
    expect(first.clientSource).toContain(
      "suspend fun getHealth(): GetHealthResponse",
    )
    expect(first.clientSource).toContain(
      "suspend fun postOrdersIdCancel(id: String, origin: String? = null)",
    )
    expect(first.clientSource).toContain("${id.toString().encodeURLPathPart()}")
    const method = (name: string) =>
      first.clientSource
        .split(`  suspend fun ${name}(`)[1]
        ?.split("  suspend fun ")[0]
    expect(method("getHealth")).not.toMatch(/header\(|bearerAuth\(/)
    expect(method("postRevalidate")).toContain(
      'header("x-revalidation-secret", revalidationSecret)',
    )
    expect(first.clientSource).toContain(
      "suspend fun postOpsOutboxDrain(body: PostOpsOutboxDrainRequest? = null, outboxSecret: String? = null, outboxBearer: String? = null)",
    )
    expect(first.clientSource).toContain(
      "suspend fun postOrdersClaim(origin: String, sessionCookie: String)",
    )
    const outbox = method("postOpsOutboxDrain")
    expect(outbox).toContain(
      "require(outboxSecret != null || outboxBearer != null)",
    )
    expect(outbox).toContain(
      'if (outboxSecret != null) header("x-outbox-secret", outboxSecret)',
    )
    expect(outbox).toContain(
      "if (outboxBearer != null) bearerAuth(outboxBearer)",
    )
    expect(method("postOrdersClaim")).toContain(
      'header("Cookie", sessionCookie)',
    )
    for (const name of [
      "postOrdersItems",
      "deleteOrdersItemsId",
      "patchOrdersIdContact",
      "patchOrdersIdShipping",
      "postOrdersIdCoupon",
      "postOrdersIdSubmit",
      "postOrdersIdCancel",
      "postOrdersIdReceiptResend",
    ]) {
      expect(method(name)).toContain(
        'if (origin != null) header("Origin", origin)',
      )
    }
    for (const name of [
      "postOrdersClaim",
      "postPaymentsMpesaStkpush",
      "postPaymentsPaypalCreate",
      "postPaymentsPaypalCapture",
    ]) {
      expect(method(name)).toContain('      header("Origin", origin)')
    }
    expect(method("getPaymentsMpesaStatus")).toContain(
      'header("Cookie", sessionCookie)',
    )
    for (const name of [
      "postPaymentsMpesaStkpush",
      "postPaymentsPaypalCreate",
      "postPaymentsPaypalCapture",
    ]) {
      expect(method(name)).toContain('header("Cookie", sessionCookie)')
      expect(method(name)).toMatch(
        /^origin: String, body: PostPayments\w+Request, sessionCookie: String\)/,
      )
    }
    expect(first.clientSource).toContain(
      "getPaymentsMpesaStatus(checkoutRequestId: String, sessionCookie: String)",
    )
    expect(first.dtoSource).toContain("require(path != null || tag != null)")
    expect(first.dtoSource).not.toContain("PostWebhooksPaypalRequest")
    expect(method("postWebhooksPaypal")).toContain("body: String")
    expect(method("postWebhooksPaypal")).toContain(
      "setBody(TextContent(body, ContentType.Application.Json))",
    )
    expect(method("postWebhooksPaypal")).toContain(
      'header("paypal-transmission-sig", paypalTransmissionSig)',
    )
  })

  test("guards all responses, handles nullable: true, and keeps required nullable DTO fields explicit", () => {
    const { dtoSource, clientSource } = generateKotlinArtifacts({
      paths: {
        "/typed/{itemId}": {
          post: {
            parameters: [
              {
                name: "itemId",
                in: "path",
                required: true,
                schema: { type: "integer" },
              },
            ],
            requestBody: {
              required: true,
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      requiredCode: { type: "string", nullable: true },
                      optionalCode: { type: "string" },
                    },
                    required: ["requiredCode"],
                  },
                },
              },
            },
            responses: {
              "200": {
                content: { "application/json": { schema: { type: "string" } } },
              },
            },
          },
        },
        "/empty": { delete: { responses: { "204": {} } } },
      },
    })
    expect(dtoSource).toContain("val requiredCode: String?,")
    expect(dtoSource).toContain("Requires Json { explicitNulls = true }")
    expect(dtoSource).toContain(
      "@EncodeDefault(EncodeDefault.Mode.NEVER)\n  val optionalCode: String? = null,",
    )
    expect(clientSource).toContain(
      "in 400..499 -> throw ClientRequestException",
    )
    expect(clientSource).toContain("${itemId.toString().encodeURLPathPart()}")
    const methods = clientSource.split("  suspend fun ").slice(1)
    expect(methods).toHaveLength(2)
    for (const method of methods) {
      expect(method).toContain("expectSuccess = false")
      expect(method).toContain("if (!response.status.isSuccess())")
      expect(method).toContain(
        "throwForStatus(response, response.bodyAsText())",
      )
    }
    const [emptyMethod, typedMethod] = methods
    if (!emptyMethod || !typedMethod)
      throw new Error("Expected two generated methods")
    expect(emptyMethod).not.toContain("return response.body()")
    expect(typedMethod).toMatch(
      /throwForStatus\(response, response\.bodyAsText\(\)\)[\s\S]*return response\.body\(\)/,
    )
  })
})
