type JsonSchema = {
  type?: string | string[]
  nullable?: boolean
  properties?: Record<string, JsonSchema>
  required?: string[]
  items?: JsonSchema
  enum?: unknown[]
  anyOf?: JsonSchema[]
  oneOf?: JsonSchema[]
  additionalProperties?: boolean | JsonSchema
}

type OpenApiParam = {
  name: string
  in: "path" | "query" | "header" | "cookie"
  required?: boolean
  schema?: JsonSchema
}

type SecurityScheme = {
  type: string
  in?: string
  name?: string
  scheme?: string
}

type OpenApiOp = {
  security?: Record<string, string[]>[]
  parameters?: OpenApiParam[]
  requestBody?: {
    required?: boolean
    content?: {
      "application/json"?: { schema?: JsonSchema }
    }
  }
  responses?: Record<
    string,
    {
      content?: {
        "application/json"?: { schema?: JsonSchema }
      }
    }
  >
}

export type OpenApiDoc = {
  paths: Record<string, Record<string, OpenApiOp>>
  components?: { securitySchemes?: Record<string, SecurityScheme> }
}

const KOTLIN_KEYWORDS = new Set([
  "as",
  "break",
  "class",
  "continue",
  "do",
  "else",
  "false",
  "for",
  "fun",
  "if",
  "in",
  "interface",
  "is",
  "null",
  "object",
  "package",
  "return",
  "super",
  "this",
  "throw",
  "true",
  "try",
  "typealias",
  "typeof",
  "val",
  "var",
  "when",
  "while",
])

const PRIMITIVE_KOTLIN_TYPES: Record<string, string> = {
  string: "String",
  integer: "Int",
  number: "Double",
  boolean: "Boolean",
}

export function toPascalCase(input: string): string {
  const parts = input
    .replaceAll(/\{([^}]+)\}/g, "_$1_")
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
  return parts.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join("")
}

export function toCamelCase(input: string): string {
  const pascal = toPascalCase(input)
  if (!pascal) return "value"
  const camel = pascal.charAt(0).toLowerCase() + pascal.slice(1)
  return KOTLIN_KEYWORDS.has(camel) ? `\`${camel}\`` : camel
}

