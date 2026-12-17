import { ImageResponse } from "next/og";

export const alt = "LLMSaver shared workload report";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return new ImageResponse(
    <div style={{
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
      width: "100%",
      height: "100%",
      padding: "80px",
      background: "#fbfbf9",
      color: "#171713",
      fontFamily: "sans-serif",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "18px", fontSize: 32, fontWeight: 700 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 54, height: 54, borderRadius: 14, background: "#ff5a1f", color: "white" }}>L</div>
        LLMSaver
      </div>
      <div style={{ marginTop: 54, fontSize: 68, fontWeight: 800, letterSpacing: "-3px" }}>AI workload cost report</div>
      <div style={{ marginTop: 18, fontSize: 30, color: "#68685f" }}>Model recommendations and savings estimates</div>
      <div style={{ marginTop: 45, fontSize: 18, color: "#898980" }}>Report {id.slice(0, 8)}</div>
    </div>,
    size,
  );
}
