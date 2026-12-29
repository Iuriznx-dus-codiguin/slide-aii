// Blocos de conteúdo dos slides com marca: foto, listas, cartões, indicadores,
// galeria, recado lateral e fonte. Servem aos dois modelos; a aparência vem da
// `skin` do modelo.
import type { CSSProperties, ReactNode } from "react";
import { motion } from "framer-motion";
import { sceneIcon } from "@/components/scene/sceneIcons";
import { useImageInsight, type ImageInsight } from "@/lib/imageAnalysis";
import { anchorLayoutId } from "@/lib/morphing";
import { identityOf } from "../../../supabase/functions/_shared/typeIdentity.ts";
import type { CardItem, GalleryPhoto, Metric } from "../../../supabase/functions/_shared/deckFields.ts";
import { toneOn, type Tone } from "../../../supabase/functions/_shared/palette.ts";
import { bodySize, Count, Enter, fs, gap, T, u, useDeck, useEnter, volumeOf, type DeckContent } from "./kit";

// ── Foto ─────────────────────────────────────────────────────────────

/** A foto do slide: pronta, a caminho (o lugar fica reservado) ou nenhuma. */
export function photoOf(c: DeckContent): { url: string | null } | null {
  if (c.image_url) return { url: c.image_url };
  return c.asset?.status === "pending" ? { url: null } : null;
}

/** Ponto da foto que não pode sair do quadro: onde há mais detalhe. */
function focusOf(insight: ImageInsight | null): string {
  if (!insight) return "50% 50%";
  let x = 0, y = 0, total = 0;
  insight.zones.forEach((z, i) => {
    const weight = (1 - z.uniformity) ** 2 + 0.001;
    x += (i % 3) * 50 * weight; y += Math.floor(i / 3) * 50 * weight; total += weight;
  });
  return `${Math.round(x / total)}% ${Math.round(y / total)}%`;
}

