import { resolve } from "node:path"
import { describe, expect, test } from "bun:test"

const ROOT = resolve(import.meta.dir, "../..")
const GLOBALS_CSS = `${ROOT}/src/app/globals.css`
const SRC_DIR = `${ROOT}/src`

function getFiles(dir: string, pattern = "**/*"): string[] {
  const glob = new Bun.Glob(pattern)
  return Array.from(glob.scanSync({ cwd: dir, absolute: true }))
}

function srcFiles(): string[] {
  return getFiles(SRC_DIR, "**/*.{ts,tsx,js,jsx}").filter(
    file => !file.endsWith(".test.ts") && !file.endsWith(".test.tsx"),
  )
}

const css = await Bun.file(GLOBALS_CSS).text()

// Split CSS into @theme (light) and .dark sections for structural validation
const darkBlockStart = css.indexOf(".dark {")
if (darkBlockStart === -1) {
  throw new Error(
    'globals.css is missing a ".dark {" block — dark-mode tokens cannot be validated',
  )
}
const cssSource = css
const themeBlock = css.slice(0, darkBlockStart)
const darkBlock = css.slice(darkBlockStart)

const requiredTokens = [
  "--color-success",
  "--color-success-bg",
  "--color-error",
  "--color-error-bg",
  "--color-warning",
  "--color-warning-bg",
  "--color-info",
  "--color-info-bg",
  "--color-surface-sunken",
]

const primitiveTokens = ["--color-error", "--color-red-dark"]

describe("Design System Tokens", () => {
  test.each(requiredTokens)(
    "globals.css @theme block contains semantic token %s",
    token => {
      expect(themeBlock).toContain(token)
    },
  )

  test.each(requiredTokens)(
    "globals.css .dark block contains semantic token %s",
    token => {
      expect(darkBlock).toContain(token)
    },
  )

  test.each(primitiveTokens)(
    "globals.css @theme block contains primitive token %s",
    token => {
      expect(themeBlock).toContain(token)
    },
  )

  // 4. Update tests to be async so we can await Bun.file().text()
  test("no file in src/ uses the banned pedie-primary token", async () => {
    const violations: string[] = []
    for (const file of srcFiles()) {
      const content = await Bun.file(file).text()
      if (content.includes("pedie-primary")) {
        violations.push(file.replace(`${ROOT}/`, ""))
      }
    }
    expect(violations).toEqual([])
  })

  test("no file in src/ uses bare pedie-muted token (should be ink-muted)", async () => {
    const barePattern = /pedie-(?!text-)muted/g
    const violations: string[] = []
    for (const file of srcFiles()) {
      const content = await Bun.file(file).text()
      if (barePattern.test(content)) {
        violations.push(file.replace(`${ROOT}/`, ""))
        barePattern.lastIndex = 0
      }
    }
    expect(violations).toEqual([])
  })
})

describe("Phase 3: Dead Code Elimination", () => {
  test("footerNewsletterForm is not imported anywhere", async () => {
    const allFiles = getFiles(`${ROOT}/src`, "**/*.{ts,tsx,js,jsx}").filter(
      file => !file.endsWith(".test.ts") && !file.endsWith(".test.tsx"),
    )
    const violations: string[] = []
    for (const file of allFiles) {
      const content = await Bun.file(file).text()
      if (
        content.includes("footerNewsletterForm") ||
        content.includes("FooterNewsletterForm")
      ) {
        violations.push(file.replace(`${ROOT}/`, ""))
      }
    }
    expect(violations).toEqual([])
  })

  test("no file in src/ contains inline Google SVG (except googleIcon.tsx)", async () => {
    const googleSvgSnippet = ["M22", ".56 12", ".25"].join("")
    const violations: string[] = []
    for (const file of srcFiles()) {
      if (file.endsWith("google-icon.tsx")) continue
      const content = await Bun.file(file).text()
      if (content.includes(googleSvgSnippet)) {
        violations.push(file.replace(`${ROOT}/`, ""))
      }
    }
    expect(violations).toEqual([])
  })
})

describe("globals.css", () => {
  // --- 1. Primitive Token Checks ---
  test("defines primitive paint palette without brand prefixes", () => {
    expect(cssSource).toContain("--color-green-base: #22c55e")
    expect(cssSource).toContain("--color-blue-dark: #2563eb")
    expect(cssSource).toContain("--color-purple-base: #a855f7")
  })

  // --- 2. Semantic Token Checks ---
  test("uses semantic aliases instead of hardcoded hexes for roles", () => {
    expect(cssSource).toContain("--color-primary: var(--color-green-base)")
    expect(cssSource).toContain("--color-error: var(--color-red-dark)")
    expect(cssSource).toContain("--color-badge-premium: #7c3aed")
  })

  test("ensures deprecated brand tokens are removed", () => {
    expect(cssSource).not.toContain("pedie-discount")
    expect(cssSource).not.toContain("pedie-accent")
    expect(cssSource).not.toContain("--color-pedie-blue")
  })

  // --- 3. Tailwind v4 Utilities & Glassmorphism ---
  test("custom classes use Tailwind v4 @utility syntax", () => {
    expect(cssSource).toContain("@utility glass {")
    expect(cssSource).toContain("@utility glass-search {")
    expect(cssSource).toContain("@utility glass-depth {")
  })

  test("glass utilities use Apple-like Vibrancy (24px blur + 150% saturation)", () => {
    expect(cssSource).toContain("blur(24px)")
    expect(cssSource).toContain("saturate(150%)")
    expect(cssSource).not.toContain("blur(16px)")
  })

  test("glass-search utility has inset box-shadow for sunken effect", () => {
    expect(cssSource).toContain("inset 0 2px 4px")
  })

  test("glass utilities contain dark mode overrides using native CSS nesting", () => {
    // Tailwind v4 @utility handles dark mode via `.dark & { ... }`
    expect(cssSource).toContain(".dark & {")
  })

  test("defines light and dark glass border tokens", () => {
    // Note: pedie- prefix was removed here too!
    expect(cssSource).toContain("--color-glass-border:")
    expect(cssSource).toContain("--color-glass-hover:")
  })

  // --- 4. Layout & Containers ---
  test("pedie-container uses @utility syntax with responsive max-widths", () => {
    // We intentionally kept the pedie-container name as it is a layout specific class
    expect(cssSource).toContain("@utility pedie-container {")
    expect(cssSource).toContain("max-width: 1024px")
    expect(cssSource).toContain("max-width: 1280px")
  })

  test("pedie-container has auto margins and responsive padding", () => {
    expect(cssSource).toContain("margin-left: auto")
    expect(cssSource).toContain("margin-right: auto")
    // mobile: 1.25rem, sm+: 2rem
    expect(cssSource).toContain("padding-left: 1.25rem")
    expect(cssSource).toContain("padding-left: 2rem")
  })
})
