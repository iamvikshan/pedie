import { ImageResponse } from "next/og"

export const alt = "Pedie | Quality Refurbished Electronics in Kenya"
export const size = {
  width: 1200,
  height: 630,
}

export const contentType = "image/png"

const BG_GRADIENT = "linear-gradient(to bottom right, #09090b, #18181b)"
const GREEN_GLOW =
  "radial-gradient(circle, rgba(34,197,94,0.12) 0%, rgba(34,197,94,0) 70%)"
const LOGO_BG_SHADOW = "0 20px 40px -10px rgba(34, 197, 94, 0.4)"
const GREEN_BASE = "#22c55e"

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
  fill: "none",
  stroke: "currentColor",
  strokeWidth: "70px",
  strokeLinecap: "round",
  strokeLinejoin: "round",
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
  color: "#9ca3af",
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
const BADGE_DIM_COLOR = "#e5e7eb"
const BADGE_GREEN_BG = "rgba(34, 197, 94, 0.12)"
const BADGE_GREEN_BORDER = "rgba(34, 197, 94, 0.2)"
const BADGE_GREEN_COLOR = GREEN_BASE

export default function OgImage() {
  return new ImageResponse(
    <div style={containerStyle}>
      <div style={glowStyle} />

      <div style={contentCardStyle}>
        <div style={logoSqStyle}>
          <svg viewBox='0 0 1000 1000' style={svgStyle}>
            <circle cx='500' cy='383.417' r='116.583' />
            <path d='M694.308,272.295c17.878,32.009 28.07,68.885 28.07,108.123c0,122.644 -99.571,222.215 -222.215,222.215c-42.72,0 -82.641,-12.081 -116.529,-33.01l0,166.165c0,58.548 -47.463,106.01 -106.01,106.01l-0,-463.306l0.333,0c1.036,-121.759 100.206,-220.289 222.207,-220.289c32.97,0 64.272,7.196 92.421,20.101' />
          </svg>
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
