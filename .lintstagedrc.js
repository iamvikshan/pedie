/* eslint-disable */
// @ts-nocheck
const path = require("path")

function isIgnored(filePath) {
  const relativePath = path
    .relative(process.cwd(), filePath)
    .replace(/\\/g, "/")

  const exactIgnores = [
    "scripts/testing.d.ts",
    "src/lib/actions/admin/media.ts",
    "src/app/(admin)/admin/_components/recent-orders.tsx",
    "src/app/(store)/_components/bag-drawer.tsx",
    "src/app/(store)/_components/bag-item.tsx",
    "src/app/(store)/_components/bag-summary.tsx",
  ]
  if (exactIgnores.includes(relativePath)) return true

  const prefixIgnores = [
    "src/components",
    "src/lib/admin",
    "src/lib/actions/admin",
    "src/lib/data/admin",
    "src/app", // Mirror .eslintignore line 1 where src/app is fully excluded
  ]
  if (
    prefixIgnores.some(
      p => relativePath === p || relativePath.startsWith(p + "/"),
    )
  ) {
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
