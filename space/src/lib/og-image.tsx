import { ImageResponse } from "next/og";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site";

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_ALT = `${SITE_NAME} — ${SITE_TAGLINE}`;

const terminalLines = [
  { prompt: "$", command: "git push space main", tone: "#f4f4f5" },
  { dot: true, command: "build complete", meta: "8.2s", tone: "#86efac" },
  { dot: true, command: "health check", meta: "ok", tone: "#86efac" },
  { dot: true, command: "live", meta: "app.space.sh", tone: "#c4b5fd" },
];

export function renderOgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          overflow: "hidden",
          background: "#07070a",
          color: "#f4f4f5",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            opacity: 0.55,
          }}
        />
        <div
          style={{
            position: "absolute",
            width: 760,
            height: 760,
            left: -250,
            top: -430,
            borderRadius: 9999,
            background: "radial-gradient(circle, rgba(139,92,246,0.34), rgba(139,92,246,0) 68%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            width: 680,
            height: 680,
            right: -260,
            bottom: -420,
            borderRadius: 9999,
            background: "radial-gradient(circle, rgba(255,255,255,0.15), rgba(255,255,255,0) 68%)",
          }}
        />

        <div
          style={{
            position: "relative",
            width: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "64px 72px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div
              style={{
                width: 48,
                height: 48,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 14,
                border: "1px solid rgba(255,255,255,0.16)",
                background: "linear-gradient(145deg, rgba(255,255,255,0.18), rgba(255,255,255,0.04))",
                boxShadow: "0 18px 44px rgba(0,0,0,0.35)",
              }}
            >
              <div
                style={{
                  width: 21,
                  height: 21,
                  display: "flex",
                  borderRadius: 9999,
                  border: "2px solid #f4f4f5",
                  transform: "rotate(-28deg)",
                }}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ fontSize: 27, fontWeight: 700, letterSpacing: "-0.03em" }}>{SITE_NAME}</span>
              <span style={{ fontSize: 12, letterSpacing: "0.24em", color: "#a1a1aa" }}>MISSION CONTROL</span>
            </div>
            <div
              style={{
                marginLeft: "auto",
                display: "flex",
                alignItems: "center",
                gap: 9,
                padding: "9px 14px",
                borderRadius: 9999,
                border: "1px solid rgba(255,255,255,0.14)",
                background: "rgba(255,255,255,0.06)",
                fontSize: 12,
                color: "#d4d4d8",
              }}
            >
              <span style={{ width: 7, height: 7, borderRadius: 9999, background: "#86efac" }} />
              DEPLOY IN SECONDS
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 46 }}>
            <div style={{ display: "flex", flexDirection: "column", width: 690 }}>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  fontSize: 70,
                  fontWeight: 700,
                  lineHeight: 1.02,
                  letterSpacing: "-0.055em",
                }}
              >
                <span>Deploy at the</span>
                <span style={{ color: "#c4b5fd" }}>speed of thought.</span>
              </div>
              <p
                style={{
                  margin: "22px 0 0",
                  maxWidth: 650,
                  fontSize: 24,
                  lineHeight: 1.42,
                  color: "#a1a1aa",
                }}
              >
                {SITE_DESCRIPTION}
              </p>
              <div style={{ display: "flex", gap: 10, marginTop: 28 }}>
                {["Apps", "Databases", "Previews"].map((label) => (
                  <div
                    key={label}
                    style={{
                      display: "flex",
                      padding: "8px 14px",
                      borderRadius: 9999,
                      border: "1px solid rgba(255,255,255,0.12)",
                      background: "rgba(255,255,255,0.045)",
                      fontSize: 14,
                      color: "#d4d4d8",
                    }}
                  >
                    {label}
                  </div>
                ))}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                width: 360,
                borderRadius: 22,
                border: "1px solid rgba(255,255,255,0.14)",
                background: "linear-gradient(155deg, rgba(255,255,255,0.10), rgba(255,255,255,0.035))",
                boxShadow: "0 30px 80px rgba(0,0,0,0.45)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 7,
                  padding: "15px 18px",
                  borderBottom: "1px solid rgba(255,255,255,0.10)",
                }}
              >
                <span style={{ width: 9, height: 9, borderRadius: 9999, background: "#71717a" }} />
                <span style={{ width: 9, height: 9, borderRadius: 9999, background: "#71717a" }} />
                <span style={{ width: 9, height: 9, borderRadius: 9999, background: "#71717a" }} />
                <span style={{ marginLeft: 8, fontSize: 12, color: "#a1a1aa" }}>production · main</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 17, padding: "24px 20px 26px" }}>
                {terminalLines.map((line) => (
                  <div key={line.command} style={{ display: "flex", alignItems: "center", gap: 11 }}>
                    <span
                      style={{
                        width: 18,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 16,
                        color: line.tone,
                      }}
                    >
                      {line.dot ? (
                        <span style={{ width: 7, height: 7, borderRadius: 9999, background: line.tone }} />
                      ) : (
                        line.prompt
                      )}
                    </span>
                    <span style={{ fontSize: 17, color: line.tone, fontFamily: "monospace" }}>{line.command}</span>
                    {line.meta ? (
                      <span style={{ marginLeft: "auto", fontSize: 13, color: "#a1a1aa", fontFamily: "monospace" }}>
                        {line.meta}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 9,
                  padding: "14px 18px",
                  borderTop: "1px solid rgba(255,255,255,0.10)",
                  background: "rgba(255,255,255,0.035)",
                  fontSize: 13,
                  color: "#d4d4d8",
                }}
              >
                <span style={{ width: 7, height: 7, borderRadius: 9999, background: "#86efac" }} />
                Zero-downtime release complete
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingTop: 22,
              borderTop: "1px solid rgba(255,255,255,0.10)",
              fontSize: 14,
              color: "#a1a1aa",
            }}
          >
            <span>Git push → live in seconds · HTTPS included</span>
            <span style={{ fontFamily: "monospace", color: "#e4e4e7" }}>{SITE_URL.replace(/^https?:\/\//, "")}</span>
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
