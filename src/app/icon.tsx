import { ImageResponse } from "next/og"
import { LogoIcon } from "@components/ui/logo"

export const size = {
  width: 32,
  height: 32,
}
export const contentType = "image/png"

// DESIGN.md brand anchor (emerald-500). ImageResponse renders outside the DOM,
// so tokens are unavailable — the literal must mirror DESIGN.md, not the legacy palette.
const ICON_GREEN = "#2ed13e"
const wrapperStyle: React.CSSProperties = {
  background: ICON_GREEN,
  width: "100%",
  height: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: "8px",
  padding: "4px",
}
const logoStyle: React.CSSProperties = {
  width: "100%",
  height: "100%",
  color: "white",
}

export default function Icon() {
  return new ImageResponse(
    <div style={wrapperStyle}>
      <LogoIcon style={logoStyle} />
    </div>,
    { ...size },
  )
}
