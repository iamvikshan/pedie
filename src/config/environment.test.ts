import { describe, expect, test } from "bun:test"
import {
  resolveBrowserEnvironment,
  resolveServerEnvironment,
} from "./environment"

describe("environment resolution", () => {
  test("uses VERCEL_ENV to distinguish preview from production", () => {
    expect(resolveServerEnvironment("preview", "production")).toBe("preview")
    expect(resolveServerEnvironment("production", "production")).toBe(
      "production",
    )
  })

  test("treats production NODE_ENV as a fallback only outside Vercel", () => {
    expect(resolveServerEnvironment(undefined, "production")).toBe("production")
    expect(resolveServerEnvironment(undefined, "test")).toBe("local")
  })

  test("uses canonical production hosts and treats other deployments as preview", () => {
    expect(resolveBrowserEnvironment("pedie.tech")).toBe("production")
    expect(resolveBrowserEnvironment("www.pedie.tech")).toBe("production")
    expect(resolveBrowserEnvironment("v3.pedie.tech")).toBe("preview")
    expect(resolveBrowserEnvironment("pedie-store-git-fix.vercel.app")).toBe(
      "preview",
    )
    expect(resolveBrowserEnvironment("localhost")).toBe("local")
    expect(resolveBrowserEnvironment("shop.local-origin.dev")).toBe("local")
  })
})