interface PhotoProps {
  url: string | null;
  alt?: string;
  order?: number;
  radius?: number;
  /** Foto principal do slide: viaja para o próximo no modo dinâmico. */
  hero?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

export function Photo({ url, alt = "", order = 1, radius, hero = true, className = "", style, children }: PhotoProps) {
  const { p, skin, still, dynamic } = useDeck();
  const enter = useEnter();
  const insight = useImageInsight(url);
  const active = hero && dynamic && !still;
  return (
    <motion.div
      layoutId={anchorLayoutId("hero-media", active)}
      className={`relative overflow-hidden ${className}`}
      {...enter(order, "image", "fade")}
      style={{ borderRadius: u(radius ?? skin.photoRadius), background: `linear-gradient(135deg, ${p.accent}, ${p.accent2})`, ...skin.photoStyle, ...style }}
    >
      {url && (
        <motion.img
          src={url} alt={alt} draggable={false}
          className="absolute inset-0 h-full w-full"
          style={{ objectFit: "cover", objectPosition: focusOf(insight) }}
          {...(still ? {} : { initial: { scale: 1.06 }, animate: { scale: 1 }, transition: { duration: 7, ease: "easeOut" as const } })}
        />
      )}
      {children}
    </motion.div>
  );
}

// ── Listas e texto corrido ───────────────────────────────────────────

/** "Termo: explicação" → rótulo e detalhe; frase comum fica inteira. */
export function splitBullet(text: string): CardItem {
  const m = text.match(/^([^:.?!]{2,44}):\s+(\S.*)$/s);
  return m ? { label: m[1], detail: m[2] } : { label: text };
}

export function Marker({ size, color }: { size: number; color: string }) {
  const { skin } = useDeck();
  const box: CSSProperties = { flexShrink: 0, background: color, width: u(size * 0.34), height: u(size * 0.34), marginTop: fs(size * 0.52, 14) };
  switch (skin.marker) {
    case "diamond": return <span aria-hidden style={{ ...box, borderRadius: u(3), transform: "rotate(45deg)" }} />;
    case "dot": return <span aria-hidden style={{ ...box, borderRadius: "50%" }} />;
    case "dash": return <span aria-hidden style={{ ...box, width: u(size * 0.7), height: u(3), marginTop: fs(size * 0.68, 18) }} />;
    case "square": return <span aria-hidden style={box} />;
    case "arrow":
    case "check":
      return (
        <svg aria-hidden viewBox="0 0 20 20" style={{ flexShrink: 0, width: u(size * 0.72), height: u(size * 0.72), marginTop: fs(size * 0.34, 9) }}>
          <path d={skin.marker === "arrow" ? "M3 10h13M11 4.5 16.5 10 11 15.5" : "M3 10.5 8 15.5 17 5.5"} fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

interface BulletsProps {
  items: string[];
  columns?: 1 | 2;
  order?: number;
  size?: number;
  /** Cores quando a lista está sobre um bloco preenchido. */
  tone?: Tone;
  numbered?: boolean;
}

export function Bullets({ items, columns = 1, order = 2, size, tone, numbered }: BulletsProps) {
  const { c, p, skin } = useDeck();
  const enter = useEnter();
  const px = size ?? bodySize(volumeOf(c)) - (columns === 2 ? 3 : 0);
  const ink = tone?.ink ?? p.ink;
  const accent = tone?.accent ?? p.accentText;
  return (
    <ul
      className="m-0 grid list-none p-0"
      style={{
        columnGap: u(72), rowGap: gap(items.length <= 3 ? px * 0.8 : px * 0.55), color: ink,
        ...(columns === 2 ? { gridTemplateColumns: "1fr 1fr", gridAutoFlow: "column", gridTemplateRows: `repeat(${Math.ceil(items.length / 2)}, auto)` } : {}),
      }}
    >
      {items.map((text, i) => {
        const { label, detail } = splitBullet(text);
        return (
          <motion.li key={i} data-t="" {...enter(order + i, "bullet")} className="flex items-start" style={{ gap: u(px * 0.62), fontSize: fs(px), lineHeight: 1.36 }}>
            {numbered
              ? <span aria-hidden style={{ fontFamily: skin.display, fontWeight: skin.strong, color: accent, minWidth: "1.1em" }}>{i + 1}</span>
              : <Marker size={px} color={tone?.accent ?? p.accent} />}
            <span className="min-w-0">{detail ? <><strong style={{ fontWeight: 700 }}>{label}:</strong> {detail}</> : label}</span>
          </motion.li>
        );
      })}
    </ul>
  );
}

/** Primeira frase e o resto, quando ela é curta o bastante para abrir o texto em destaque. */
export function openingOf(text = ""): [string, string] | null {
  const m = text.trim().match(/^(.{24,130}?[.!?])\s+(\S.{40,})$/s);
  return m ? [m[1], m[2]] : null;
}

/** Texto corrido do slide. */
export function Body({ order = 2, size, color, className, style }: { order?: number; size?: number; color?: string; className?: string; style?: CSSProperties }) {
  const { c, p } = useDeck();
  if (!c.body_text) return null;
  const px = size ?? bodySize(volumeOf(c));
  return <T size={px} order={order} color={color ?? p.ink} className={className} style={{ lineHeight: 1.46, textWrap: "pretty", ...style }}>{c.body_text}</T>;
}

// ── Cartões ──────────────────────────────────────────────────────────

/** Corpo do texto conforme o maior item e a largura que cada um tem. */
export function textScale(items: { label: string; detail?: string }[], columns: number): [label: number, detail: number] {
  const load = Math.max(...items.map((i) => i.label.length * 1.4 + (i.detail?.length ?? 0))) * columns;
  return load <= 100 ? [56, 38] : load <= 260 ? [46, 33] : load <= 470 ? [39, 30] : [34, 28];
}

/** Linha de cartões com altura mínima que nunca corta um texto maior. */
export const atLeast = (px: number) => `minmax(max-content, ${u(px)})`;

interface CardProps { item: CardItem; i: number; order: number; number?: number; size: [number, number]; flat?: boolean; style?: CSSProperties }

/** Cartão: sinal em cima e texto embaixo; `flat` põe o sinal ao lado. */
export function Card({ item, i, order, number, size, flat, style }: CardProps) {
  const { skin } = useDeck();
  const tone = skin.card(i);
  const Icon = sceneIcon(item.icon);
  const [label, detail] = size;
  const mark = Icon ? <Icon aria-hidden color={tone.accent} strokeWidth={1.7} style={{ width: u(label * 1.5), height: u(label * 1.5), flexShrink: 0 }} />
    : number !== undefined ? <span aria-hidden style={{ fontFamily: skin.display, fontWeight: skin.strong, fontSize: fs(label * 1.35 * (skin.title.scale ?? 1)), lineHeight: 1, color: tone.accent }}>{number}</span> : null;
  return (
    <Enter
      order={order} role="card" className={`flex min-w-0 ${flat ? "items-center" : "flex-col justify-between"}`}
      style={{ background: tone.bg, color: tone.ink, borderRadius: u(skin.radius), padding: `${u(36)} ${u(40)}`, gap: flat ? u(36) : gap(30), ...skin.cardStyle, ...style }}
    >
      {mark}
      <div className="flex min-w-0 flex-col" style={{ gap: gap(12) }}>
        <T as="h3" face="display" size={label} color={tone.ink} style={{ lineHeight: 1.16 }}>{item.label}</T>
        {item.detail && <T size={detail} color={tone.muted} style={{ lineHeight: 1.36 }}>{item.detail}</T>}
      </div>
    </Enter>
  );
}

export function CardGrid({ items, columns, order = 2, numbered }: { items: CardItem[]; columns: number; order?: number; numbered?: boolean }) {
  const size = textScale(items, columns);
  const rows = Math.ceil(items.length / columns);
  const flat = columns === 1;
  return (
    <div
      data-box="" className="grid h-full min-h-0 w-full"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gridAutoRows: flat ? "minmax(auto, 1fr)" : atLeast(rows > 1 ? 270 : 400), alignContent: flat ? undefined : "center", gap: u(26) }}
    >
      {items.map((item, i) => (
        <Card key={i} item={item} i={i} order={order + i} size={size} flat={flat} number={numbered && !item.icon ? i + 1 : undefined} />
      ))}
    </div>
  );
}

/** Indicadores: número grande e rótulo. Com `feature`, o primeiro domina. */
export function MetricGrid({ items, feature, order = 2 }: { items: Metric[]; feature?: boolean; order?: number }) {
  const { skin } = useDeck();
  const rest = Math.max(1, items.length - 1);
  // Todos os números no mesmo corpo, o maior que o valor mais longo permite.
  const longest = Math.max(...items.map((m) => m.value.length));
  const size = (lead: boolean) => Math.min(lead ? 200 : 132, (lead ? 800 : feature ? 620 : 1560 / items.length - 80) / (Math.max(2, lead ? items[0].value.length : longest) * 0.62));
  return (
    <div
      data-box="" className="grid h-full min-h-0 w-full"
      style={feature
        ? { gridTemplateColumns: "minmax(0, 1.25fr) minmax(0, 1fr)", gridTemplateRows: `repeat(${rest}, minmax(auto, 1fr))`, gap: u(26) }
        : { gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`, gridAutoRows: atLeast(400), alignContent: "center", gap: u(26) }}
    >
      {items.map((m, i) => {
        const tone = skin.card(i);
        const lead = feature && i === 0;
        return (
          <Enter
            key={i} order={order + i} role="stat" className="flex min-w-0 flex-col justify-center"
            style={{ background: tone.bg, color: tone.ink, borderRadius: u(skin.radius), padding: `${u(lead ? 56 : 34)} ${u(lead ? 56 : 40)}`, gap: gap(lead ? 22 : 14), gridRow: lead ? `span ${rest}` : undefined, ...skin.cardStyle }}
          >
            <span data-t="" data-title="1" className="block" style={{ fontFamily: skin.display, fontWeight: skin.strong, fontSize: `calc(${u(size(lead) * (skin.title.scale ?? 1))} * var(--title, 1) * var(--fit, 1))`, lineHeight: 1.05, letterSpacing: "-0.02em", whiteSpace: "nowrap", color: tone.ink }}>
              <Count value={m.value} order={order + i} />
            </span>
            <T size={lead ? 42 : 35} color={tone.muted} style={{ lineHeight: 1.3 }}>{m.label}</T>
          </Enter>
        );
      })}
    </div>
  );
}

// ── Galeria ──────────────────────────────────────────────────────────

/** Fotos que existem ou estão a caminho; a que falhou não deixa buraco. */
export const galleryOf = (c: DeckContent): GalleryPhoto[] => (c.gallery ?? []).filter((g) => g.image_url || g.asset?.status === "pending");

export function GalleryGrid({ photos, row, order = 1, space = 20 }: { photos: GalleryPhoto[]; row?: boolean; order?: number; space?: number }) {
  const { p, skin } = useDeck();
  const n = photos.length;
  const mosaic = !row && n >= 3;
  return (
    <div
      className="grid h-full min-h-0 w-full"
      style={{
        gap: u(space),
        gridTemplateColumns: mosaic ? "minmax(0, 1.6fr) minmax(0, 1fr)" : `repeat(${n}, minmax(0, 1fr))`,
        gridTemplateRows: mosaic ? `repeat(${n - 1}, minmax(0, 1fr))` : "minmax(0, 1fr)",
      }}
    >
      {photos.map((g, i) => (
        <Photo key={i} url={g.image_url} alt={g.caption} order={order + i} hero={i === 0} style={mosaic && i === 0 ? { gridRow: `span ${n - 1}` } : undefined}>
          {g.caption && (
            <T as="div" size={mosaic && i === 0 ? 32 : 27} weight={600} className="absolute bottom-0 left-0" style={{ background: p.bg, color: p.ink, padding: `${u(12)} ${u(22)}`, borderTopRightRadius: u(skin.photoRadius), maxWidth: "92%", lineHeight: 1.25 }}>{g.caption}</T>
          )}
        </Photo>
      ))}
    </div>
  );
}

// ── Recado, fonte e referências ──────────────────────────────────────

/** Rótulo do recado lateral deste tipo de apresentação. */
export function useAsideLabel(): string {
  return identityOf(useDeck().mark.identity).aside;
}

export function Aside({ order = 6, tone, size = 28, style }: { order?: number; tone?: Tone; size?: number; style?: CSSProperties }) {
  const { c, p, skin } = useDeck();
  const label = useAsideLabel();
  if (!c.aside) return null;
  return (
    <Enter order={order} role="label" style={{ color: tone?.ink ?? p.ink, ...style }}>
      <T as="div" face="display" size={size} color={tone?.accent ?? p.accentText} style={{ letterSpacing: skin.title.tracking, lineHeight: 1.25 }}>{label}</T>
      <T size={size} color={tone?.muted ?? p.muted} style={{ marginTop: gap(6), lineHeight: 1.36 }}>{c.aside}</T>
    </Enter>
  );
}

export function Source({ text, order = 7, color, align, style }: { text?: string; order?: number; color?: string; align?: CSSProperties["textAlign"]; style?: CSSProperties }) {
  const { c, p } = useDeck();
  const source = text ?? c.source;
  if (!source) return null;
  return <T as="div" size={22} floor={20} order={order} role="label" kind="fade" color={color ?? p.muted} style={{ textAlign: align, lineHeight: 1.3, ...style }}>{/^fontes?\b/i.test(source) ? source : `Fonte: ${source}`}</T>;
}

export function References({ order = 5, color, columns = 1 }: { order?: number; color?: string; columns?: 1 | 2 }) {
  const { c, p } = useDeck();
  const list = c.references ?? [];
  if (!list.length) return null;
  return (
    <Enter order={order} role="label" kind="fade" style={{ color: color ?? p.muted }}>
      <T as="div" size={24} floor={20} weight={700}>Referências</T>
      <ul className="m-0 grid list-none p-0" style={{ marginTop: u(8), columnGap: u(48), rowGap: u(6), gridTemplateColumns: columns === 2 && list.length > 2 ? "1fr 1fr" : "1fr" }}>
        {list.map((r, i) => <T key={i} as="li" size={22} floor={20} style={{ lineHeight: 1.32 }}>{r}</T>)}
      </ul>
    </Enter>
  );
}

/** Tom de um bloco preenchido com o destaque. */
export function useAccentTone(): Tone {
  const { p } = useDeck();
  return toneOn(p.accent, p);
}
