export type AppEnvironment = "local" | "preview" | "production"

export function resolveServerEnvironment(
  vercelEnvironment: string | undefined,
  nodeEnvironment: string | undefined,
): AppEnvironment {
  if (vercelEnvironment === "production") return "production"
  if (vercelEnvironment === "preview") return "preview"
  if (vercelEnvironment === "development") return "local"
  return nodeEnvironment === "production" ? "production" : "local"
}

export function isIndexableEnvironment(environment: AppEnvironment): boolean {
  return environment === "production"
}

export function resolveBrowserEnvironment(hostname: string): AppEnvironment {
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "local-origin.dev" ||
    hostname.endsWith(".local-origin.dev")
  ) {
    return "local"
  }
  if (hostname === "pedie.tech" || hostname === "www.pedie.tech") {
    return "production"
  }
  return "preview"
}
