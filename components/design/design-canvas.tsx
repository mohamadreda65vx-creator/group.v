"use client";

import { forwardRef, useEffect, type CSSProperties, type ReactNode } from "react";
import type { DesignSpec } from "@/lib/agency/types";

/** Loads a Google Font once (brand fonts are chosen in the brand kit). */
export function useGoogleFonts(families: string[]) {
  useEffect(() => {
    for (const family of families.filter(Boolean)) {
      const id = `gf-${family.replace(/\s+/g, "-")}`;
      if (document.getElementById(id)) continue;
      const link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.crossOrigin = "anonymous";
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}:wght@400;500;700;800;900&display=swap`;
      document.head.appendChild(link);
    }
  }, [families]);
}

const FALLBACK = '"Cairo","Tajawal","Segoe UI",Tahoma,sans-serif';

function logoPos(spec: DesignSpec, u: number): CSSProperties {
  const m = 64 * u;
  const base: CSSProperties = { position: "absolute", height: 92 * u, maxWidth: 360 * u, objectFit: "contain", zIndex: 5 };
  switch (spec.logoPlacement) {
    case "top-start": return { ...base, top: m, insetInlineStart: m };
    case "top-end": return { ...base, top: m, insetInlineEnd: m };
    case "bottom-start": return { ...base, bottom: m, insetInlineStart: m };
    case "bottom-end": return { ...base, bottom: m, insetInlineEnd: m };
    default: return { ...base, bottom: m, left: "50%", transform: "translateX(-50%)" };
  }
}

function headlineSize(text: string, u: number, big = false) {
  const n = text.length;
  const base = n <= 14 ? 150 : n <= 26 ? 122 : n <= 44 ? 98 : 80;
  return base * (big ? 1.15 : 1) * u;
}

interface Props {
  spec: DesignSpec;
}

/**
 * Renders one slide at its native pixel size (e.g. 1080×1350). The same node is shown scaled in the UI
 * and exported 1:1 to PNG, so what the team reviews is exactly what gets delivered.
 */
export const DesignCanvas = forwardRef<HTMLDivElement, Props>(function DesignCanvas({ spec }, ref) {
  const { width: W, height: H, palette: c, style: st } = spec;
  const u = W / 1080;
  const heading = `"${spec.fonts.heading}",${FALLBACK}`;
  const body = `"${spec.fonts.body}",${FALLBACK}`;
  useGoogleFonts([spec.fonts.heading, spec.fonts.body]);

  const alignText = spec.align === "center" ? "center" : "start";
  const flexAlign = spec.align === "center" ? "center" : spec.align === "end" ? "flex-end" : "flex-start";
  const headline = st.upper ? spec.headline.toUpperCase() : spec.headline;
  const light = c.fg.toLowerCase() === "#ffffff";
  const panel = light ? c.secondary : c.bg;

  const Bg = ({ inset = 0, radius = 0, height }: { inset?: number; radius?: number; height?: number | string }) => {
    const box: CSSProperties = { position: "absolute", inset, borderRadius: radius, overflow: "hidden", ...(height ? { bottom: "auto", height } : {}) };
    if (spec.background.type === "image" && spec.background.url) {
      return (
        <div style={box}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={spec.background.url} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>
      );
    }
    if (spec.background.type === "gradient") return <div style={{ ...box, background: `linear-gradient(155deg, ${spec.background.from}, ${spec.background.to})` }} />;
    const color = spec.background.type === "solid" ? spec.background.color : c.primary;
    return <div style={{ ...box, background: color }} />;
  };

  const hasPhoto = spec.background.type === "image" && !!spec.background.url;
  const shade = (dir = "to top") => (
    <div style={{ position: "absolute", inset: 0, background: `linear-gradient(${dir}, rgba(0,0,0,${Math.min(0.9, spec.overlay + 0.35)}) 0%, rgba(0,0,0,${spec.overlay * 0.6}) 48%, rgba(0,0,0,${spec.overlay * 0.15}) 100%)` }} />
  );

  const H1 = ({ size, color = c.fg, mb = 24, max = "100%" }: { size?: number; color?: string; mb?: number; max?: string }) => (
    <h1 style={{ margin: 0, marginBottom: mb * u, fontFamily: heading, fontWeight: st.weight, fontSize: size ?? headlineSize(headline, u), lineHeight: 1.12, color, textAlign: alignText, maxWidth: max, letterSpacing: spec.direction === "rtl" ? 0 : "-0.02em", textWrap: "balance" } as CSSProperties}>{headline}</h1>
  );
  const Sub = ({ color = c.fg, op = 0.92 }: { color?: string; op?: number }) =>
    spec.subhead ? <p style={{ margin: 0, marginBottom: 34 * u, fontFamily: body, fontSize: 44 * u, lineHeight: 1.4, color, opacity: op, textAlign: alignText, maxWidth: "88%" }}>{spec.subhead}</p> : null;
  const Cta = ({ bg = c.accent, fg }: { bg?: string; fg?: string }) =>
    spec.cta ? (
      <span style={{ display: "inline-block", fontFamily: heading, fontWeight: 800, fontSize: 40 * u, padding: `${22 * u}px ${52 * u}px`, borderRadius: st.radius ? Math.min(st.radius, 999) : 0, background: bg, color: fg ?? (light ? "#111" : "#fff") }}>{spec.cta}</span>
    ) : null;
  const Badge = ({ style }: { style?: CSSProperties }) =>
    spec.badge ? (
      <div style={{ position: "absolute", zIndex: 4, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", background: c.accent, color: "#111", fontFamily: heading, fontWeight: 900, fontSize: 52 * u, lineHeight: 1.1, width: 260 * u, height: 260 * u, borderRadius: "50%", padding: 24 * u, boxShadow: `0 ${20 * u}px ${50 * u}px rgba(0,0,0,.35)`, ...style }}>{spec.badge}</div>
    ) : null;
  const Frame = () =>
    st.frame === "none" ? null : st.frame === "corner-marks" ? (
      <>
        {[{ top: 40, insetInlineStart: 40 }, { top: 40, insetInlineEnd: 40 }, { bottom: 40, insetInlineStart: 40 }, { bottom: 40, insetInlineEnd: 40 }].map((p, i) => (
          <span key={i} style={{ position: "absolute", width: 70 * u, height: 70 * u, zIndex: 6, ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v * u])), borderColor: c.accent, borderStyle: "solid", borderWidth: 0, ...(i === 0 ? { borderTopWidth: 6 * u, borderInlineStartWidth: 6 * u } : i === 1 ? { borderTopWidth: 6 * u, borderInlineEndWidth: 6 * u } : i === 2 ? { borderBottomWidth: 6 * u, borderInlineStartWidth: 6 * u } : { borderBottomWidth: 6 * u, borderInlineEndWidth: 6 * u }) }} />
        ))}
      </>
    ) : <div style={{ position: "absolute", inset: 28 * u, border: `${(st.frame === "thick" ? 14 : 4) * u}px solid ${c.accent}`, borderRadius: st.radius * u * 0.6, zIndex: 6, pointerEvents: "none" }} />;

  const pad = 84 * u;
  const content = (children: ReactNode, justify: "flex-end" | "center" | "flex-start" = "flex-end", extra: CSSProperties = {}) => (
    <div style={{ position: "absolute", inset: 0, padding: pad, display: "flex", flexDirection: "column", justifyContent: justify, alignItems: flexAlign, zIndex: 3, ...extra }}>{children}</div>
  );

  let inner: ReactNode;
  switch (spec.template) {
    case "split":
      inner = (
        <>
          <div style={{ position: "absolute", inset: 0, background: panel }} />
          <div style={{ position: "absolute", insetInline: 0, top: 0, height: "56%" }}><Bg /></div>
          <div style={{ position: "absolute", insetInline: 0, bottom: 0, height: "44%", padding: pad, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: flexAlign }}>
            <H1 size={headlineSize(headline, u) * 0.82} mb={18} />
            <Sub />
            <Cta />
          </div>
          <div style={{ position: "absolute", insetInline: 0, top: "56%", height: 10 * u, background: c.accent, zIndex: 2 }} />
        </>
      );
      break;
    case "quote-card":
      inner = (
        <>
          <Bg />
          {content(
            <>
              <span style={{ fontFamily: "Georgia,serif", fontSize: 320 * u, lineHeight: 0.6, color: c.accent, marginBottom: 20 * u }}>“</span>
              <H1 size={headlineSize(headline, u) * 0.78} mb={34} />
              <span style={{ width: 160 * u, height: 8 * u, background: c.accent, marginBottom: 34 * u, borderRadius: 8 * u }} />
              <Sub />
              <Cta />
            </>,
            "center",
          )}
        </>
      );
      break;
    case "offer-badge":
      inner = (
        <>
          <Bg />
          {hasPhoto && shade()}
          <Badge style={{ top: 150 * u, insetInlineEnd: 70 * u }} />
          {content(<><H1 /><Sub /><Cta /></>)}
        </>
      );
      break;
    case "minimal-bottom":
      inner = (
        <>
          <Bg />
          <div style={{ position: "absolute", insetInline: 0, bottom: 0, background: light ? `${panel}F2` : `${panel}F5`, padding: `${60 * u}px ${pad}px ${72 * u}px`, display: "flex", flexDirection: "column", alignItems: flexAlign, zIndex: 3 }}>
            <H1 size={headlineSize(headline, u) * 0.7} mb={14} />
            <Sub />
            <Cta />
          </div>
        </>
      );
      break;
    case "big-type":
      inner = (
        <>
          <Bg />
          {content(
            <>
              <H1 size={headlineSize(headline, u, true)} mb={40} />
              <span style={{ width: 220 * u, height: 14 * u, background: c.accent, marginBottom: 40 * u }} />
              <Sub />
              <Cta />
            </>,
            "center",
          )}
        </>
      );
      break;
    case "frame-photo":
      inner = (
        <>
          <div style={{ position: "absolute", inset: 0, background: c.bg }} />
          <Bg inset={70 * u} radius={st.radius * u} height={"62%"} />
          <div style={{ position: "absolute", insetInline: pad, bottom: 80 * u, display: "flex", flexDirection: "column", alignItems: flexAlign }}>
            <H1 color="#111111" size={headlineSize(headline, u) * 0.72} mb={12} />
            {spec.subhead ? <p style={{ margin: 0, marginBottom: 26 * u, fontFamily: body, fontSize: 40 * u, color: "#333", textAlign: alignText }}>{spec.subhead}</p> : null}
            <Cta />
          </div>
        </>
      );
      break;
    case "carousel-cover":
      inner = (
        <>
          <Bg />
          {hasPhoto && shade()}
          {content(<><H1 size={headlineSize(headline, u, true)} /><Sub /></>)}
          <div style={{ position: "absolute", bottom: 64 * u, insetInlineEnd: 64 * u, zIndex: 5, display: "flex", alignItems: "center", gap: 18 * u, fontFamily: heading, fontWeight: 800, fontSize: 40 * u, color: c.fg }}>
            <span>{spec.direction === "rtl" ? "اسحب" : "Swipe"}</span>
            <span style={{ width: 96 * u, height: 96 * u, borderRadius: "50%", background: c.accent, color: "#111", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 56 * u }}>{spec.direction === "rtl" ? "←" : "→"}</span>
          </div>
        </>
      );
      break;
    default:
      inner = (
        <>
          <Bg />
          {hasPhoto && shade()}
          {content(<><H1 /><Sub /><Cta /></>)}
        </>
      );
  }

  return (
    <div
      ref={ref}
      dir={spec.direction}
      style={{ position: "relative", width: W, height: H, overflow: "hidden", background: c.bg, color: c.fg, fontFamily: body, flexShrink: 0 }}
    >
      {inner}
      <Frame />
      {spec.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={spec.logoUrl} alt="" crossOrigin="anonymous" style={logoPos(spec, u)} />
      ) : null}
    </div>
  );
});

/** Wait for fonts + images, then rasterise the node 1:1. */
export async function exportDesign(node: HTMLElement, spec: DesignSpec): Promise<Blob> {
  const { toBlob } = await import("html-to-image");
  await Promise.all([spec.fonts.heading, spec.fonts.body].map((f) => document.fonts.load(`800 40px "${f}"`).catch(() => null)));
  await document.fonts.ready;
  await Promise.all(
    Array.from(node.querySelectorAll("img")).map((img) => (img.complete ? Promise.resolve() : new Promise<void>((r) => { img.onload = () => r(); img.onerror = () => r(); }))),
  );
  const blob = await toBlob(node, { width: spec.width, height: spec.height, pixelRatio: 1, cacheBust: true, style: { transform: "none" } });
  if (!blob) throw new Error("Could not render the design.");
  return blob;
}
