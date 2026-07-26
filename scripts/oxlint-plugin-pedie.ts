/**
 * Pedie's own oxlint rules — the AGENTS.md laws that no built-in rule expresses.
 *
 * oxlint does NOT implement `eslint/no-restricted-syntax` (oxc#7342, closed
 * not_planned), so AST-shaped conventions have to be real rules. These are local
 * (no dependency) and written against oxlint's ESLint-compatible plugin API.
 *
 * Scope discipline: each rule below guards a law that is otherwise enforced only
 * by review. Anything a native oxlint rule can already do lives in
 * `.oxlintrc.jsonc` instead — see that file for the import map, inline
 * primitives, type escapes, and naming.
 *
 * Reference: https://oxc.rs/docs/guide/usage/linter/writing-js-plugins.html
 */

/**
 * Minimal structural types for the ESTree nodes these rules visit. oxlint does
 * not export its `Context`/`Rule` types (only `RuleTester`), so the surface is
 * declared here — deliberately narrow, so a typo in a visited property is a
 * type error rather than an unchecked `any` access.
 */
type Node = { type: string }

type Ident = Node & { name?: string; value?: unknown }

type CallExpressionNode = Node & {
  callee?: (Node & { object?: Ident; property?: Ident; name?: string }) | null
}

type JsxAttributeNode = Node & {
  name?: { name?: string }
  value?: (Node & { expression?: Node }) | null
}

type LiteralNode = Node & { value?: unknown }

type TemplateElementNode = Node & {
  value?: { cooked?: string | null; raw?: string }
}

type Comment = { value: string }

type Context = {
  report: (descriptor: { message: string; node: unknown }) => void
  sourceCode?: {
    getAllComments?: () => Comment[]
    getAncestors?: (node: unknown) => Node[]
  }
}

/** Motion props whose value must be a named export of `@lib/motion`. */
const MOTION_PROPS = new Set([
  "variants",
  "transition",
  "initial",
  "animate",
  "exit",
  "whileHover",
  "whileTap",
  "whileInView",
])

/** Zod primitives that a supazod-derived schema should be providing instead. */
const ZOD_PRIMITIVES = new Set([
  "string",
  "number",
  "boolean",
  "uuid",
  "date",
  "literal",
  "enum",
  "array",
  "object",
  "record",
  "optional",
  "nullable",
  "coerce",
])

/** Tailwind/CSS class fragments naming a legacy (pre-shadcn) design token. */
const LEGACY_TOKEN =
  /\b(?:bg|text|border|ring|fill|stroke|from|to|via|divide|outline|shadow|accent|caret|decoration|placeholder)-(?:ink|surface)(?:-[a-z]+)*\b/

/** A colour literal written by hand rather than resolved from a token. */
const RAW_HEX =
  /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/

/**
 * Emoji — pictographs and the dingbats that actually show up in slop
 * (checkmarks, crosses, warning signs, flags), matched via Unicode properties so
 * the ranges stay accurate.
 *
 * Deliberately NOT matched: typographic characters this codebase uses on purpose
 * in prose and docs — the arrow in `role→permission`, box drawing, punctuation.
 * `Extended_Pictographic` covers the decorative set; the explicit exclusion of
 * bare digits/`#`/`*` avoids flagging them as keycap bases.
 */
const EMOJI =
  /(?![\u{2190}-\u{21FF}\u{2200}-\u{22FF}])[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]/u

const noInlineMotion = {
  meta: {
    docs: {
      description:
        "Motion variants and transitions come from @lib/motion, never inline objects.",
    },
  },
  create(context: Context) {
    return {
      JSXAttribute(node: JsxAttributeNode) {
        const name = node.name?.name
        if (typeof name !== "string" || !MOTION_PROPS.has(name)) return
        const value = node.value
        if (value?.type !== "JSXExpressionContainer") return
        const expr = value.expression
        if (expr?.type !== "ObjectExpression") return
        context.report({
          message: `Inline motion: \`${name}\` must reference a named export from @lib/motion (fadeInUp, popoverVariants, springTransition, ...). Extend motion.ts if the animation does not exist yet — never define it inline. See AGENTS.md.`,
          node,
        })
      },
    }
  },
}

const noAdHocZod = {
  meta: {
    docs: {
      description:
        "Supazod is absolute: never hand-write a Zod primitive for data the generated schemas already describe.",
    },
  },
  create(context: Context) {
    return {
      // Only flag CALLS (`z.string()`), so type-level use of the namespace —
      // `z.infer<typeof schema>`, `z.input<...>` — stays legal. Deriving a type
      // from a generated schema is exactly what we want people doing.
      CallExpression(node: CallExpressionNode) {
        const callee = node.callee
        if (callee?.type !== "MemberExpression") return
        if (
          callee.object?.type !== "Identifier" ||
          callee.object.name !== "z"
        ) {
          return
        }
        const prop = callee.property
        if (prop?.type !== "Identifier") return
        const primitive = prop.name
        if (primitive === undefined || !ZOD_PRIMITIVES.has(primitive)) return
        context.report({
          message: `Re-coercing supazod: \`z.${primitive}()\` is forbidden where a generated schema provides the type. Derive it instead (\`Schema.pick\`/\`.extend\`/\`.unwrap\`) and fix the generation pipeline if a field is missing. See AGENTS.md.`,
          node: callee,
        })
      },
    }
  },
}

