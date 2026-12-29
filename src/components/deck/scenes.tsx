// Cenas de slide inteiro: capa, abertura de parte, frase de destaque, citação,
// número, encerramento, foto em tela cheia e galeria. São as do modelo
// Original e a base do Estúdio, que troca as que têm desenho próprio do tipo.
import type { CSSProperties, ReactNode } from "react";
import { motion } from "framer-motion";
import { useImageInsight } from "@/lib/imageAnalysis";
import { rgba } from "@/lib/scene/color";
import { photoOf, photosOf, type SceneName } from "../../../supabase/functions/_shared/arrangement.ts";
import { toneOn, type Tone } from "../../../supabase/functions/_shared/palette.ts";
import { Aside, Body, Bullets, GalleryGrid, Photo, References, Source, useAccentTone } from "./blocks";
import { BigNumber, Enter, gap, T, Title, u, useDeck, useEnter } from "./kit";
import { useLook } from "./look";

/** Linha de apoio do título. */
export function Lead({ size = 36, order = 1, color, style }: { size?: number; order?: number; color?: string; style?: CSSProperties }) {
  const { c, p } = useDeck();
  if (!c.subtitle) return null;
  return <T size={size} order={order} role="subtitle" color={color ?? p.muted} style={{ lineHeight: 1.34, textWrap: "pretty", ...style }}>{c.subtitle}</T>;
}

/** Recado, fonte e referências, no fim do conteúdo: nenhuma cena esconde o que o slide tem. */
export function Foot({ order = 7, tone, center, columns = 2, style }: { order?: number; tone?: Tone; center?: boolean; columns?: 1 | 2; style?: CSSProperties }) {
  const { c } = useDeck();
  if (!c.aside && !c.source && !c.references?.length) return null;
  const align = center ? "center" as const : undefined;
  return (
    <div className="flex min-w-0 flex-col" style={{ gap: gap(18), alignSelf: "stretch", ...style }}>
      {(c.aside || c.source) && (
        <div className="flex flex-wrap items-end justify-between" style={{ columnGap: u(64), rowGap: gap(14) }}>
          {c.aside && <div className="min-w-0" style={{ flex: `1 1 ${u(560)}`, textAlign: align }}><Aside order={order} tone={tone} /></div>}
          {c.source && <div className="min-w-0" style={{ flex: c.aside ? `0 1 ${u(420)}` : center ? "1 1 100%" : undefined }}><Source order={order + 1} color={tone?.muted} align={align} /></div>}
        </div>
      )}
      <References order={order + 1} columns={columns} color={tone?.muted} />
    </div>
  );
}

