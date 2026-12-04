import { OpenAPIHono, createRoute } from "@hono/zod-openapi"
import { getSearchSuggestions } from "@data/search"
import { Effect, SupabaseQueryError } from "@lib/effect"
import { apiErrorResponses, searchSuggestionsQuerySchema } from "@schemas/api"
import { publicGetSearchSuggestionsReturnsSchema } from "@schemas/supazod"
import { runEffectOrThrow } from "../effectHttp"

const searchSuggestionsRoute = createRoute({
  method: "get",
  path: "/search/suggestions",
  request: {
    query: searchSuggestionsQuerySchema,
  },
  responses: {
    200: {
      description: "Autocomplete product search suggestions",
      content: {
        "application/json": {
          schema: publicGetSearchSuggestionsReturnsSchema,
        },
      },
    },
    ...apiErrorResponses,
  },
})

export function createCatalogRoutes() {
  return new OpenAPIHono().openapi(searchSuggestionsRoute, async c => {
    const q = c.req.valid("query").q?.trim()
    if (!q || q.length < 2) {
      return c.json([], 200)
    }

    const program = Effect.tryPromise({
      try: () => getSearchSuggestions(q),
      catch: err =>
        new SupabaseQueryError({
          table: "get_search_suggestions",
          code: "UNKNOWN",
          message: err instanceof Error ? err.message : String(err),
        }),
    })

    return c.json(await runEffectOrThrow(program, c.req.path), 200)
  })
}