/**
 * True when a string literal is being used to style something — i.e. it sits in
 * a `className`/`class`/`style`/`fill`/`stroke`/`color` position, or in a
 * `cn(...)`/`cva(...)`/`clsx(...)` call. Raw hex only matters there: device
 * colour swatches (`color_hex` from the catalog), test fixtures, and email
 * templates (which cannot use CSS variables) are data, not design tokens.
 */
const STYLE_PROPS = new Set([
  "className",
  "class",
  "style",
  "fill",
  "stroke",
  "color",
  "stopColor",
  "backgroundColor",
  "borderColor",
])

const STYLE_CALLS = new Set(["cn", "cva", "clsx", "twMerge", "tv"])

/** The JSX attribute name a literal sits under, if any. */
function jsxAttrName(ancestor: Node): string | undefined {
  return (ancestor as JsxAttributeNode).name?.name
}

/** The object-property key a literal sits under, if any. */
function propertyKeyName(ancestor: Node): string | undefined {
  const key = (ancestor as Node & { key?: Ident }).key
  const name = key?.type === "Identifier" ? key.name : key?.value
  return typeof name === "string" ? name : undefined
}

/** The name of the function a literal is an argument to, if it is a plain call. */
function callName(ancestor: Node): string | undefined {
  const callee = (ancestor as CallExpressionNode).callee
  if (callee?.type !== "Identifier") return undefined
  return typeof callee.name === "string" ? callee.name : undefined
}

/** `true` styling, `false` data, `null` undecided — keep walking outwards. */
function classifyAncestor(ancestor: Node): boolean | null {
  // The nearest JSX attribute is decisive: `className`/`fill`/... style the
  // element, anything else (a `data-*`, an id, a value prop) carries data.
  if (ancestor.type === "JSXAttribute") {
    const name = jsxAttrName(ancestor)
    return name !== undefined && STYLE_PROPS.has(name)
  }

  if (ancestor.type === "Property") {
    const name = propertyKeyName(ancestor)
    if (name !== undefined && STYLE_PROPS.has(name)) return true
  }

  if (ancestor.type === "CallExpression") {
    const name = callName(ancestor)
    if (name !== undefined && STYLE_CALLS.has(name)) return true
  }

  return null
}

function isStylingContext(node: Node, context: Context): boolean {
  const ancestors = context.sourceCode?.getAncestors?.(node) ?? []
  for (let i = ancestors.length - 1; i >= 0; i--) {
    const ancestor = ancestors[i]
    if (ancestor === undefined) continue
    const verdict = classifyAncestor(ancestor)
    if (verdict !== null) return verdict
  }
  return false
}

const noLegacyTokens = {
  meta: {
    docs: {
      description:
        "Semantic tokens only: no raw hex, and no legacy ink/surface token names.",
    },
  },
  create(context: Context) {
    /** Reports once per offending string literal. */
    function check(node: Node, text: unknown): void {
      if (typeof text !== "string" || text.length === 0) return
      // Legacy token names are unambiguous wherever they appear — a
      // `text-ink` string is only ever a Tailwind class.
      if (LEGACY_TOKEN.test(text)) {
        context.report({
          message:
            "Legacy design token: `ink-*`/`surface-*` are the pre-shadcn names. Use the standard semantic tokens (foreground, muted-foreground, background, card, border, ...) themed to our palette. See DESIGN.md.",
          node,
        })
        return
      }
      // Hex is only a violation when it is being used to STYLE something.
      // Catalog colour data and fixtures legitimately carry hex values.
      if (RAW_HEX.test(text) && isStylingContext(node, context)) {
        context.report({
          message:
            "Raw hex in code: colours resolve from semantic tokens, never literals. Add or reuse a token in globals.css. See DESIGN.md.",
          node,
        })
      }
    }

    return {
      Literal(node: LiteralNode) {
        check(node, node.value)
      },
      TemplateElement(node: TemplateElementNode) {
        check(node, node.value?.cooked ?? node.value?.raw)
      },
    }
  },
}

const noEmoji = {
  meta: {
    docs: {
      description:
        "Emoji are forbidden in code, comments, and copy (AGENTS.md, Emoji Pollution).",
    },
  },
  create(context: Context) {
    let reportedComments = false
    return {
      Literal(node: LiteralNode) {
        if (typeof node.value === "string" && EMOJI.test(node.value)) {
          context.report({
            message:
              "Emoji pollution: emoji are forbidden in code, comments, commit messages, and copy. Use an icon from react-icons/tb where a glyph is genuinely needed. See AGENTS.md.",
            node,
          })
        }
      },
      Program() {
        // Comments are not visited as nodes, so sweep them once per file.
        if (reportedComments) return
        reportedComments = true
        const comments = context.sourceCode?.getAllComments?.() ?? []
        for (const comment of comments) {
          if (EMOJI.test(comment.value)) {
            context.report({
              message:
                "Emoji pollution: emoji are forbidden in comments. See AGENTS.md.",
              node: comment,
            })
          }
        }
      },
    }
  },
}

export default {
  meta: { name: "pedie" },
  rules: {
    "no-inline-motion": noInlineMotion,
    "no-ad-hoc-zod": noAdHocZod,
    "no-legacy-tokens": noLegacyTokens,
    "no-emoji": noEmoji,
  },
}