/** Coluna de texto que preenche a altura e avisa quando não cabe. */
export function Column({ children, className = "", style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return <div data-box="" className={`relative flex h-full min-h-0 min-w-0 flex-col justify-center ${className}`} style={{ padding: `${u(84)} ${u(104)}`, gap: gap(30), ...style }}>{children}</div>;
}

// ── Capa ─────────────────────────────────────────────────────────────

function CoverWords({ size, lines = 4, tone, center, sub = 38 }: { size: number; lines?: number; tone?: Tone; center?: boolean; sub?: number }) {
  const { p, c } = useDeck();
  const { Eyebrow } = useLook();
  const align: CSSProperties = center ? { textAlign: "center", marginInline: "auto" } : {};
  return (
    <>
      <div style={center ? { display: "flex", justifyContent: "center" } : undefined}><Eyebrow /></div>
      <Title as="h1" size={size} lines={lines} color={tone?.ink ?? p.ink} style={align} />
      <Lead size={sub} color={tone?.muted} style={{ maxWidth: u(980), ...align }} />
      {!c.subtitle && <Body size={sub} order={1} color={tone?.muted ?? p.muted} style={{ maxWidth: u(980), ...align }} />}
    </>
  );
}

/** Lado sem foto da capa dividida: formas do tema no lugar da imagem. */
function ShapePanel({ style }: { style?: CSSProperties }) {
  const { p } = useDeck();
  const enter = useEnter();
  return (
    <motion.div aria-hidden {...enter(1, "decoration", "fade")} className="relative h-full overflow-hidden" style={{ background: `linear-gradient(135deg, ${p.accent}, ${p.accent2})`, ...style }}>
      <svg viewBox="0 0 600 600" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        {[250, 190, 130, 70].map((r, i) => <circle key={r} cx={420} cy={330} r={r} fill="none" stroke={p.onAccent} strokeOpacity={0.24 + i * 0.12} strokeWidth={3} />)}
        <circle cx={420} cy={330} r={18} fill={p.onAccent} />
      </svg>
    </motion.div>
  );
}

function Cover() {
  const { c, p } = useDeck();
  const photo = photoOf(c);
  const wide = (cols: string): CSSProperties => ({ gridTemplateColumns: cols });
  switch (c.cover_variant) {
    case "typographic-bold":
      return (
        <div className="grid h-full" style={wide(photo ? "66fr 34fr" : "1fr")}>
          <Column style={{ gap: gap(40) }}><CoverWords size={photo ? 132 : 176} lines={photo ? 5 : 4} /></Column>
          {photo && <Photo url={photo.image_url} radius={0} className="h-full" />}
        </div>
      );
    case "minimal-centered":
      return (
        <div className="grid h-full" style={{ gridTemplateRows: photo ? "46fr 54fr" : "1fr" }}>
          {photo && <Photo url={photo.image_url} radius={0} className="h-full" />}
          <Column style={{ padding: `${u(56)} ${u(220)}` }}><CoverWords size={photo ? 88 : 116} lines={3} center /></Column>
        </div>
      );
    case "asymmetric-grid":
      return (
        <div className="grid h-full" style={{ gridTemplateColumns: "33fr 67fr", gridTemplateRows: "68fr 32fr", gap: u(20), padding: u(40) }}>
          {photo ? <Photo url={photo.image_url} className="h-full" /> : <ShapePanel />}
          <Column style={{ gridColumn: 2, gridRow: "1 / span 2", padding: `${u(40)} ${u(72)}` }}><CoverWords size={118} lines={5} /></Column>
          <Enter aria-hidden order={2} role="decoration" kind="growX" style={{ background: p.accent2, transformOrigin: "left" }} />
        </div>
      );
    case "gradient-mesh":
      return (
        <div className="grid h-full items-center" style={wide(photo ? "60fr 40fr" : "1fr")}>
          <Column style={{ gap: gap(40) }}><CoverWords size={photo ? 112 : 148} lines={4} /></Column>
          {photo && <div style={{ paddingRight: u(96) }}><Photo url={photo.image_url} radius={400} style={{ aspectRatio: "1 / 1", width: "100%" }} /></div>}
        </div>
      );
    case "full-bleed-image":
      if (photo) return <PhotoWithBand url={photo.image_url}><CoverWords size={108} lines={3} tone={toneOn(p.bg, { ...p, muted: p.ink })} /></PhotoWithBand>;
  }
  // "split-hero", e a tela cheia quando a foto não veio.
  return (
    <div className="grid h-full" style={wide("54fr 46fr")}>
      <Column style={{ gap: gap(36) }}><CoverWords size={104} lines={5} /></Column>
      {photo
        ? <Photo url={photo.image_url} radius={0} className="h-full" />
        : <ShapePanel />}
    </div>
  );
}

/**
 * Foto na tela toda com o texto embaixo. No tema escuro o fundo sobe em
 * degradê, sempre quase sólido atrás do texto; no claro, uma névoa branca
 * apagaria a foto, então o texto ganha uma faixa sólida.
 */
export function PhotoWithBand({ url, children }: { url: string | null; children: ReactNode }) {
  const { p } = useDeck();
  const text: CSSProperties = { padding: `${u(56)} ${u(104)} ${u(72)}`, gap: gap(24), color: p.ink };
  if (!p.dark) {
    return (
      <div className="flex h-full flex-col">
        <Photo url={url} radius={0} className="min-h-0 flex-1" />
        <div className="flex flex-col" style={{ ...text, background: p.bg }}>{children}</div>
      </div>
    );
  }
  return (
    <div className="relative h-full">
      <Photo url={url} radius={0} style={{ position: "absolute", inset: 0 }} />
      <div className="absolute inset-x-0 bottom-0 flex flex-col" style={{ ...text, paddingTop: u(230), background: `linear-gradient(180deg, ${rgba(p.bg, 0)}, ${rgba(p.bg, 0.9)} ${u(215)}, ${rgba(p.bg, 0.97)})` }}>{children}</div>
    </div>
  );
}

// ── Abertura de parte e frase de destaque ────────────────────────────

function Section() {
  const { c, p, skin } = useDeck();
  const photo = photoOf(c);
  const accent = useAccentTone();
  const number = c.section ? String(c.section).padStart(2, "0") : null;
  if (c.layout_variant === "b") {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: photo ? "58fr 42fr" : "1fr", background: p.accent }}>
        <Column style={{ justifyContent: "space-between" }}>
          {number ? <T as="div" face="display" size={72} color={accent.ink} order={0} kind="fade">{number}</T> : <span />}
          <div className="flex flex-col" style={{ gap: gap(28) }}>
            <Title size={132} lines={4} color={accent.ink} order={1} />
            <Lead size={40} color={accent.ink} order={2} style={{ maxWidth: u(1100) }} />
            <Body size={34} color={accent.ink} order={3} style={{ maxWidth: u(1100) }} />
            <Foot order={4} tone={accent} />
          </div>
        </Column>
        {photo && <Photo url={photo.image_url} radius={0} className="h-full" />}
      </div>
    );
  }
  return (
    <div className="grid h-full" style={{ gridTemplateColumns: photo ? "62fr 38fr" : "1fr" }}>
      <Column style={{ gap: gap(26) }}>
        <div className="flex items-center" style={{ gap: u(64) }}>
          {number && <T as="div" face="display" size={photo ? 200 : 290} color={p.accentText} order={0} kind="pop" style={{ lineHeight: 0.9, letterSpacing: "-0.04em" }}>{number}</T>}
          <div className="flex min-w-0 flex-1 flex-col" style={{ gap: gap(24), borderLeft: number ? `${u(skin.stroke)} solid ${p.line}` : undefined, paddingLeft: number ? u(64) : 0 }}>
            <Title size={104} lines={5} color={p.ink} order={1} />
            <Lead size={38} order={2} />
            <Body size={34} order={3} />
            <Foot order={4} />
          </div>
        </div>
      </Column>
      {photo && <Photo url={photo.image_url} radius={0} className="h-full" />}
    </div>
  );
}