export function buildOperationName(method: string, path: string): string {
  const cleanPath = path.replace(/^\/api\//, "")
  return toCamelCase(`${method}_${cleanPath}`)
}

function resolveUnionType(
  union: JsonSchema[],
  hintName: string,
  emittedClasses: Map<string, string>,
): { kotlinType: string; nullable: boolean } {
  const nonNull = union.filter(s => s.type !== "null")
  const hasNull = union.some(s => s.type === "null")
  if (nonNull.length === 1) {
    const inner = resolveSchemaType(nonNull[0], hintName, emittedClasses)
    return { kotlinType: inner.kotlinType, nullable: hasNull || inner.nullable }
  }
  return { kotlinType: "JsonElement", nullable: hasNull }
}

function requiredAlternatives(schema: JsonSchema): string[][] | undefined {
  if (schema.type !== "object" || !schema.anyOf?.length) return undefined
  const canCheckPresence = schema.anyOf.every(
    branch =>
      Object.keys(branch).length === 1 &&
      branch.required?.length &&
      branch.required.every(field => {
        const property = schema.properties?.[field]
        return property?.type === "string" && property.nullable !== true
      }),
  )
  return canCheckPresence
    ? schema.anyOf.map(branch => branch.required ?? [])
    : undefined
}

function schemaUnion(schema: JsonSchema): JsonSchema[] | undefined {
  return requiredAlternatives(schema)
    ? undefined
    : (schema.anyOf ?? schema.oneOf)
}

function resolveSchemaType(
  schema: JsonSchema | undefined,
  hintName: string,
  emittedClasses: Map<string, string>,
): { kotlinType: string; nullable: boolean } {
  if (!schema) return { kotlinType: "JsonElement", nullable: false }

  const union = schemaUnion(schema)
  if (union && union.length > 0) {
    return resolveUnionType(union, hintName, emittedClasses)
  }

  const rawType = Array.isArray(schema.type) ? schema.type : [schema.type]
  const nullable = rawType.includes("null") || schema.nullable === true
  const primaryType = rawType.find(t => t !== "null")

  if (primaryType && PRIMITIVE_KOTLIN_TYPES[primaryType]) {
    return { kotlinType: PRIMITIVE_KOTLIN_TYPES[primaryType], nullable }
  }

  if (primaryType === "array") {
    const item = resolveSchemaType(
      schema.items,
      `${hintName}Item`,
      emittedClasses,
    )
    const itemSuffix = item.nullable ? "?" : ""
    return { kotlinType: `List<${item.kotlinType}${itemSuffix}>`, nullable }
  }

  if (
    primaryType === "object" &&
    schema.properties &&
    Object.keys(schema.properties).length > 0
  ) {
    const className = toPascalCase(hintName)
    emitDataClass(className, schema, emittedClasses)
    return { kotlinType: className, nullable }
  }

  if (primaryType === "object") {
    return { kotlinType: "JsonObject", nullable }
  }

  return { kotlinType: "JsonElement", nullable }
}

function emitDataClass(
  className: string,
  schema: JsonSchema,
  emittedClasses: Map<string, string>,
): void {
  if (emittedClasses.has(className)) return
  // Reserve key before recursing to avoid infinite cycles.
  emittedClasses.set(className, "")

  const requiredSet = new Set(schema.required ?? [])
  const props = schema.properties ?? {}
  const fields: string[] = []

  for (const propName of Object.keys(props).sort()) {
    const resolved = resolveSchemaType(
      props[propName],
      `${className}_${propName}`,
      emittedClasses,
    )
    const isOptional = !requiredSet.has(propName)
    const ktField = toCamelCase(propName)
    const serialAnnotation =
      ktField !== propName ? `  @SerialName("${propName}")\n` : ""
    const typeDecl = isOptional
      ? `${resolved.kotlinType}? = null`
      : `${resolved.kotlinType}${resolved.nullable ? "?" : ""}`
    const wireAnnotation =
      isOptional && !resolved.nullable
        ? "  @EncodeDefault(EncodeDefault.Mode.NEVER)\n"
        : ""
    const wireDoc =
      !isOptional && resolved.nullable
        ? "  /** Requires Json { explicitNulls = true } so null is sent explicitly. */\n"
        : ""
    fields.push(
      `${wireDoc}${serialAnnotation}${wireAnnotation}  val ${ktField}: ${typeDecl},`,
    )
  }

  const body =
    fields.length > 0
      ? `@Serializable\ndata class ${className}(\n${fields.join("\n")}\n)`
      : `@Serializable\nclass ${className}`
  const alternatives = requiredAlternatives(schema)
  const presenceCheck = alternatives
    ?.map(fields =>
      fields.map(field => `${toCamelCase(field)} != null`).join(" && "),
    )
    .join(" || ")
  emittedClasses.set(
    className,
    presenceCheck
      ? `${body} {\n  init {\n    require(${presenceCheck}) { "Provide the required request fields" }\n  }\n}`
      : body,
  )
}

function getSuccessResponseSchema(op: OpenApiOp): JsonSchema | undefined {
  const responses = op.responses ?? {}
  const okCode = ["200", "201"].find(code => responses[code] !== undefined)
  return okCode
    ? responses[okCode]?.content?.["application/json"]?.schema
    : undefined
}

function appendRequestBodyBlock(
  blockLines: string[],
  isRequired: boolean,
  rawJson: boolean,
): void {
  if (rawJson) {
    blockLines.push(
      "      setBody(TextContent(body, ContentType.Application.Json))",
    )
    return
  }
  if (isRequired) {
    blockLines.push("      contentType(ContentType.Application.Json)")
    blockLines.push("      setBody(body)")
    return
  }
  blockLines.push("      if (body != null) {")
  blockLines.push("        contentType(ContentType.Application.Json)")
  blockLines.push("        setBody(body)")
  blockLines.push("      }")
}

function appendSecurity(
  fnArgs: string[],
  blockLines: string[],
  requirements: NonNullable<OpenApiOp["security"]>,
  schemes: Record<string, SecurityScheme>,
): string {
  const alternatives = requirements.map(requirement => Object.keys(requirement))
  const credentials = new Set(alternatives.flat())
  for (const key of credentials) {
    const scheme = schemes[key]
    const arg = toCamelCase(key)
    const required = alternatives.every(alternative =>
      alternative.includes(key),
    )
    fnArgs.push(`${arg}: String${required ? "" : "? = null"}`)
    const guard = required ? "" : `if (${arg} != null) `
    if (scheme?.type === "apiKey" && scheme.in === "header" && scheme.name) {
      blockLines.push(`      ${guard}header("${scheme.name}", ${arg})`)
    } else if (scheme?.type === "http" && scheme.scheme === "bearer") {
      blockLines.push(`      ${guard}bearerAuth(${arg})`)
    } else {
      throw new Error(`Unsupported Kotlin security scheme: ${key}`)
    }
  }
  if (alternatives.length < 2 || alternatives.some(a => a.length === 0))
    return ""
  const test = alternatives
    .map(a => a.map(key => `${toCamelCase(key)} != null`).join(" && "))
    .join(" || ")
  return `\n    require(${test}) { "Provide a supported credential" }`
}

function getRequestBody(
  method: string,
  path: string,
  op: OpenApiOp,
  opPascal: string,
  emittedClasses: Map<string, string>,
) {
  const reqSchema = op.requestBody?.content?.["application/json"]?.schema
  // PayPal verifies the complete event, so forward its JSON text unchanged.
  const rawJson = method === "post" && path === "/api/webhooks/paypal"
  const bodyRequired = rawJson || op.requestBody?.required === true
  if (!reqSchema) return undefined
  const kotlinType = rawJson
    ? "String"
    : resolveSchemaType(reqSchema, `${opPascal}Request`, emittedClasses)
        .kotlinType
  const argument = bodyRequired
    ? `body: ${kotlinType}`
    : `body: ${kotlinType}? = null`
  return { argument, bodyRequired, rawJson }
}

function buildClientMethod(
  method: string,
  path: string,
  op: OpenApiOp,
  schemes: Record<string, SecurityScheme>,
  emittedClasses: Map<string, string>,
): string {
  const opName = buildOperationName(method, path)
  const opPascal = toPascalCase(opName)
  const params = op.parameters ?? []

  const fnArgs = params.map(param => {
    const pType = resolveSchemaType(
      param.schema,
      `${opPascal}_${param.name}`,
      emittedClasses,
    )
    const opt = param.required === true ? "" : "? = null"
    return `${toCamelCase(param.name)}: ${pType.kotlinType}${opt}`
  })

  const request = getRequestBody(method, path, op, opPascal, emittedClasses)
  if (request) fnArgs.push(request.argument)

  const resSchema = getSuccessResponseSchema(op)
  const returnType = resSchema
    ? resolveSchemaType(resSchema, `${opPascal}Response`, emittedClasses)
        .kotlinType
    : "Unit"

  const ktPath = path.replaceAll(/\{([^}]+)\}/g, (_, p: string) => {
    return `\${${toCamelCase(p)}.toString().encodeURLPathPart()}`
  })

  const blockLines = params
    .filter(p => p.in === "query" || p.in === "header")
    .map(param => {
      const varName = toCamelCase(param.name)
      const setter = param.in === "header" ? "header" : "parameter"
      const guard = param.required ? "" : `if (${varName} != null) `
      return `      ${guard}${setter}("${param.name}", ${varName})`
    })
  const securityCheck = appendSecurity(
    fnArgs,
    blockLines,
    op.security ?? [],
    schemes,
  )

  if (request) {
    appendRequestBodyBlock(blockLines, request.bodyRequired, request.rawJson)
  }

  // Keep positional calls stable when an optional header is added.
  fnArgs.sort(
    (a, b) => Number(a.endsWith(" = null")) - Number(b.endsWith(" = null")),
  )

  const httpCall = `client.${method}("$baseUrl${ktPath}")`
  blockLines.unshift("      expectSuccess = false")
  const returnBody = returnType === "Unit" ? "" : "\n    return response.body()"

  const bodyDoc = request?.rawJson
    ? "  /** Pass the original, unmodified PayPal event JSON. */\n"
    : ""
  return `${bodyDoc}  suspend fun ${opName}(${fnArgs.join(", ")}): ${returnType} {${securityCheck}
    val response = ${httpCall} {
${blockLines.join("\n")}
    }
    if (!response.status.isSuccess()) {
      throwForStatus(response, response.bodyAsText())
    }${returnBody}
  }`
}

