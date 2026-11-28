import { ImageResponse } from "next/og";

export const alt = "ESIL Locations — location de matériel événementiel";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#090B12", color: "#F7F7FB", position: "relative" }}>
        <div style={{ position: "absolute", top: -200, left: 100, width: 700, height: 700, borderRadius: 700, background: "rgba(99,91,255,0.45)", filter: "blur(120px)" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 22, height: 22, borderRadius: 22, background: "#D7F36A" }} />
          <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: -1 }}>ESIL Locations</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 96, fontWeight: 800, lineHeight: 1, letterSpacing: -4 }}>Votre événement,</div>
          <div style={{ fontSize: 96, fontWeight: 800, lineHeight: 1, letterSpacing: -4, color: "#D7F36A" }}>en grand.</div>
          <div style={{ marginTop: 28, fontSize: 32, color: "#9AA0B8" }}>Sonorisation · Éclairage · Bornes d&apos;arcade · Jeux · Décoration</div>
        </div>
      </div>
    ),
    size,
  );
}
