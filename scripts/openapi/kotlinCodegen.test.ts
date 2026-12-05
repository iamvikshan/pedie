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
      "suspend fun postOrdersIdCancel(id: String)",
    )
    expect(first.clientSource).toContain("${id.toString().encodeURLPathPart()}")
    expect(first.clientSource).toContain(
      "suspend fun postOpsOutboxDrain(body: PostOpsOutboxDrainRequest? = null)",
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
    expect(dtoSource).toContain("val optionalCode: String? = null,")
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
