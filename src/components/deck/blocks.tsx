// Blocos de conteúdo dos slides com marca: foto, listas, cartões, indicadores,
// galeria, recado lateral e fonte. Servem aos dois modelos; a aparência vem da
// `skin` do modelo.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { motion, useIsPresent, type MotionStyle } from "framer-motion";
import { canAffordVideo, usePauseWhenHidden } from "@/components/AmbientBackdrop";
import { sceneIcon } from "@/components/scene/sceneIcons";
import { useImageInsight, type ImageInsight } from "@/lib/imageAnalysis";
import { splitBullet, videoOf } from "../../../supabase/functions/_shared/arrangement.ts";
import { DECK_LABELS } from "../../../supabase/functions/_shared/deckLabels.ts";
import { identityOf } from "../../../supabase/functions/_shared/typeIdentity.ts";
import type { CardItem, GalleryPhoto, Metric } from "../../../supabase/functions/_shared/deckFields.ts";
import { itemSlot, listed, markSlot, useCarriesPhoto, type Link } from "./continuity";
import { Block, bodySize, Count, Enter, fs, gap, Mark, MOVE, Piece, Shown, T, Trace, u, useDeck, useEnter, useSlot, volumeOf } from "./kit";

// ── Foto ─────────────────────────────────────────────────────────────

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

/**
 * Imagem de uma foto que viaja. A moldura muda de proporção no caminho; a imagem
 * vai numa caixa com a proporção dela, do tamanho que cobre a moldura (o mesmo
 * recorte do `cover`), e por isso não achata nem estica.
 */
function TravellingImage({ url, alt, focus, link, late }: { url: string; alt: string; focus: string; link: Link; /** Surge quando a moldura já está quase no lugar. */ late: boolean }) {
  const ref = useRef<HTMLImageElement>(null);
  const [ratio, setRatio] = useState(0);
  const read = () => { const el = ref.current; if (el?.naturalWidth) setRatio(el.naturalWidth / el.naturalHeight); };
  useLayoutEffect(read, [url]);
  const [x, y] = focus.split(" ").map((v) => parseFloat(v) / 100);
  const width = `max(100cqw, 100cqh * ${ratio})`, height = `max(100cqh, 100cqw / ${ratio})`;
  return (
    <div className="absolute inset-0" style={{ containerType: "size" }}>
      <motion.img
        ref={ref} src={url} alt={alt} draggable={false} onLoad={read}
        layoutId={link.id && `${link.id}-image`} layoutDependency={link.slide}
        initial={late ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.35, delay: 0.28, layout: MOVE }}
        className="absolute max-w-none"
        style={ratio ? { width, height, left: `calc((100cqw - ${width}) * ${x})`, top: `calc((100cqh - ${height}) * ${y})` } : { inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: focus }}
      />
    </div>
  );
}

/** O slide já entrou: só aqui um vídeo começa a carregar, para não dividir a máquina com a passagem. */
const SETTLED_MS = 1100;
export function useSettled() {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), SETTLED_MS);
    return () => clearTimeout(timer);
  }, []);
  return settled;
}

/** Vídeo mudo em repetição: surge quando começa a tocar e para quando o slide sai ou a aba some. */
export function Loop({ src, opacity = 1, fade = 0.6, focus }: { src: string; opacity?: number; fade?: number; focus?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const present = useIsPresent();
  const [playing, setPlaying] = useState(false);
  useEffect(() => { if (!present) ref.current?.pause(); }, [present]);
  usePauseWhenHidden(ref, present);
  return (
    <video
      ref={ref} src={src} autoPlay muted loop playsInline preload="auto" aria-hidden onPlaying={() => setPlaying(true)}
      className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: focus, opacity: playing ? opacity : 0, transition: `opacity ${fade}s ease-out` }}
    />
  );
}

/** Vídeo do slide por cima da capa dele. Celular, rede lenta e movimento reduzido ficam com a capa. */
function Clip({ url, focus }: { url: string; focus: string }) {
  return useSettled() && canAffordVideo() ? <Loop src={url} focus={focus} /> : null;
}

