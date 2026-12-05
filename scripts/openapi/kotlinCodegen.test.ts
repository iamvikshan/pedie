import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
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
  test("generates deterministic @Serializable DTOs and Ktor client from contracts/openapi.json", () => {
    const doc = JSON.parse(
      readFileSync(join(process.cwd(), "contracts", "openapi.json"), "utf8"),
    ) as OpenApiDoc

    const first = generateKotlinArtifacts(doc)
    const second = generateKotlinArtifacts(doc)
    expect(first).toEqual(second)

    expect(first.dtoSource).toContain("@Serializable")
    expect(first.dtoSource).toContain("data class GetHealthResponse")
    expect(first.clientSource).toContain("class PedieApiClient(")
    expect(first.clientSource).toContain(
      "suspend fun getHealth(): GetHealthResponse",
    )
    expect(first.clientSource).toContain("suspend fun postOrdersIdCancel(")
  })
})
