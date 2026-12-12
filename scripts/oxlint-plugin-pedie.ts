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

type JsxOpeningElementNode = Node & {
  name?: { name?: string; type?: string }
  attributes?: JsxAttributeNode[]
  /** `<div />` vs `<div>…</div>` — the "has no content" signal. */
  selfClosing?: boolean
}

type Comment = {
  value: string
  loc?: { start?: { line?: number }; end?: { line?: number } }
}

type Context = {
  report: (descriptor: { message: string; node: unknown }) => void
  sourceCode?: {
    text?: string
    getAllComments?: () => Comment[]
    getAncestors?: (node: unknown) => Node[]
    getText?: (node?: unknown) => string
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

/** Calls that constitute logging a caught error with context. */
const LOG_CALLS = /\b(?:console\.(?:error|warn|info)|Effect\.log\w*|logError)\b/

const noSilentCatch = {
  meta: {
    docs: {
      description:
        "Every catch block logs with structured context; silent swallowing is forbidden.",
    },
  },
  create(context: Context) {
    return {
      CatchClause(node: Node & { body?: Node }) {
        const source = context.sourceCode?.getText?.(node) ?? ""
        if (source === "") return
        if (LOG_CALLS.test(source)) return
        // An intentional swallow is declared and still logs at warn level; the
        // marker alone is not a licence to stay silent.
        if (/INTENTIONAL:/.test(source)) return
        // Re-raising hands the error to a caller that will log it.
        if (/\bthrow\b/.test(source)) return
        context.report({
          message:
            "Silent error swallowing: log in the catch with a structured object (console.error with { error, context: { function, input_summary, condition} }), or annotate a deliberate swallow with `// INTENTIONAL: <reason>` and log at console.warn. See AGENTS.md, Structured Logging (Principle 13).",
          node,
        })
      },
    }
  },
}

/**
 * Type names whose values a Postgres ENUM owns. A hand-written union of these
 * drifts from the database the moment a value is added there.
 *
 * Deliberately narrow: genuinely UI-local unions (a `sm | md` size, an
 * `up | down` scroll direction) describe presentation, not domain state, and are
 * not flagged.
 */
const DB_SHAPED_UNION =
  /(?:status|state|role|permission|kind|type|method|tier|grade|condition|stage|step)$/i

const noUiEnums = {
  meta: {
    docs: {
      description:
        "Domain value sets are Postgres ENUMs surfaced through supazod, never hand-written unions.",
    },
  },
  create(context: Context) {
    return {
      TSTypeAliasDeclaration(
        node: Node & { id?: Ident; typeAnnotation?: Node & { types?: Node[] } },
      ) {
        const name = node.id?.name
        if (typeof name !== "string" || !DB_SHAPED_UNION.test(name)) return
        const annotation = node.typeAnnotation
        if (annotation?.type !== "TSUnionType") return
        const members = annotation.types ?? []
        // Two or more string literals is a value set, not a nullable alias.
        const literals = members.filter(m => m.type === "TSLiteralType")
        if (literals.length < 2) return
        context.report({
          message: `No UI-side enums: \`${name}\` is a domain value set, so it belongs in Postgres as an ENUM, generated into supazod and inferred here (\`PublicOrdersRow["status"]\`). A hand-written union drifts the moment a value is added to the database. See AGENTS.md.`,
          node,
        })
      },
    }
  },
}

/** Identifiers that name money, as opposed to counts, indexes, or page totals. */
const MONEY_NAME =
  /^(?:.*_)?(?:price|amount|subtotal|total|discount|shipping|deposit|balance|fee|tax|refund)(?:_.*)?$/i

/**
 * Money-adjacent names that are NOT money: `totalPages`, `total_items`,
 * `priceIndex`. The separator (an underscore, or a camelCase hump) is required
 * so `discount` is not excluded for merely ending in "count".
 */
const NOT_MONEY =
  /(?:_|[a-z])(?:Pages?|Count|Index|Items?|Steps?|Quantity|Qty|Ratio)$|_(?:pages?|count|index|items?|steps?|quantity|qty|ratio)$/

function isMoneyIdentifier(node: Node | undefined): boolean {
  if (node === undefined) return false
  if (node.type === "Identifier") {
    const name = (node as Ident).name
    if (typeof name !== "string") return false
    return MONEY_NAME.test(name) && !NOT_MONEY.test(name)
  }
  // `totals.subtotal`, `order.amount_due_now`
  if (node.type === "MemberExpression") {
    const property = (node as Node & { property?: Ident }).property
    const name = property?.name
    if (typeof name !== "string") return false
    return MONEY_NAME.test(name) && !NOT_MONEY.test(name)
  }
  return false
}

/** The property name on a member expression, if it is a plain one. */
function memberProperty(node: Node | undefined): string | undefined {
  if (node?.type !== "MemberExpression") return undefined
  const name = (node as Node & { property?: Ident }).property?.name
  return typeof name === "string" ? name : undefined
}

/**
 * `a.price - b.price` is a sort comparator, not a derivation: it compares the
 * same field across two records. Subtracting a field from itself never produces
 * a new monetary value, so it is not the fat-DB violation this rule targets.
 */
function isSameFieldComparison(
  left: Node | undefined,
  right: Node | undefined,
) {
  const leftProperty = memberProperty(left)
  return leftProperty !== undefined && leftProperty === memberProperty(right)
}

const noClientMoneyMath = {
  meta: {
    docs: {
      description:
        "Money is computed in the database; the client formats what it is given.",
    },
  },
  create(context: Context) {
    return {
      BinaryExpression(
        node: Node & { operator?: string; left?: Node; right?: Node },
      ) {
        const operator = node.operator
        if (
          operator !== "+" &&
          operator !== "-" &&
          operator !== "*" &&
          operator !== "/"
        ) {
          return
        }
        // Both sides money-ish means a real derivation, not a formatting nudge
        // or a comparator on a single field.
        if (!isMoneyIdentifier(node.left) || !isMoneyIdentifier(node.right)) {
          return
        }
        if (isSameFieldComparison(node.left, node.right)) return
        context.report({
          message:
            "Client-side money math: totals, discounts, and balances are computed at the database layer and surfaced as columns the UI only formats. Add or extend the view/RPC instead. See AGENTS.md, Fat DB Dumb UI and Money Architecture.",
          node,
        })
      },
    }
  },
}

/* =========================================================================
 * INLINE IMPOSTER RULES
 *
 * An "imposter" is a hand-rolled element that duplicates a primitive the
 * store already owns: a div dressed as an alert, a span dressed as a badge,
 * an animate-pulse div dressed as a skeleton. They are how a design system
 * rots — each one looks harmless and none of them inherit the primitive's
 * tokens, a11y wiring or variants.
 *
 * `src/components/ui/**` is exempt in `.oxlintrc.jsonc` overrides, because
 * that folder IS the primitive store: it is the one place allowed to build
 * these patterns from scratch. `src/emails/**` is exempt too, since mail
 * clients cannot use our primitives or CSS variables.
 * ========================================================================= */

/** JSX element tag name, for elements (`div`) and components (`Button`). */
function tagNameOf(node: JsxOpeningElementNode): string {
  const name = node.name?.name
  return typeof name === "string" ? name : ""
}

/** All static string content inside a JSX attribute expression. */
function attrStrings(attr: JsxAttributeNode, context: Context): string {
  return context.sourceCode?.getText?.(attr) ?? ""
}

/** The full source text of a `className` attribute, literal or expression. */
function classNameText(node: JsxOpeningElementNode, context: Context): string {
  for (const attr of node.attributes ?? []) {
    if (attr.type !== "JSXAttribute") continue
    if (attr.name?.name !== "className") continue
    return attrStrings(attr, context)
  }
  return ""
}

const ALERT_TINT = /\bbg-(?:destructive|error|info|warning|success)\/\d+/

const BADGE_SHAPE = /\brounded-full\b/
// No trailing \b: an arbitrary value ends in `]`, which is not a word
// character, so a boundary assertion there can never match.
const BADGE_TEXT = /\btext-(?:\[(?:9|1[0-2])px\]|xs)/
const BADGE_FILL = /\bbg-[a-z-]+(?:\/\d+)?\b/

const noInlineAlert = {
  meta: {
    docs: {
      description:
        "Status messaging comes from the Alert primitive, not a tinted div.",
    },
  },
  create(context: Context) {
    return {
      JSXOpeningElement(node: JsxOpeningElementNode) {
        const tag = tagNameOf(node)
        // Only plain elements can be imposters; a component is someone's job.
        if (tag === "" || tag[0] !== tag[0]?.toLowerCase()) return
        const cls = classNameText(node, context)
        if (!ALERT_TINT.test(cls)) return
        context.report({
          message:
            "Inline alert imposter: a status-tinted element (bg-destructive/15 and friends) duplicates the Alert primitive. Use Alert with its variant, or add the variant to Alert if it is missing. Only components/ui may build this pattern. See AGENTS.md.",
          node,
        })
      },
    }
  },
}

const noInlineBadge = {
  meta: {
    docs: {
      description: "Pills and counters come from the Badge primitive.",
    },
  },
  create(context: Context) {
    return {
      JSXOpeningElement(node: JsxOpeningElementNode) {
        const tag = tagNameOf(node)
        if (tag === "" || tag[0] !== tag[0]?.toLowerCase()) return
        const cls = classNameText(node, context)
        // A pill is round + small-text + filled. All three, or it is just a dot.
        if (!BADGE_SHAPE.test(cls)) return
        if (!BADGE_TEXT.test(cls)) return
        if (!BADGE_FILL.test(cls)) return
        context.report({
          message:
            "Inline badge imposter: a rounded, small-text, filled element duplicates the Badge primitive. Use Badge with its variant (extend the cva if the tone is missing). Only components/ui may build this pattern. See AGENTS.md.",
          node,
        })
      },
    }
  },
}

/**
 * A skeleton is a CHILDLESS, SIZED box with a MUTED fill. All three conditions
 * are load-bearing.
 *
 * `animate-pulse` alone is NOT the signal. It is a general attention
 * affordance, and this codebase has seven legitimate non-skeleton uses of it —
 * a pulsing warning icon in payment-recovery, the pulsing brand logo and
 * indeterminate progress bar in the global loading screen, a live "in stock"
 * dot, a pulsing countdown badge, a pulsing tool icon. Rewriting any of those
 * as a Skeleton would be actively wrong.
 *
 * That matters beyond noise: these rules flip from "warn" to "error" once
 * Group E reaches zero, and a rule that cannot be satisfied without making the
 * code worse has to be suppressed at each site instead.
 *
 * Each condition below excludes one of those seven:
 *  - self-closing  — a skeleton has no content. Excludes the pulsing icon
 *    wrapper, the logo wrapper, the "Loading..." text and the countdown badge.
 *  - muted fill    — a skeleton is grey, not branded. Excludes the `bg-primary`
 *    progress bar and the `bg-primary` live dot.
 *  - sized         — a skeleton reserves space. Excludes bare `animate-pulse`
 *    wrappers that only animate their children.
 *  - intrinsic tag — an imposter is a raw element impersonating a primitive;
 *    a component (`<IconTool className='animate-pulse' />`) is not one.
 */
const SKELETON_FILL = /\bbg-(?:muted|secondary|neutral-\d{2,3})(?:\/\d+)?\b/
const SKELETON_SIZED = /\b(?:h-|w-|size-|aspect-)[a-z0-9./[\]-]+/

const noInlineSkeleton = {
  meta: {
    docs: {
      description: "Loading placeholders come from the Skeleton primitive.",
    },
  },
  create(context: Context) {
    return {
      JSXOpeningElement(node: JsxOpeningElementNode) {
        if (node.selfClosing !== true) return
        const tag = tagNameOf(node)
        // Intrinsic elements only — lowercase first letter.
        if (!tag || tag[0] !== tag[0]?.toLowerCase()) return

        const cls = classNameText(node, context)
        if (!/\banimate-pulse\b/.test(cls)) return
        if (!SKELETON_FILL.test(cls)) return
        if (!SKELETON_SIZED.test(cls)) return

        context.report({
          message:
            "Inline skeleton imposter: a childless, sized element with a muted fill and animate-pulse hand-rolls the Skeleton primitive. Use Skeleton so every loading surface shares one shape, radius and motion — it also carries the gradient sweep the raw pulse lacks. Only components/ui may build this pattern. See AGENTS.md.",
          node,
        })
      },
    }
  },
}

/** Utilities that stretch a control to fill its parent. */
const STRETCH = /\b(?:w-full|flex-1|grow|self-stretch|w-screen)\b/

/** Utilities that dismantle a control so it can act as a layout container. */
const CONTAINER_SMELL = /\b(?:h-auto|p-0|block|items-start|text-left)\b/

const noStretchedButton = {
  meta: {
    docs: {
      description:
        "Buttons size to their content; alignment is the parent's job.",
    },
  },
  create(context: Context) {
    return {
      JSXOpeningElement(node: JsxOpeningElementNode) {
        if (tagNameOf(node) !== "Button") return
        const cls = classNameText(node, context)
        if (!STRETCH.test(cls)) return
        context.report({
          message:
            "Stretched Button: buttons size to their content and are never stretched to fill a row — alignment belongs to the parent (DESIGN.md). Wrap it in a flex/grid parent instead of adding w-full or flex-1.",
          node,
        })
      },
    }
  },
}

const noButtonAsContainer = {
  meta: {
    docs: {
      description:
        "A Button selects a variant; it is never stripped of its own shape.",
    },
  },
  create(context: Context) {
    return {
      JSXOpeningElement(node: JsxOpeningElementNode) {
        if (tagNameOf(node) !== "Button") return
        const cls = classNameText(node, context)
        // Two or more dismantling utilities means the Button is being used as a
        // box, which is how the grouped bag row ended up unable to wrap.
        const hits =
          cls.match(CONTAINER_SMELL) === null
            ? 0
            : (cls.match(new RegExp(CONTAINER_SMELL.source, "g")) ?? []).length
        if (hits < 2) return
        context.report({
          message:
            'Button stripped of its own shape: h-auto/p-0/block/text-left dismantle the primitive instead of selecting a variant. If you want a text button use variant="link"; if you are wrapping a card or a disclosure, use Card or Accordion with a real control inside — the Button base keeps whitespace-nowrap and centering, which silently breaks text wrapping (this is what overflowed the grouped bag row). See AGENTS.md.',
          node,
        })
      },
    }
  },
}

/** Native elements that duplicate a primitive's behaviour and a11y wiring. */
const NATIVE_IMPOSTER: Record<string, string> = {
  details:
    "Native disclosure: use Accordion (or Collapsible) so open/close state, motion and tokens match every other disclosure.",
  summary: "Native disclosure: use Accordion's trigger.",
  dialog:
    "Native dialog: use the Dialog primitive so focus trapping, stacking and the overlay come from one place.",
}

/**
 * Chrome hidden at rest and revealed on hover, e.g.
 * `opacity-0 … group-hover:opacity-100`, including the real-world responsive
 * spelling `md:opacity-0 md:group-hover:opacity-100`.
 *
 * The lookbehind, not a `[\s:]` prefix: `classNameText` hands back the
 * attribute's SOURCE TEXT (`className='opacity-0 …'`), so the character before
 * the first class is a quote. Anchoring on whitespace-or-colon silently matched
 * only the responsive form, where `md:` happened to supply the colon.
 */
const HIDDEN_AT_REST = /(?<![\w-])(?:opacity-0|invisible)\b/
const REVEALED_ON_HOVER =
  /(?:group-)?hover:(?:opacity-(?:100|9\d|8\d)|visible)\b/
const REVEALED_ON_FOCUS = /focus(?:-within|-visible)?:(?:opacity-|visible)/

const noHoverReveal = {
  meta: {
    docs: {
      description:
        "Chrome revealed on hover must also reveal on focus, or it hides focusable controls from keyboard users.",
    },
  },
  create(context: Context) {
    return {
      JSXOpeningElement(node: JsxOpeningElementNode) {
        // The hazard is a hidden FOCUSABLE descendant, and a self-closing
        // element has none. A decorative hover glow (`<div className='opacity-0
        // group-hover:opacity-100' />`, as in promise-card) is legitimate and
        // must stay silent.
        if (node.selfClosing === true) return

        const cls = classNameText(node, context)
        if (!cls) return
        if (!HIDDEN_AT_REST.test(cls) || !REVEALED_ON_HOVER.test(cls)) return
        // A focus escape hatch means the keyboard path was considered.
        if (REVEALED_ON_FOCUS.test(cls)) return

        context.report({
          message:
            "Hover-revealed chrome with no focus equivalent. `opacity-0` does not remove anything from the tab order, so any control inside stays focusable while being invisible — a keyboard user tabs into something they cannot see. This is how the hero pill hid its pause button, which WCAG 2.2.2 requires be available for autoplaying content. Add `focus-within:` (or `focus-visible:`) alongside the hover state, or keep the chrome visible and lower its emphasis instead. See openwiki/architecture/shadcn-migration.md.",
          node,
        })
      },
    }
  },
}

const noNativeDisclosure = {
  meta: {
    docs: {
      description:
        "Disclosure and dialog behaviour comes from the primitives, not native elements.",
    },
  },
  create(context: Context) {
    return {
      JSXOpeningElement(node: JsxOpeningElementNode) {
        const advice = NATIVE_IMPOSTER[tagNameOf(node)]
        if (advice === undefined) return
        context.report({ message: `${advice} See AGENTS.md.`, node })
      },
    }
  },
}

/**
 * A suppression comment, in any of the forms this codebase can produce.
 * `oxlint-disable` and `eslint-disable` are both matched because oxlint honours
 * both spellings.
 */
/**
 * Every pattern here is anchored to the START of the comment, which is not a
 * convenience: a directive only takes effect when it leads its comment, so
 * `// see the @ts-expect-error above` is prose and must not be treated as a
 * suppression. Unanchored, these patterns match their own documentation.
 */
const SUPPRESSION =
  /^(?:@ts-(?:expect-error|ignore|nocheck)|(?:es|ox)lint-disable)/

/** The scoped, per-line disable forms. Anything else disables a whole file. */
const SCOPED_DISABLE = /^(?:es|ox)lint-disable-(?:next-line|line)\b/

/** A file-wide disable, with or without a rule list after it. */
const BLANKET_DISABLE = /^(?:es|ox)lint-disable\b(?!-(?:next-line|line))/

/** `@ts-expect-error` carrying at least one concrete TypeScript error code. */
const TS_CODE = /\bTS\d{4,5}\b/

/** The mandatory explainer, with a reason substantial enough to be one. */
const INTENTIONAL = /INTENTIONAL:\s*\S.{9,}/s

/** The same explainer, as a comment of its own rather than a trailing note. */
const INTENTIONAL_LINE = /^INTENTIONAL:\s*\S.{9,}/s

/** Rule names after a scoped disable, e.g. `-- ` separated or bare. */
function namesARule(text: string): boolean {
  const after = text.replace(
    /^.*?(?:es|ox)lint-disable-(?:next-line|line)/s,
    "",
  )
  return /[a-z@][\w@/-]*/i.test(after.replace(/^\s*--.*$/s, ""))
}

/**
 * Every line covered by a comment, mapped to that comment's text. Block
 * comments span their whole range so a run stays contiguous across them.
 */
function indexCommentLines(comments: Comment[]): Map<number, string> {
  const byLine = new Map<number, string>()
  for (const c of comments) {
    const from = c.loc?.start?.line ?? -1
    const to = c.loc?.end?.line ?? from
    for (let l = from; l <= to; l++) byLine.set(l, c.value)
  }
  return byLine
}

/**
 * Whether the unbroken run of comment lines around `line` contains an
 * explainer. Both directions are searched because the two suppression
 * mechanisms disagree about where a comment may sit: `@ts-expect-error`
 * tolerates one between itself and the code, while `*-disable-next-line`
 * targets the literal next line, so an explainer beneath it would silently
 * consume the suppression and leave the real line unguarded.
 *
 * The walk is by BLOCK rather than by single neighbour because a reason worth
 * writing rarely fits on one line, and each `//` line is its own comment node —
 * so a two-line explainer would otherwise register only its first line.
 */
function blockHasExplainer(byLine: Map<number, string>, line: number): boolean {
  for (const step of [-1, 1]) {
    for (let l = line + step; byLine.has(l); l += step) {
      if (INTENTIONAL_LINE.test((byLine.get(l) ?? "").trim())) return true
    }
  }
  return false
}

/** The complaints a single suppression comment can draw, in reporting order. */
function suppressionFaults(text: string, explained: boolean): string[] {
  const faults: string[] = []

  if (text.startsWith("@ts-expect-error") && !TS_CODE.test(text)) {
    faults.push(
      "Name the error you are suppressing: `@ts-expect-error TS1234 <what it says>`. A bare directive suppresses whatever the next line happens to produce, so when the compiler's answer changes the directive silently keeps hiding it — that is how a load-bearing suppression gets deleted as unused. See AGENTS.md.",
    )
  }

  if (BLANKET_DISABLE.test(text)) {
    faults.push(
      "File-wide disables are banned: use `oxlint-disable-next-line <rule>` at the one line that needs it. A whole-file escape hatch stops being reviewed and becomes somewhere to move code that does not pass. See AGENTS.md.",
    )
  }

  if (SCOPED_DISABLE.test(text) && !namesARule(text)) {
    faults.push(
      "Name the rule you are disabling, not just the line. See AGENTS.md.",
    )
  }

  if (!explained) {
    faults.push(
      "Every suppression carries `INTENTIONAL: <reason>` on the line above or below it (or in the same comment). The reason is the point: a suppression without one cannot be audited, and the next reader cannot tell a deliberate escape from an abandoned one. See AGENTS.md.",
    )
  }

  return faults
}

const requireScopedSuppression = {
  meta: {
    docs: {
      description:
        "Suppressions name the exact error they bypass and carry an INTENTIONAL explainer.",
    },
  },
  create(context: Context) {
    let swept = false
    return {
      Program() {
        // Comments are not visited as nodes, so sweep them once per file.
        if (swept) return
        swept = true
        const comments = context.sourceCode?.getAllComments?.() ?? []
        const byLine = indexCommentLines(comments)

        for (const comment of comments) {
          const text = comment.value.trim()
          if (!SUPPRESSION.test(text)) continue

          const line = comment.loc?.start?.line ?? -1
          const explained =
            INTENTIONAL.test(text) || blockHasExplainer(byLine, line)

          for (const message of suppressionFaults(text, explained)) {
            context.report({ message, node: comment })
          }
        }
      },
    }
  },
}

/**
 * Phrases that only ever introduce a note about code that is not here.
 *
 * Each is anchored on a construction that cannot be read another way.
 *
 * `used to` carries two senses and only one is history. The past-habitual
 * sense always names a subject in front of it, so the first lookbehind requires
 * a word, backtick or quote immediately before. The purpose sense either
 * follows a copula ("is ... to validate", which the second lookbehind
 * excludes) or elides its subject entirely at the head of a sentence or
 * parenthetical, where nothing precedes it and the first lookbehind declines.
 *
 * The definite-article patterns split by adjective. The two that mark
 * something as superseded introduce history whatever follows them. `previous`
 * and `original` do not — a previous render and an original import are ordinary
 * runtime nouns — so those two only count when what follows is a NAMED thing:
 * quoted, backticked, or capitalised.
 */
const ARCHAEOLOGY = [
  /(?<=[\w`'"]\s)(?<!\b(?:is|are|was|were|be|been|being)\s)used to\b/i,
  /\bno longer\b/i,
  /\bthe (?:old|former)\b/i,
  /\bthe (?:previous|original) [`'"A-Z]/,
  /\boriginally\b/i,
  /\bfirst draft\b/i,
  /\bpre-(?:rebrand|migration)\b/i,
  /\bbefore the (?:migration|rewrite|move|rename)\b/i,
  /\bwas (?:replaced|renamed|removed|dropped|deleted)\b/i,
  /\bwe (?:dropped|removed|deleted|renamed) (?:it|the|that|this)\b/i,
  /\bit was (?:added|introduced|written|a|an|the)\b/i,
]

/**
 * Comments state what the code DOES, never what it replaced.
 *
 * A note about deleted code cannot be verified against anything, so it rots
 * silently and outlives every reader who could correct it. Worse, naming a
 * discarded approach plants it: the next person to touch the file has to hold
 * two designs in their head, and an agent reading the file treats the rejected
 * one as live context. State the behaviour and the constraint that produced it.
 * `openwiki/log.md` is where the change itself is recorded.
 */
const noArchaeology = {
  meta: {
    docs: {
      description:
        "Comments state what the code does today, not what it replaced.",
    },
  },
  create(context: Context) {
    let swept = false
    return {
      Program() {
        if (swept) return
        swept = true
        for (const comment of context.sourceCode?.getAllComments?.() ?? []) {
          const text = comment.value
          // A suppression's directive is machine syntax, not prose.
          if (SUPPRESSION.test(text.trim())) continue
          const hit = ARCHAEOLOGY.find(p => p.test(text))
          if (!hit) continue
          context.report({
            message: `Historical annotation: this comment describes code that is not here (matched \`${hit.source}\`). Say what the code does today and why the constraint exists — the change itself belongs in openwiki/log.md. See AGENTS.md.`,
            node: comment,
          })
        }
      },
    }
  },
}

/**
 * Primitives that set their own `position` and size, so a `sr-only` className
 * cannot hide them — it loses the cascade and the control keeps its box.
 *
 * ONLY WHAT CAN OBEY. A control belongs here once it has the `visuallyHidden`
 * prop, and not before: an error whose prescribed fix does not compile gets
 * suppressed rather than heeded. No `Switch` exists in this codebase, so naming
 * one would be guarding a hazard nobody can hit.
 */
const SELF_SIZED_CONTROLS = new Set(["Radio", "Checkbox"])

/**
 * `sr-only` on a control that sizes itself does nothing, silently.
 *
 * `sr-only` and a primitive's own `relative size-4.5` are separate utilities of
 * equal specificity, so Tailwind resolves them by emission order and the
 * primitive's win. The control stays in flow at full size. Nothing looks
 * obviously broken — it is invisible either way — but it eats its parent's
 * layout: an 18px radio inside a 32px colour swatch squeezed the colour itself
 * into a 20px strip, and shipped that way.
 *
 * The primitives take a `visuallyHidden` prop that REPLACES the geometry rather
 * than layering over it. That is the spelling that works.
 */
const noSrOnlyControl = {
  meta: {
    docs: {
      description:
        "Controls that size themselves are hidden with `visuallyHidden`, not a sr-only class.",
    },
  },
  create(context: Context) {
    return {
      JSXOpeningElement(node: JsxOpeningElementNode) {
        const name = node.name?.name
        if (typeof name !== "string" || !SELF_SIZED_CONTROLS.has(name)) return
        // Returns the raw source text, so the char before a leading class is
        // the opening quote — hence the boundary rather than \b alone.
        if (!/(?<![\w-])sr-only\b/.test(classNameText(node, context))) return
        context.report({
          message: `\`sr-only\` cannot hide <${name}>: the primitive sets its own position and size, those utilities have equal specificity, and Tailwind resolves the tie by emission order in the primitive's favour. The control stays in flow at full size and silently eats its parent's layout. Pass \`visuallyHidden\` instead, which replaces the geometry. See AGENTS.md.`,
          node,
        })
      },
    }
  },
}

/**
 * Double assertions (`x as unknown as Y`) bypass TypeScript's structural
 * checks just like `any`. They are occasionally unavoidable when bridging an
 * incompatible third-party contract, so they are allowed ONLY when accompanied
 * by an `INTENTIONAL: <reason>` comment on the line or immediately above it.
 */
type TsAsExpressionNode = Node & {
  expression?: TsAsExpressionNode
  typeAnnotation?: { type?: string }
  loc?: { start?: { line?: number } }
}

function hasDoubleAssertionExplainer(context: Context, line: number): boolean {
  const comments = context.sourceCode?.getAllComments?.() ?? []
  const byLine = indexCommentLines(comments)
  const sameLine = (byLine.get(line) ?? "").trim()
  const prevLine = (byLine.get(line - 1) ?? "").trim()
  return INTENTIONAL.test(sameLine) || INTENTIONAL_LINE.test(prevLine)
}

const noDoubleAssertion = {
  meta: {
    docs: {
      description:
        "Double assertions (`as unknown as`) require an `INTENTIONAL: <reason>` comment.",
    },
  },
  create(context: Context) {
    return {
      TSAsExpression(node: TsAsExpressionNode) {
        const inner = node.expression
        if (
          inner?.type !== "TSAsExpression" ||
          inner.typeAnnotation?.type !== "TSUnknownKeyword"
        ) {
          return
        }
        if (hasDoubleAssertionExplainer(context, node.loc?.start?.line ?? 0)) {
          return
        }
        context.report({
          message:
            "Double assertion (`as unknown as`) bypasses TypeScript's structural check. Fix the underlying type or narrow via a Zod schema; if bridging a third-party contract is unavoidable, document why with `// INTENTIONAL: <reason>`. See AGENTS.md.",
          node,
        })
      },
    }
  },
}

type EffectCallNode = Node & {
  callee?: { type?: string; name?: string }
  typeArguments?: { params?: Node[] }
  typeParameters?: { params?: Node[] }
}

function containsTsTypeLiteral(node: unknown): boolean {
  if (!node || typeof node !== "object") return false
  if (Array.isArray(node)) return node.some(containsTsTypeLiteral)
  const record = node as Record<string, unknown>
  if (record.type === "TSTypeLiteral") return true
  for (const [key, value] of Object.entries(record)) {
    if (
      key === "parent" ||
      key === "loc" ||
      key === "range" ||
      key === "tokens" ||
      key === "comments"
    ) {
      continue
    }
    if (containsTsTypeLiteral(value)) return true
  }
  return false
}

const noHandwrittenDbType = {
  meta: {
    docs: {
      description:
        "Disallow inline object type literals on queryEffect/rpcEffect; use SupaZod schemas or generated row types instead.",
    },
  },
  create(context: Context) {
    return {
      CallExpression(node: EffectCallNode) {
        if (
          node.callee?.type !== "Identifier" ||
          (node.callee.name !== "queryEffect" &&
            node.callee.name !== "rpcEffect")
        ) {
          return
        }
        const typeParams =
          node.typeArguments?.params ?? node.typeParameters?.params
        if (!typeParams?.some(containsTsTypeLiteral)) {
          return
        }
        context.report({
          message:
            "Do not pass an inline object type to `queryEffect` or `rpcEffect`. Let Supabase infer the row type or compose/validate with a SupaZod schema from @schemas/supazod.",
          node,
        })
      },
    }
  },
}

export default {
  meta: { name: "pedie" },
  rules: {
    "no-archaeology": noArchaeology,
    "no-sr-only-control": noSrOnlyControl,
    "no-double-assertion": noDoubleAssertion,
    "no-handwritten-db-type": noHandwrittenDbType,
    "require-scoped-suppression": requireScopedSuppression,
    "no-hover-reveal": noHoverReveal,
    "no-inline-motion": noInlineMotion,
    "no-ad-hoc-zod": noAdHocZod,
    "no-legacy-tokens": noLegacyTokens,
    "no-emoji": noEmoji,
    "no-silent-catch": noSilentCatch,
    "no-ui-enums": noUiEnums,
    "no-client-money-math": noClientMoneyMath,
    "no-native-disclosure": noNativeDisclosure,
    "no-inline-alert": noInlineAlert,
    "no-inline-badge": noInlineBadge,
    "no-inline-skeleton": noInlineSkeleton,
    "no-stretched-button": noStretchedButton,
    "no-button-as-container": noButtonAsContainer,
  },
}