function Statement() {
  const { c, p } = useDeck();
  const photo = photoOf(c);
  const { Eyebrow } = useLook();
  const left = c.layout_variant === "b" || !!photo;
  return (
    <div className="grid h-full" style={{ gridTemplateColumns: photo ? "62fr 38fr" : "1fr" }}>
      <Column style={left ? { gap: gap(36) } : { padding: `${u(96)} ${u(200)}`, gap: gap(36), textAlign: "center" }}>
        {!left && <div className="flex justify-center"><Eyebrow /></div>}
        <div className="flex items-stretch" style={{ gap: u(52) }}>
          {left && <Enter aria-hidden order={0} role="accent-line" kind="growY" style={{ width: u(14), background: p.accent, transformOrigin: "top", flexShrink: 0 }} />}
          <div className="min-w-0 flex-1"><Title size={photo ? 98 : 122} lines={5} order={1} /></div>
        </div>
        <Lead size={40} order={2} style={left ? { maxWidth: u(1200), marginLeft: u(66) } : undefined} />
        <Body size={36} order={3} style={left ? { maxWidth: u(1200), marginLeft: u(66) } : undefined} />
        <Foot order={4} center={!left} style={left ? { marginLeft: u(66) } : undefined} />
      </Column>
      {photo && <Photo url={photo.image_url} radius={0} className="h-full" />}
    </div>
  );
}

// ── Citação e número ─────────────────────────────────────────────────

/** Aspas desenhadas: a do teclado muda de forma em cada fonte. */
export function QuoteMark({ size, color, order = 0 }: { size: number; color: string; order?: number }) {
  const enter = useEnter();
  return (
    <motion.svg aria-hidden viewBox="0 0 48 36" {...enter(order, "mark", "pop")} style={{ width: u(size), height: u(size * 0.75), display: "block", flexShrink: 0 }}>
      <path d="M0 36V20C0 8 7 1 19 0v7c-6 1-9 5-9 11h9v18ZM29 36V20C29 8 36 1 48 0v7c-6 1-9 5-9 11h9v18Z" fill={color} />
    </motion.svg>
  );
}