interface PhotoProps {
  url: string | null;
  alt?: string;
  order?: number;
  radius?: number;
  /** Lugar da foto no slide: a principal viaja para o próximo no modo dinâmico. */
  slot?: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

export function Photo({ url, alt = "", order = 1, radius, slot = "photo", className = "", style, children }: PhotoProps) {
  const { c, p, skin, still, enableVideo } = useDeck();
  const { place, link } = useSlot(slot);
  // Um cartão ou painel cresce com a cor dele até o lugar da foto, e só então vira foto.
  const late = !useCarriesPhoto(link) && !!link?.kept;
  const insight = useImageInsight(url);
  const video = enableVideo && !still && slot === "photo" ? videoOf(c) : null;
  return (
    <motion.div
      data-photo="" data-slot={slot}
      className={`relative overflow-hidden ${className}`}
      {...place(order, "image", "fade", { borderRadius: u(radius ?? skin.photoRadius), ...skin.photoStyle, ...style } as MotionStyle)}
    >
      {/* Cor enquanto a foto carrega. Fica 1 px para dentro: rente à borda, ela vazava como um fio em volta da foto pronta. */}
      <div aria-hidden className="absolute inset-px" style={{ background: late ? link?.paint ?? p.surface : `linear-gradient(135deg, ${p.accent}, ${p.accent2})` }} />
      {url && (link ? <TravellingImage url={url} alt={alt} focus={focusOf(insight)} link={link} late={late} /> : (
        <motion.img
          src={url} alt={alt} draggable={false}
          className="absolute inset-0 h-full w-full"
          style={{ objectFit: "cover", objectPosition: focusOf(insight) }}
          {...(still ? {} : { initial: { scale: 1.06 }, animate: { scale: 1 }, transition: { duration: 7, ease: "easeOut" as const } })}
        />
      ))}
      {video && video.poster === url && <Clip key={video.url} url={video.url} focus={focusOf(insight)} />}
      {children}
    </motion.div>
  );
}

// ── Listas e texto corrido ───────────────────────────────────────────

export function Marker({ size, color, slot }: { size: number; color: string; /** Lugar na sequência, para o Transformar do PowerPoint. */ slot?: string }) {
  const { skin } = useDeck();
  const box: CSSProperties = { flexShrink: 0, background: color, width: u(size * 0.34), height: u(size * 0.34), marginTop: fs(size * 0.52, 14) };
  switch (skin.marker) {
    case "diamond": return <span aria-hidden data-slot={slot} style={{ ...box, borderRadius: u(3), transform: "rotate(45deg)" }} />;
    case "dot": return <span aria-hidden data-slot={slot} style={{ ...box, borderRadius: "50%" }} />;
    case "dash": return <span aria-hidden data-slot={slot} style={{ ...box, width: u(size * 0.7), height: u(3), marginTop: fs(size * 0.68, 18) }} />;
    case "square": return <span aria-hidden data-slot={slot} style={box} />;
    case "arrow":
    case "check":
      return (
        <svg aria-hidden data-slot={slot} viewBox="0 0 20 20" style={{ flexShrink: 0, width: u(size * 0.72), height: u(size * 0.72), marginTop: fs(size * 0.34, 9) }}>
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
  numbered?: boolean;
}

export function Bullets({ items, columns = 1, order = 2, size, numbered }: BulletsProps) {
  const { c, p, skin, dynamic, still } = useDeck();
  const enter = useEnter();
  // Uma forma do slide anterior pode chegar até a linha: por isso a linha fica, e só o que está nela surge.
  const apart = dynamic && !still && listed(c);
  const px = size ?? bodySize(volumeOf(c)) - (columns === 2 ? 3 : 0);
  return (
    <ul
      className="m-0 grid list-none p-0"
      style={{
        columnGap: u(72), rowGap: gap(items.length <= 3 ? px * 0.8 : px * 0.55), color: p.ink, textAlign: "left",
        ...(columns === 2 ? { gridTemplateColumns: "1fr 1fr", gridAutoFlow: "column", gridTemplateRows: `repeat(${Math.ceil(items.length / 2)}, auto)` } : {}),
      }}
    >
      {items.map((text, i) => {
        const { label, detail } = splitBullet(text);
        const type = { fontSize: fs(px), lineHeight: 1.36 }, line = { gap: u(px * 0.62) };
        const arrive = enter(order + i, "bullet");
        const row = (
          <>
            {numbered
              ? <span aria-hidden style={{ fontFamily: skin.display, fontWeight: skin.strong, color: p.accentText, minWidth: "1.1em" }}>{i + 1}</span>
              : <Marker size={px} color={p.accent} slot={markSlot(c, i)} />}
            <span className="min-w-0">{detail ? <><strong style={{ fontWeight: 700 }}>{label}:</strong> {detail}</> : label}</span>
          </>
        );
        if (!apart) return <motion.li key={i} data-t="" {...arrive} className="flex items-start" style={{ ...line, ...type }}>{row}</motion.li>;
        return (
          <li key={i} className="relative" style={{ isolation: "isolate" }}>
            <Trace slot={itemSlot(i)} />
            <motion.div data-t="" {...arrive} className="flex items-start" style={{ ...line, ...type }}>{row}</motion.div>
          </li>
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

/**
 * Fileiras em que os cartões dividem as faixas da grade: o sinal em cima, com
 * pelo menos `mark` de altura, e os textos embaixo começando na mesma linha.
 */
export const paired = (mark: number | "1fr", rows = 1): CSSProperties =>
  ({ gridTemplateRows: `repeat(${rows}, minmax(max-content, ${mark === "1fr" ? mark : u(mark)}) max-content)` });
/** Quem ocupa uma dessas fileiras. Sem subgrid no navegador, cada cartão se arruma sozinho. */
export const inPair: CSSProperties = { display: "grid", gridRow: "span 2", gridTemplateRows: "subgrid", alignContent: "space-between" };

interface CardProps { item: CardItem; i: number; order: number; number?: number; size: [number, number]; flat?: boolean; /** Numa fileira de `paired`. */ lined?: boolean; style?: CSSProperties }

/** Cartão: sinal em cima e texto embaixo; `flat` põe o sinal ao lado. */
export function Card({ item, i, order, number, size, flat, lined, style }: CardProps) {
  const { skin } = useDeck();
  const tone = skin.card(i);
  const Icon = sceneIcon(item.icon);
  const [label, detail] = size;
  const mark = Icon ? <Icon aria-hidden color={tone.accent} strokeWidth={1.7} style={{ width: gap(label * (skin.icon ?? 1.5)), height: gap(label * (skin.icon ?? 1.5)), flexShrink: 0 }} />
    : number !== undefined ? <span aria-hidden style={{ fontFamily: skin.display, fontWeight: skin.strong, fontSize: fs(label * 1.35 * (skin.title.scale ?? 1)), lineHeight: 1, color: tone.accent, minWidth: flat ? "0.68em" : undefined }}>{number}</span> : null;
  return (
    <Block
      data-b="" slot={itemSlot(i)} order={order} className={`flex min-w-0 ${flat ? "items-center" : "flex-col justify-between"}`}
      style={{ background: tone.bg, color: tone.ink, borderRadius: u(skin.radius), padding: `${gap(36)} ${u(40)}`, gap: gap(flat ? 36 : 30), ...(lined ? inPair : {}), ...skin.cardStyle, ...style }}
    >
      {mark && <Mark>{mark}</Mark>}
      <div className="flex min-w-0 flex-col" style={{ gap: gap(12), gridRow: lined ? 2 : undefined }}>
        <T as="h3" face="display" size={label} color={tone.ink} style={{ lineHeight: 1.16 }}>{item.label}</T>
        {item.detail && <T size={detail} color={tone.muted} style={{ lineHeight: 1.36 }}>{item.detail}</T>}
      </div>
    </Block>
  );
}

export function CardGrid({ items, columns, order = 2, numbered }: { items: CardItem[]; columns: number; order?: number; numbered?: boolean }) {
  const { skin } = useDeck();
  const size = textScale(items, columns);
  const rows = Math.ceil(items.length / columns);
  const flat = columns === 1;
  // Blocos colados (sem espaço entre eles) só funcionam cobrindo a área toda.
  const stretch = flat || skin.space === 0;
  const lined = !flat && (numbered || items.some((i) => sceneIcon(i.icon)));
  return (
    <div
      data-box="" className="grid h-full min-h-0 w-full"
      style={{
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, alignContent: stretch ? undefined : "center", gap: gap(skin.space ?? 26),
        ...(lined ? paired(stretch ? "1fr" : rows > 1 ? 80 : 150, rows) : { gridAutoRows: stretch ? "minmax(auto, 1fr)" : atLeast(rows > 1 ? 270 : 400) }),
      }}
    >
      {items.map((item, i) => (
        <Card key={i} item={item} i={i} order={order + i} size={size} flat={flat} lined={lined} number={numbered && !item.icon ? i + 1 : undefined} />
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
  const size = (lead: boolean) => Math.min(lead ? 200 : 132, (lead ? 800 : feature ? 620 : 1560 / items.length - 80) / (Math.max(2, lead ? items[0].value.length : longest) * 0.54));
  return (
    <div
      data-box="" className="grid h-full min-h-0 w-full"
      style={feature
        ? { gridTemplateColumns: "minmax(0, 1.25fr) minmax(0, 1fr)", gridTemplateRows: `repeat(${rest}, minmax(auto, 1fr))`, gap: gap(skin.space ?? 26) }
        : { gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`, ...(skin.space === 0 ? { gridAutoRows: "minmax(auto, 1fr)" } : { gridAutoRows: atLeast(400), alignContent: "center" }), gap: gap(skin.space ?? 26) }}
    >
      {items.map((m, i) => {
        const tone = skin.card(i);
        const lead = feature && i === 0;
        return (
          <Block
            key={i} data-b="" slot={itemSlot(i)} order={order + i} role="stat" className="grid min-w-0"
            // Número em cima da linha do meio e rótulo abaixo: em fileira, todos se alinham.
            style={{ ...(feature ? { alignContent: "center" } : { gridTemplateRows: "minmax(auto, 1fr) minmax(auto, 1fr)" }), background: tone.bg, color: tone.ink, borderRadius: u(skin.radius), padding: `${gap(lead ? 56 : 34)} ${u(lead ? 56 : 40)}`, gap: gap(lead ? 22 : 14), gridRow: lead ? `span ${rest}` : undefined, ...skin.cardStyle }}
          >
            <Shown order={order + i + 1} data-t="" data-title="1" className="block self-end" style={{ fontFamily: skin.display, fontWeight: skin.strong, fontSize: `calc(${u(size(lead) * (skin.title.scale ?? 1))} * var(--title, 1) * var(--fit, 1))`, lineHeight: 1.05, letterSpacing: "-0.02em", whiteSpace: "nowrap", color: tone.ink }}>
              <Count value={m.value} order={order + i} />
            </Shown>
            <T size={lead ? 42 : 35} color={tone.muted} style={{ lineHeight: 1.3 }}>{m.label}</T>
          </Block>
        );
      })}
    </div>
  );
}

// ── Galeria ──────────────────────────────────────────────────────────

export function GalleryGrid({ photos, row, order = 1 }: { photos: GalleryPhoto[]; row?: boolean; order?: number }) {
  const { p, skin } = useDeck();
  const n = photos.length;
  const mosaic = !row && n >= 3;
  return (
    <div
      className="grid h-full min-h-0 w-full"
      style={{
        gap: u(skin.space ?? 20),
        gridTemplateColumns: mosaic ? "minmax(0, 1.6fr) minmax(0, 1fr)" : `repeat(${n}, minmax(0, 1fr))`,
        gridTemplateRows: mosaic ? `repeat(${n - 1}, minmax(0, 1fr))` : "minmax(0, 1fr)",
      }}
    >
      {photos.map((g, i) => (
        <Photo key={i} url={g.image_url} alt={g.caption} order={order + i} slot={i ? itemSlot(i) : "photo"} style={mosaic && i === 0 ? { gridRow: `span ${n - 1}` } : undefined}>
          {g.caption && (
            <T as="div" size={mosaic && i === 0 ? 32 : 27} weight={600} className="absolute bottom-0 left-0" style={{ background: p.bg, color: p.ink, padding: `${u(12)} ${u(22)}`, borderTopRightRadius: u(skin.photoRadius), maxWidth: "92%", lineHeight: 1.25 }}>{g.caption}</T>
          )}
        </Photo>
      ))}
    </div>
  );
}

// ── Recado, fonte e referências ──────────────────────────────────────

/** Textos fixos no idioma da apresentação, com o rótulo do recado deste tipo. */
export function useLabels() {
  const { mark } = useDeck();
  const lang = mark.lang ?? "pt";
  return { ...DECK_LABELS[lang], aside: identityOf(mark.identity).aside[lang] };
}

export function Aside({ order = 6, size = 28, style }: { order?: number; size?: number; style?: CSSProperties }) {
  const { c, p, skin } = useDeck();
  const labels = useLabels();
  if (!c.aside) return null;
  return (
    <Enter order={order} role="label" style={style}>
      <T as="div" face="display" size={size} color={p.accentText} style={{ letterSpacing: skin.title.tracking, lineHeight: 1.25 }}>{labels.aside}</T>
      <T size={size} color={p.muted} style={{ marginTop: gap(6), lineHeight: 1.36 }}>{c.aside}</T>
    </Enter>
  );
}

export function Source({ text, order = 7, style }: { text?: string; order?: number; style?: CSSProperties }) {
  const { c, p } = useDeck();
  const labels = useLabels();
  const source = text ?? c.source;
  if (!source) return null;
  const complete = source === labels.illustrative || /^(?:fontes?|sources?|fuentes?)\b/i.test(source);
  return <T as="div" size={22} floor={20} order={order} role="label" kind="fade" color={p.muted} style={{ lineHeight: 1.3, ...style }}>{complete ? source : `${labels.source}: ${source}`}</T>;
}

export function References({ order = 5, columns = 1 }: { order?: number; columns?: 1 | 2 }) {
  const { c, p } = useDeck();
  const labels = useLabels();
  const list = c.references ?? [];
  if (!list.length) return null;
  return (
    <Enter order={order} role="label" kind="fade" style={{ color: p.muted }}>
      <T as="div" size={24} floor={20} weight={700}>{labels.references}</T>
      <ul className="m-0 grid list-none p-0" style={{ marginTop: u(8), columnGap: u(48), rowGap: u(6), gridTemplateColumns: columns === 2 && list.length > 2 ? "1fr 1fr" : "1fr" }}>
        {list.map((r, i) => <T key={i} as="li" size={22} floor={20} style={{ lineHeight: 1.32 }}>{r}</T>)}
      </ul>
    </Enter>
  );
}
