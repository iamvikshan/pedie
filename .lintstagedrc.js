/* eslint-disable */
// @ts-nocheck
const path = require("path")

function isIgnored(filePath) {
  const relativePath = path
    .relative(process.cwd(), filePath)
    .replace(/\\/g, "/")

  const exactIgnores = [
    "scripts/testing.d.ts",
    "playwright.config.ts",
    "next.config.ts",
    // Generated files — oxfmt ignores these (.oxfmtrc.json), so lint-staged must
    // skip them too, otherwise oxfmt errors on an all-ignored target set.
    "types/supabase.ts",
    "src/schemas/supazod.ts",
  ]
  if (exactIgnores.includes(relativePath)) return true

  if (relativePath === "src/components/ui/glass-drawer.tsx") return false
  if (relativePath.startsWith("src/app/api/payments/")) return false
  // Admin surfaces are in scope: the elpida shell/ui factory and the shadcn
  // primitives it introduced.
  if (relativePath.startsWith("src/components/admin/")) return false
  if (
    relativePath === "src/components/ui/card.tsx" ||
    relativePath === "src/components/ui/separator.tsx"
  ) {
    return false
  }

  const prefixIgnores = [
    "src/components",
    "src/app/(store)/orders",
    "src/app/(store)/account",
    "src/app/api",
  ]
  if (
    prefixIgnores.some(
      p => relativePath === p || relativePath.startsWith(p + "/"),
    )
  ) {
    return true
  }

  // Active storefront UI directories: src/app/(store) is fully linted except cart tombstones
  if (relativePath.startsWith("src/app/(store)/")) {
    return false
  }

  if (relativePath.startsWith("src/app/(checkout)/")) {
    return false
  }

  // Admin + auth are now in scope; only the dead _account group stays ignored.
  if (
    relativePath.startsWith("src/app/(elpida)/") ||
    relativePath.startsWith("src/app/(auth)/")
  ) {
    return false
  }

  // Any other app routes (e.g. _account) remain ignored.
  if (relativePath.startsWith("src/app/")) {
    return true
  }

  return false
}

module.exports = {
  "**/*.{js,jsx,ts,tsx,mjs}": filenames => {
    const nonIgnored = filenames.filter(f => !isIgnored(f))
    if (nonIgnored.length === 0) return []
    const joined = nonIgnored.map(f => `"${f}"`).join(" ")
    return [`oxlint --fix ${joined}`, `oxfmt --write ${joined}`]
  },
  "**/*.{css,json,md}": filenames => {
    const nonIgnored = filenames.filter(f => !isIgnored(f))
    if (nonIgnored.length === 0) return []
    const joined = nonIgnored.map(f => `"${f}"`).join(" ")
    return [`oxfmt --write ${joined}`]
  },
}
