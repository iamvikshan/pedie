/**
 * Every staged file is linted and formatted. There is no allowlist.
 *
 * This file used to carry an `isIgnored()` predicate that skipped all of
 * `src/components`, `src/app/api`, `(store)/orders`, `(store)/account`, the two
 * generated files, and — via a catch-all — most of `src/app`. Four individual
 * files were then explicitly un-ignored, which is the tell: the list had
 * stopped describing a policy and started recording whichever files someone was
 * mid-way through cleaning up.
 *
 * The cost was a pre-commit hook strictly weaker than `bun lint`. A violation
 * in `src/components` could not be caught locally at all — only by CI, which is
 * advisory by design and reports into a PR comment. That is a hiding place, and
 * the same one that let hand-written schemas settle inside `@schemas`.
 *
 * The historical reason for an allowlist was memory: linting `.` gets OOM
 * killed on a small box. That argues for scoping the ARGUMENTS, which
 * lint-staged already does by passing only staged paths, not for exempting
 * directories from ever being checked.
 *
 * The single exclusion is `src/app/_account/**`, which matches `ignorePatterns`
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
