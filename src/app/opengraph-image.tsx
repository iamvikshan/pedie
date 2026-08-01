import { ImageResponse } from "next/og"
import { LogoIcon } from "@components/ui/logo"

export const alt = "Pedie | Quality Refurbished Electronics in Kenya"
export const size = {
  width: 1200,
  height: 630,
}

export const contentType = "image/png"

// ImageResponse renders outside the DOM — Tailwind tokens are unavailable, so
// these literals must mirror DESIGN.md (true-black canvas, brand emerald-500
// #2ed13e), not the legacy zinc/green palette.
const BG_GRADIENT = "linear-gradient(to bottom right, #000000, #0d0f0e)"
const GREEN_GLOW =
  "radial-gradient(circle, rgba(46,209,62,0.14) 0%, rgba(46,209,62,0) 70%)"
const LOGO_BG_SHADOW = "0 20px 40px -10px rgba(46, 209, 62, 0.4)"
const GREEN_BASE = "#2ed13e"

const containerStyle: React.CSSProperties = {
  background: BG_GRADIENT,
  width: "100%",
  height: "100%",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  color: "white",
  position: "relative",
}

const glowStyle: React.CSSProperties = {
  position: "absolute",
  top: "50%",
  left: "50%",
  width: "800px",
  height: "800px",
  background: GREEN_GLOW,
  transform: "translate(-50%, -50%)",
  display: "flex",
}

const contentCardStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  zIndex: 10,
}

const logoSqStyle: React.CSSProperties = {
  background: GREEN_BASE,
  width: "120px",
  height: "120px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: "32px",
  marginBottom: "28px",
  boxShadow: LOGO_BG_SHADOW,
}

const svgStyle: React.CSSProperties = {
  width: "72px",
  height: "72px",
  color: "white",
}

const titleStyle: React.CSSProperties = {
  fontSize: "72px",
  fontWeight: 900,
  color: "#ffffff",
  marginBottom: "16px",
  letterSpacing: "-0.03em",
}

const taglineStyle: React.CSSProperties = {
  fontSize: "32px",
  fontWeight: 500,
  color: "#9aa19d",
  marginBottom: "40px",
  textAlign: "center",
  letterSpacing: "-0.01em",
}

const badgesRowStyle: React.CSSProperties = {
  display: "flex",
  gap: "16px",
}

function badgeStyle(
  bg: string,
  color: string,
  border: string,
): React.CSSProperties {
  return {
    background: bg,
    padding: "8px 20px",
    borderRadius: "9999px",
    fontSize: "18px",
    fontWeight: 600,
    color,
    border: `1px solid ${border}`,
  }
}

const BADGE_DIM_BG = "rgba(255, 255, 255, 0.08)"
const BADGE_DIM_BORDER = "rgba(255, 255, 255, 0.1)"
const BADGE_DIM_COLOR = "#eceeed"
const BADGE_GREEN_BG = "rgba(46, 209, 62, 0.12)"
const BADGE_GREEN_BORDER = "rgba(46, 209, 62, 0.2)"
const BADGE_GREEN_COLOR = GREEN_BASE

export default function OgImage() {
  return new ImageResponse(
    <div style={containerStyle}>
      <div style={glowStyle} />

      <div style={contentCardStyle}>
        <div style={logoSqStyle}>
          <LogoIcon style={svgStyle} />
        </div>

        <div style={titleStyle}>Pedie</div>

        <div style={taglineStyle}>Quality Refurbished Electronics in Kenya</div>

        <div style={badgesRowStyle}>
          <div
            style={badgeStyle(BADGE_DIM_BG, BADGE_DIM_COLOR, BADGE_DIM_BORDER)}
          >
            50-Point Inspected
          </div>
          <div
            style={badgeStyle(
              BADGE_GREEN_BG,
              BADGE_GREEN_COLOR,
              BADGE_GREEN_BORDER,
            )}
          >
            3-Month Warranty
          </div>
          <div
            style={badgeStyle(BADGE_DIM_BG, BADGE_DIM_COLOR, BADGE_DIM_BORDER)}
          >
            Nationwide Delivery
          </div>
        </div>
      </div>
    </div>,
    {
      ...size,
    },
  )
}
