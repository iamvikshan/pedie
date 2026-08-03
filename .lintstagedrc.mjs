/**
 * Every staged file is linted and formatted. There is no allowlist.
 *
 * An allowlist here makes the pre-commit hook strictly weaker than `bun lint`,
 * which means a whole directory can only be caught by CI — and CI is advisory
 * by design, reporting into a PR comment. That is a hiding place, and the kind
 * of list that stops describing a policy and starts recording whichever files
 * someone is mid-way through cleaning up.
 *
 * Memory is the one real argument for narrowing, since linting the entire repo
 * at once can be OOM-killed on a small box. That argues for scoping the
 * ARGUMENTS, which lint-staged already does by passing only staged paths — not
 * for exempting directories from ever being checked.
 *
 * The single exclusion is `src/app/_account/**`, which mirrors `ignorePatterns`
 * in `.oxlintrc.jsonc`. It is repeated here because an explicitly passed path
 * overrides those patterns, so without it lint-staged would lint files the
 * project has decided not to lint.
 */

/** Mirrors the one `ignorePatterns` entry that covers first-party source. */
const NOT_LINTED = "src/app/_account/"

function isIgnored(filePath) {
  const relativePath = filePath.replaceAll("\\", "/")
  return relativePath.includes(NOT_LINTED)
}

/** Quote paths so filenames containing `(` or `)` survive the shell. */
function quote(filenames) {
  return filenames.map(f => `"${f}"`).join(" ")
}

export default {
  "**/*.{js,jsx,ts,tsx,mjs}": filenames => {
    const staged = filenames.filter(f => !isIgnored(f))
    if (staged.length === 0) return []
    const joined = quote(staged)
    return [`oxlint --fix ${joined}`, `oxfmt --write ${joined}`]
  },
  "**/*.{css,json,md}": filenames => {
    const staged = filenames.filter(f => !isIgnored(f))
    if (staged.length === 0) return []
    return [`oxfmt --write ${quote(staged)}`]
  },
}
