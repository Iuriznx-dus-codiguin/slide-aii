// Cenas de slide inteiro: capa, abertura de parte, frase de destaque, citação,
// número, encerramento, foto em tela cheia e galeria. São as do modelo
// Original e a base do Estúdio, que troca as que têm desenho próprio do tipo.
import type { CSSProperties, ReactNode } from "react";
import { motion } from "framer-motion";
import { useImageInsight } from "@/lib/imageAnalysis";
import { rgba } from "@/lib/scene/color";
import { photoOf, photosOf, type SceneName } from "../../../supabase/functions/_shared/arrangement.ts";
import { GalleryGrid, Photo } from "./blocks";
import { BigNumber, Block, Enter, gap, Ground, T, Title, u, useDeck, useSlot } from "./kit";
import { useLook } from "./look";
import { ClosingBody, ClosingHead, Column, QuoteMark, QuoteWords, statTitle, StatWords, Words } from "./words";

const columns = (cols: string): CSSProperties => ({ gridTemplateColumns: cols });

// ── Capa ─────────────────────────────────────────────────────────────

/** Lado sem foto da capa dividida: formas do tema no lugar da imagem. */
function ShapePanel() {
  const { p } = useDeck();
  const { place } = useSlot("photo");
  return (
    <motion.div aria-hidden data-slot="photo" className="relative h-full overflow-hidden" {...place(1, "decoration", "fade", { background: `linear-gradient(135deg, ${p.accent}, ${p.accent2})` })}>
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
  const words = (size: number, lines: number) => <Words cover size={size} lines={lines} width={980} />;
  switch (c.cover_variant) {
    case "typographic-bold":
      return (
        <div className="grid h-full" style={columns(photo ? "66fr 34fr" : "1fr")}>
          <Column style={{ gap: gap(40) }}>{words(photo ? 132 : 176, photo ? 5 : 4)}</Column>
          {photo && <Photo url={photo.image_url} radius={0} className="h-full" />}
        </div>
      );
    case "minimal-centered":
      return (
        <div className="grid h-full" style={{ gridTemplateRows: photo ? "46fr 54fr" : "1fr" }}>
          {photo && <Photo url={photo.image_url} radius={0} className="h-full" />}
          <Column className="items-center" style={{ padding: `${u(56)} ${u(220)}`, textAlign: "center" }}>{words(photo ? 88 : 116, 3)}</Column>
        </div>
      );
    case "asymmetric-grid":
      return (
        <div className="grid h-full" style={{ gridTemplateColumns: "33fr 67fr", gridTemplateRows: "68fr 32fr", gap: u(20), padding: u(40) }}>
          {photo ? <Photo url={photo.image_url} className="h-full" /> : <ShapePanel />}
          <Column style={{ gridColumn: 2, gridRow: "1 / span 2", padding: `${u(40)} ${u(72)}` }}>{words(118, 5)}</Column>
          <Enter aria-hidden order={2} role="decoration" kind="growX" style={{ background: p.accent2, transformOrigin: "left" }} />
        </div>
      );
    case "gradient-mesh":
      return (
        <div className="grid h-full items-center" style={columns(photo ? "60fr 40fr" : "1fr")}>
          <Column style={{ gap: gap(40) }}>{words(photo ? 112 : 148, 4)}</Column>
          {photo && <div style={{ paddingRight: u(96) }}><Photo url={photo.image_url} radius={400} style={{ aspectRatio: "1 / 1", width: "100%" }} /></div>}
        </div>
      );
    case "full-bleed-image":
      if (photo) return <PhotoWithBand url={photo.image_url}>{words(108, 3)}</PhotoWithBand>;
  }
  // "split-hero", e a tela cheia quando a foto não veio.
  return (
    <div className="grid h-full" style={columns("54fr 46fr")}>
      <Column style={{ gap: gap(36) }}>{words(104, 5)}</Column>
      {photo ? <Photo url={photo.image_url} radius={0} className="h-full" /> : <ShapePanel />}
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
  const text: CSSProperties = { padding: `${u(56)} ${u(104)} ${u(72)}`, gap: gap(24) };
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

/** Número da parte com dois dígitos, quando há mais de uma. */
export const partNumber = (c: { section?: number }) => (c.section ? String(c.section).padStart(2, "0") : null);

function Section() {
  const { c, p, skin } = useDeck();
  const photo = photoOf(c);
  const number = partNumber(c);
  if (c.layout_variant === "b") {
    return (
      <div className="grid h-full" style={columns(photo ? "58fr 42fr" : "1fr")}>
        <Column fill={p.accent} style={{ justifyContent: "space-between" }}>
          {number ? <T as="div" face="display" size={72} order={0} kind="fade">{number}</T> : <span />}
          <div className="flex flex-col" style={{ gap: gap(28) }}><Words size={132} order={1} lead={40} body={34} width={1100} eyebrow={false} /></div>
        </Column>
        {photo && <Photo url={photo.image_url} radius={0} className="h-full" />}
      </div>
    );
  }
  return (
    <div className="grid h-full" style={columns(photo ? "62fr 38fr" : "1fr")}>
      <Column>
        <div className="flex items-center" style={{ gap: u(64) }}>
          {number && <T as="div" face="display" size={photo ? 200 : 290} color={p.accentText} order={0} kind="pop" style={{ lineHeight: 0.9, letterSpacing: "-0.04em" }}>{number}</T>}
          <div className="flex min-w-0 flex-1 flex-col" style={{ gap: gap(24), borderLeft: number ? `${u(skin.stroke)} solid ${p.line}` : undefined, paddingLeft: number ? u(64) : 0 }}>
            <Words size={104} lines={5} order={1} body={34} eyebrow={false} color={p.ink} />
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
  const left = c.layout_variant === "b" || !!photo;
  if (!left) return <Column className="items-center" style={{ padding: `${u(96)} ${u(200)}`, gap: gap(36), textAlign: "center" }}><Words size={122} lines={5} order={1} lead={40} body={36} /></Column>;
  return (
    <div className="grid h-full" style={columns(photo ? "62fr 38fr" : "1fr")}>
      <Column>
        <div className="flex items-stretch" style={{ gap: u(52) }}>
          <Enter aria-hidden order={0} role="accent-line" kind="growY" style={{ width: u(14), background: p.accent, transformOrigin: "top", flexShrink: 0 }} />
          <div className="flex min-w-0 flex-1 flex-col" style={{ gap: gap(36) }}><Words size={photo ? 98 : 122} lines={5} order={1} lead={40} body={36} width={1200} eyebrow={false} /></div>
        </div>
      </Column>
      {photo && <Photo url={photo.image_url} radius={0} className="h-full" />}
    </div>
  );
}

// ── Citação e número ─────────────────────────────────────────────────

function Quote() {
  const { c, p } = useDeck();
  const photo = photoOf(c);
  if (c.layout_variant === "b" || photo) {
    return (
      <div className="grid h-full" style={columns("34fr 66fr")}>
        {photo
          ? <Photo url={photo.image_url} radius={0} className="h-full" />
          : <Ground fill={p.accent} order={0} kind="slide" className="flex items-center justify-center"><QuoteMark size={260} color={p.onAccent} /></Ground>}
        <Column style={{ gap: gap(44) }}>
          {photo && <QuoteMark size={96} color={p.accent} />}
          <QuoteWords size={74} />
        </Column>
      </div>
    );
  }
  const rule = <span aria-hidden style={{ width: u(64), height: u(3), background: p.accent }} />;
  return (
    <Column className="items-center" style={{ padding: `${u(84)} ${u(210)}`, gap: gap(44), textAlign: "center" }}>
      <QuoteMark size={130} color={p.accent} />
      <QuoteWords size={80} author={(name) => <Enter order={2} role="author" className="flex items-center" style={{ gap: u(26) }}>{rule}{name}{rule}</Enter>} />
    </Column>
  );
}

function Stat() {
  const { c, p } = useDeck();
  const photo = photoOf(c);
  const title = statTitle(c);
  if (c.layout_variant === "b" || photo) {
    return (
      <div className="grid h-full" style={columns(photo ? "58fr 42fr" : "1fr")}>
        <Column>
          {title && <Title size={60} lines={2} order={0} />}
          <div className={photo ? "flex flex-col" : "grid items-center"} style={{ gap: photo ? gap(24) : u(80), gridTemplateColumns: photo ? undefined : "minmax(0, 1.15fr) minmax(0, 1fr)" }}>
            <BigNumber value={c.stat_value!} size={photo ? 230 : 280} />
            <div className="flex min-w-0 flex-col" style={{ gap: gap(20), borderLeft: photo ? undefined : `${u(4)} solid ${p.line}`, paddingLeft: photo ? 0 : u(56) }}><StatWords /></div>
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
      <StatWords />
    </Column>
  );
}

// ── Encerramento ─────────────────────────────────────────────────────

function Closing() {
  const { c, p } = useDeck();
  const photo = photoOf(c);
  if (photo) {
    return (
      <div className="grid h-full" style={columns("44fr 56fr")}>
        <Photo url={photo.image_url} radius={0} className="h-full" />
        <Column style={{ gap: gap(34) }}><Words size={84} order={1} lead={36} foot={{ columns: 1 }} /></Column>
      </div>
    );
  }
  if (c.layout_variant === "b") {
    return (
      <div className="grid h-full" style={columns("44fr 56fr")}>
        <Column fill={p.accent} kind="slide" style={{ padding: `${u(84)} ${u(80)}`, gap: gap(28) }}><ClosingHead size={96} lead={34} /></Column>
        <Column style={{ gap: gap(34) }}><ClosingBody /></Column>
      </div>
    );
  }
  const references = !!c.references?.length;
  return (
    <Column className="items-center" style={{ padding: `${u(80)} ${u(190)}`, gap: gap(32), textAlign: "center" }}>
      <Words size={112} lines={3} lead={40} foot={{ style: references ? { textAlign: "left", marginTop: gap(16) } : undefined }} />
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
  const words = <Words size={76} lines={3} lead={34} body={32} list={32} foot={{ columns: 1 }} />;
  if (c.layout_variant === "b") return <PhotoWithBand url={photo.image_url}>{words}</PhotoWithBand>;
  return (
    <div className="relative h-full">
      <Photo url={photo.image_url} radius={0} style={{ position: "absolute", inset: 0 }} />
      <Block slot="panel" data-box="" order={1} role="card" className="absolute flex flex-col justify-center" style={{ ...ANCHORS[insight?.safeAnchor ?? "bottom-left"], margin: u(72), maxHeight: `calc(100% - ${u(144)})`, width: "44%", background: p.bg, borderRadius: u(skin.radius), padding: `${u(52)} ${u(60)}`, gap: gap(22) }}>{words}</Block>
    </div>
  );
}

function Gallery() {
  const { c } = useDeck();
  const { Frame } = useLook();
  const row = c.layout_variant === "b";
  return (
    <Frame
      place={row ? "under" : "beside"} fill flush
      head={<div className="flex flex-col" style={{ gap: gap(22) }}><Words size={row ? 64 : 78} lines={row ? 2 : 5} lead={36} body={32} list={32} foot={false} /></div>}
      main={<GalleryGrid photos={photosOf(c)} row={row} order={2} />}
    />
  );
}

export const BASE_SCENES: Record<SceneName, () => JSX.Element> = {
  cover: Cover, section: Section, statement: Statement, quote: Quote, stat: Stat, closing: Closing, "full-image": FullImage, gallery: Gallery,
};
