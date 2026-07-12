const BANNED_PATTERNS = [
  { regex: /@ts-ignore/, name: "@ts-ignore" },
  { regex: /@ts-expect-error/, name: "@ts-expect-error" },
  { regex: /@ts-nocheck/, name: "@ts-nocheck" },
  { regex: /as unknown\b/, name: "as unknown" },
  { regex: /: any(?=[\s,);\]]|$)/, name: ": any" },
]

const BANNED_PACKAGES = [
  "axios",
  "lodash",
  "moment",
  "uuid",
  "date-fns",
  "react-use",
]

const EMOJI_RE =
  /[\u{1F300}-\u{1F5FF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u

function isCamelCase(s: string) {
  return /^[a-z][a-zA-Z0-9]*$/.test(s)
}

function isKebabCase(s: string) {
  return /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(s)
}

function checkNaming(filePath: string): string | null {
  const name = filePath.split("/").pop() ?? ""
  if (
    name.endsWith(".ts") &&
    !name.endsWith(".test.ts") &&
    !name.endsWith(".d.ts")
  ) {
    const stem = name.slice(0, -3)
    if (!isCamelCase(stem)) return `.ts files must be camelCase. Got: ${name}`
  }
  if (name.endsWith(".tsx") && !name.endsWith(".test.tsx")) {
    const stem = name.slice(0, -4)
    if (!isKebabCase(stem)) return `.tsx files must be kebab-case. Got: ${name}`
  }
  return null
}

function checkContent(content: string, filePath: string): string[] {
  const violations: string[] = []
  for (const p of BANNED_PATTERNS) {
    if (p.regex.test(content))
      violations.push(`banned ${p.name} in ${filePath}`)
  }
  if (EMOJI_RE.test(content)) violations.push(`emoji in ${filePath}`)
  for (const pkg of BANNED_PACKAGES) {
    const re = new RegExp(`from ['"]${pkg}['"/]`)
    if (re.test(content))
      violations.push(
        `banned package '${pkg}' in ${filePath} (use native alternative)`,
      )
  }
  return violations
}

export const PedieHooks = () => {
  return {
    "tool.execute.before": (
      input: Record<string, unknown>,
      output: Record<string, unknown>,
    ) => {
      if (input.tool !== "write" && input.tool !== "edit") return

      const args = output.args as Record<string, unknown>
      const fp = args.filePath as string
      const namingErr = checkNaming(fp)
      if (namingErr) throw new Error(namingErr)

      const content =
        input.tool === "write"
          ? (args.content as string)
          : `${args.oldString as string}\n${args.newString as string}`

      const violations = checkContent(content, fp)
      if (violations.length) throw new Error(violations.join("\n"))
    },
  }
}
