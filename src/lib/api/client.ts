import { hc } from "hono/client"
import type { AppType } from "@server/app"

export function createApiClient(baseUrl = "/") {
  return hc<AppType>(baseUrl)
}

export const api = createApiClient()
