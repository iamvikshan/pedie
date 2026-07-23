import { describe, expect, test } from "bun:test"
import { buildContentSecurityPolicy } from "./csp"

const BASE_OPTIONS = {
  supabaseHostname: "preview.supabase.co",
  cdnHostname: "stuff.pedie.tech",
}

describe("buildContentSecurityPolicy", () => {
  test("retains analytics and security sources in every environment", () => {
    const policy = buildContentSecurityPolicy({
      ...BASE_OPTIONS,
      includeVercelToolbar: false,
    })

    expect(policy).toContain("https://va.vercel-scripts.com")
    expect(policy).toContain("https://vitals.vercel-insights.com")
    expect(policy).toContain("object-src 'none'")
    expect(policy).toContain("frame-ancestors 'none'")
  })

  test("allows the complete Vercel Toolbar surface only when requested", () => {
    const previewPolicy = buildContentSecurityPolicy({
      ...BASE_OPTIONS,
      includeVercelToolbar: true,
    })
    const productionPolicy = buildContentSecurityPolicy({
      ...BASE_OPTIONS,
      includeVercelToolbar: false,
    })

    expect(previewPolicy).toContain("script-src 'self'")
    expect(previewPolicy).toContain("https://vercel.live")
    expect(previewPolicy).toContain("wss://ws-us3.pusher.com")
    expect(previewPolicy).toContain("https://assets.vercel.com")
    expect(productionPolicy).not.toContain("https://vercel.live")
    expect(productionPolicy).not.toContain("wss://ws-us3.pusher.com")
  })
})
