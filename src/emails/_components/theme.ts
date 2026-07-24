// Shared design tokens for Pedie's transactional emails.
//
// react-email's <Tailwind> uses its own config and does NOT read
// src/app/globals.css, so the DESIGN.md palette, typography, and radii are
// declared here and passed to every template through EmailLayout. Values are
// the literal DESIGN.md tokens because email clients need inlined, resolved
// styles rather than CSS variables.

const FONT_SANS =
  "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
const FONT_HEADING =
  "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
const FONT_MONO =
  "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace"

// Progressive enhancement: clients that honour <link> fonts get the brand
// faces; everyone else falls back to the system stack above.
export const emailFontHref =
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Plus+Jakarta+Sans:wght@700;800&display=swap"

export const emailTailwindConfig = {
  theme: {
    extend: {
      colors: {
        bg: "#f5f5f7",
        surface: "#ffffff",
        sunken: "#f5f5f7",
        "surface-variant": "#e8e8ed",
        border: "#e2e8f0",
        ink: "#1d1d1f",
        "ink-muted": "#86868b",
        primary: "#22c55e",
        "on-primary": "#ffffff",
        success: "#16a34a",
        warning: "#f59e0b",
        error: "#ef4444",
      },
      fontFamily: {
        sans: FONT_SANS.split(", "),
        heading: FONT_HEADING.split(", "),
        mono: FONT_MONO.split(", "),
      },
      borderRadius: {
        card: "20px",
        box: "14px",
        pill: "9999px",
      },
    },
  },
}