function Quote() {
  const { c, p, skin } = useDeck();
  const photo = photoOf(c);
  const accent = useAccentTone();
  const length = (c.quote_text ?? "").length;
  const kicker = c.headline && c.headline !== c.quote_text
    ? <T as="div" size={32} weight={600} order={0} role="kicker" kind="fade" color={p.accentText}>{c.headline}</T> : null;
  const text = (size: number, align: "left" | "center") => (
    <T as="blockquote" face="display" size={length > 180 ? size * 0.78 : length > 100 ? size * 0.9 : size} order={1} role="quote" style={{ lineHeight: 1.24, textAlign: align, textWrap: "balance", letterSpacing: "-0.01em", fontStyle: skin.quoteStyle, fontWeight: skin.quoteWeight ?? skin.strong }}>{c.quote_text}</T>
  );
  if (c.layout_variant === "b" || photo) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "34fr 66fr" }}>
        {photo ? <Photo url={photo.image_url} radius={0} className="h-full" /> : <Enter order={0} role="card" kind="slide" className="flex items-center justify-center" style={{ background: accent.bg }}><QuoteMark size={260} color={accent.ink} /></Enter>}
        <Column style={{ gap: gap(44) }}>
          {photo && <QuoteMark size={96} color={p.accent} />}
          {kicker}
          {text(74, "left")}
          {c.quote_author && <T as="div" size={34} color={p.muted} order={2} role="author" weight={600}>{c.quote_author}</T>}
          <Body size={32} order={3} color={p.muted} />
          <Foot order={4} />
        </Column>
      </div>
    );
  }
  return (
    <Column className="items-center" style={{ padding: `${u(84)} ${u(210)}`, gap: gap(44) }}>
      <QuoteMark size={130} color={p.accent} />
      {kicker}
      {text(80, "center")}
      {c.quote_author && (
        <Enter order={2} role="author" className="flex items-center" style={{ gap: u(26) }}>
          <span aria-hidden style={{ width: u(64), height: u(3), background: p.accent }} />
          <T as="span" size={32} color={p.muted} weight={600}>{c.quote_author}</T>
          <span aria-hidden style={{ width: u(64), height: u(3), background: p.accent }} />
        </Enter>
      )}
      <Body size={32} order={3} color={p.muted} style={{ textAlign: "center", maxWidth: u(1200) }} />
      <Foot order={4} center />
    </Column>
  );
}

function Stat() {
  const { c, p } = useDeck();
  const photo = photoOf(c);
  const label = c.stat_label || c.headline;
  const title = c.stat_label && c.headline && c.headline !== c.stat_label ? c.headline : null;
  const extra = (align: "left" | "center") => (
    <>
      <T size={46} order={2} role="label" weight={600} style={{ lineHeight: 1.26, textAlign: align, textWrap: "balance" }}>{label}</T>
      {c.subtitle && <Lead size={34} order={3} style={{ textAlign: align }} />}
      <Body size={34} order={4} color={p.muted} style={{ textAlign: align }} />
      {!!c.bullets?.length && <div style={{ textAlign: "left" }}><Bullets items={c.bullets} order={4} size={34} /></div>}
      <Foot order={6} center={align === "center"} columns={1} />
    </>
  );
  if (c.layout_variant === "b" || photo) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: photo ? "58fr 42fr" : "1fr" }}>
        <Column style={{ gap: gap(30) }}>
          {title && <Title size={60} lines={2} order={0} />}
          <div className={photo ? "flex flex-col" : "grid items-center"} style={{ gap: photo ? gap(24) : u(80), gridTemplateColumns: photo ? undefined : "minmax(0, 1.15fr) minmax(0, 1fr)" }}>
            <BigNumber value={c.stat_value!} size={photo ? 230 : 280} />
            <div className="flex min-w-0 flex-col" style={{ gap: gap(20), borderLeft: photo ? undefined : `${u(4)} solid ${p.line}`, paddingLeft: photo ? 0 : u(56) }}>{extra("left")}</div>
          </div>
        </Column>
        {photo && <Photo url={photo.image_url} radius={0} className="h-full" />}
      </div>
    );
  }
  return (
    <Column className="items-center" style={{ padding: `${u(80)} ${u(220)}`, gap: gap(26), textAlign: "center" }}>
      {title && <Title size={56} lines={2} order={0} />}
      <BigNumber value={c.stat_value!} size={340} style={{ width: "100%" }} />
      {extra("center")}
    </Column>
  );
}