export function generateKotlinArtifacts(doc: OpenApiDoc): {
  dtoSource: string
  clientSource: string
} {
  const emittedClasses = new Map<string, string>()
  const clientMethods: string[] = []

  for (const path of Object.keys(doc.paths).sort()) {
    const methods = doc.paths[path] ?? {}
    for (const method of Object.keys(methods).sort()) {
      const op = methods[method]
      if (op) {
        clientMethods.push(
          buildClientMethod(
            method,
            path,
            op,
            doc.components?.securitySchemes ?? {},
            emittedClasses,
          ),
        )
      }
    }
  }

  const dtoHeader = [
    "// auto-generated by scripts/openapi/kotlinCodegen.ts -- do not edit manually",
    "@file:OptIn(kotlinx.serialization.ExperimentalSerializationApi::class)",
    "package ke.co.pedie.api.dto",
    "",
    "import kotlinx.serialization.EncodeDefault",
    "import kotlinx.serialization.SerialName",
    "import kotlinx.serialization.Serializable",
    "import kotlinx.serialization.json.JsonElement",
    "import kotlinx.serialization.json.JsonObject",
    "",
  ].join("\n")

  const dtoBodies = [...emittedClasses.values()].filter(Boolean).join("\n\n")
  const dtoSource = `${dtoHeader}${dtoBodies}\n`

  const clientHeader = [
    "// auto-generated by scripts/openapi/kotlinCodegen.ts -- do not edit manually",
    "package ke.co.pedie.api.client",
    "",
    "import io.ktor.client.HttpClient",
    "import io.ktor.client.call.body",
    "import io.ktor.client.plugins.ClientRequestException",
    "import io.ktor.client.plugins.RedirectResponseException",
    "import io.ktor.client.plugins.ResponseException",
    "import io.ktor.client.plugins.ServerResponseException",
    "import io.ktor.client.plugins.expectSuccess",
    "import io.ktor.client.request.*",
    "import io.ktor.client.statement.HttpResponse",
    "import io.ktor.client.statement.bodyAsText",
    "import io.ktor.http.ContentType",
    "import io.ktor.http.contentType",
    "import io.ktor.http.encodeURLPathPart",
    "import io.ktor.http.isSuccess",
    "import io.ktor.http.content.TextContent",
    "import ke.co.pedie.api.dto.*",
    "import kotlinx.serialization.json.JsonElement",
    "import kotlinx.serialization.json.JsonObject",
    "",
    "/** Configure the supplied HttpClient's JSON serializer with explicitNulls = true. */",
    "class ApiClient(",
    "  private val client: HttpClient,",
    '  private val baseUrl: String = "",',
    ") {",
    "  private fun throwForStatus(response: HttpResponse, bodyText: String): Nothing =",
    "    when (response.status.value) {",
    "      in 300..399 -> throw RedirectResponseException(response, bodyText)",
    "      in 400..499 -> throw ClientRequestException(response, bodyText)",
    "      in 500..599 -> throw ServerResponseException(response, bodyText)",
    "      else -> throw ResponseException(response, bodyText)",
    "    }",
    "",
  ].join("\n")

  const clientSource = `${clientHeader}\n${clientMethods.join("\n\n")}\n}\n`
  return { dtoSource, clientSource }
}

async function main() {
  const specPath = process.argv[2] ?? `${process.cwd()}/contracts/openapi.json`
  const outDir = process.argv[3] ?? `${process.cwd()}/contracts/kotlin`

  const doc = (await Bun.file(specPath).json()) as OpenApiDoc
  const { dtoSource, clientSource } = generateKotlinArtifacts(doc)

  await Bun.write(`${outDir}/Dto.kt`, dtoSource)
  await Bun.write(`${outDir}/ApiClient.kt`, clientSource)
  console.info(`Generated Kotlin DTOs & Ktor client → ${outDir}`)
}

if (import.meta.main) {
  await main()
}