// ── Encerramento ─────────────────────────────────────────────────────

function Closing() {
  const { c, p } = useDeck();
  const photo = photoOf(c);
  const accent = useAccentTone();
  const { Eyebrow } = useLook();
  const points = c.bullets ?? [];
  if (c.layout_variant === "b" || photo) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "44fr 56fr" }}>
        {photo
          ? <Photo url={photo.image_url} radius={0} className="h-full" />
          : (
            <Enter data-box="" order={0} role="card" kind="slide" className="flex min-h-0 flex-col justify-center" style={{ background: accent.bg, padding: `${u(84)} ${u(80)}`, gap: gap(28) }}>
              <Title size={96} lines={5} color={accent.ink} order={1} />
              <Lead size={34} color={accent.ink} order={2} />
            </Enter>
          )}
        <Column style={{ gap: gap(34) }}>
          {photo && <><Eyebrow /><Title size={84} lines={4} order={1} /><Lead order={2} /></>}
          <Body order={3} />
          {points.length > 0 && <Bullets items={points} order={3} />}
          <Foot order={5} columns={1} />
        </Column>
      </div>
    );
  }
  return (
    <Column className="items-center" style={{ padding: `${u(80)} ${u(190)}`, gap: gap(32), textAlign: "center" }}>
      <Eyebrow />
      <Title size={112} lines={3} />
      <Lead size={40} />
      <Body order={2} />
      {points.length > 0 && <div style={{ textAlign: "left" }}><Bullets items={points} order={3} /></div>}
      <Foot order={5} center={!c.references?.length} style={c.references?.length ? { textAlign: "left", marginTop: gap(16) } : undefined} />
    </Column>
  );
}

// ── Foto em tela cheia e galeria ─────────────────────────────────────

const ANCHORS: Record<string, CSSProperties> = {
  "top-left": { top: 0, left: 0 }, "top-right": { top: 0, right: 0 }, "bottom-left": { bottom: 0, left: 0 }, "bottom-right": { bottom: 0, right: 0 }, center: { bottom: 0, left: 0 },
};

function FullImage() {
  const { c, p, skin } = useDeck();
  const photo = photoOf(c)!;
  const insight = useImageInsight(photo.image_url);
  const { Eyebrow } = useLook();
  const words = (
    <>
      <Eyebrow />
      <Title size={76} lines={3} />
      <Lead size={34} color={p.ink} />
      <Body size={32} order={2} />
      {!!c.bullets?.length && <Bullets items={c.bullets} size={32} order={3} />}
      <Foot order={4} columns={1} />
    </>
  );
  if (c.layout_variant === "b") return <PhotoWithBand url={photo.image_url}>{words}</PhotoWithBand>;
  return (
    <div className="relative h-full">
      <Photo url={photo.image_url} radius={0} style={{ position: "absolute", inset: 0 }} />
      <Enter data-box="" order={1} role="card" className="absolute flex flex-col justify-center" style={{ ...ANCHORS[insight?.safeAnchor ?? "bottom-left"], margin: u(72), maxHeight: `calc(100% - ${u(144)})`, width: "44%", background: p.bg, borderRadius: u(skin.radius), padding: `${u(52)} ${u(60)}`, gap: gap(22) }}>{words}</Enter>
    </div>
  );
}

function Gallery() {
  const { c } = useDeck();
  const { Frame, Eyebrow } = useLook();
  const row = c.layout_variant === "b";
  return (
    <Frame
      place={row ? "under" : "beside"} fill
      head={<div className="flex flex-col" style={{ gap: gap(22) }}><Eyebrow /><Title size={row ? 64 : 78} lines={row ? 2 : 5} /><Lead /><Body size={32} order={2} />{!!c.bullets?.length && <Bullets items={c.bullets} size={32} order={2} />}</div>}
      main={<GalleryGrid photos={photosOf(c)} row={row} order={2} />}
      foot={<Foot />}
    />
  );
}

export const BASE_SCENES: Record<SceneName, () => JSX.Element> = {
  cover: Cover, section: Section, statement: Statement, quote: Quote, stat: Stat, closing: Closing, "full-image": FullImage, gallery: Gallery,
};
