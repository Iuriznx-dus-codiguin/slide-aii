// Os textos de cada cena, prontos para qualquer composição: o modelo decide
// onde eles ficam e sobre que cor, e nenhuma cena esquece o que o slide tem.
import type { CSSProperties, ReactNode } from "react";
import { motion } from "framer-motion";
import { Aside, Body, Bullets, References, Source } from "./blocks";
import { bodySize, gap, Ground, T, tie, Title, u, useDeck, useEnter, volumeOf, type Kind } from "./kit";
import { useLook } from "./look";

/** Linha de apoio do título. */
export function Lead({ size = 36, order = 1, style }: { size?: number; order?: number; style?: CSSProperties }) {
  const { c, p } = useDeck();
  if (!c.subtitle) return null;
  return <T size={size} order={order} role="subtitle" color={p.muted} style={{ lineHeight: 1.34, textWrap: "pretty", ...style }}>{c.subtitle}</T>;
}

/** Apoio da capa: a linha de apoio ou, sem ela, o texto do slide. */
export function CoverLead({ size = 38, order = 1, style }: { size?: number; order?: number; style?: CSSProperties }) {
  const { c, p } = useDeck();
  return c.subtitle ? <Lead size={size} order={order} style={style} /> : <Body size={size} order={order} color={p.muted} style={style} />;
}

interface FootProps { order?: number; columns?: 1 | 2; /** Só o recado, ou só fonte e referências. */ only?: "aside" | "sources"; style?: CSSProperties }

/** Recado, fonte e referências, no fim do conteúdo. */
export function Foot({ order = 7, columns = 2, only, style }: FootProps) {
  const { c } = useDeck();
  const aside = only !== "sources" && !!c.aside, sources = only !== "aside";
  const source = sources && !!c.source, references = sources && !!c.references?.length;
  if (!aside && !source && !references) return null;
  return (
    <div className="flex min-w-0 flex-col" style={{ gap: gap(18), alignSelf: "stretch", ...style }}>
      {(aside || source) && (
        <div className="flex flex-wrap items-end justify-between" style={{ columnGap: u(64), rowGap: gap(14) }}>
          {aside && <div className="min-w-0" style={{ flex: `1 1 ${u(560)}` }}><Aside order={order} /></div>}
          {source && <div className="min-w-0" style={{ flex: aside ? `0 1 ${u(420)}` : "1 1 100%" }}><Source order={order + 1} /></div>}
        </div>
      )}
      {references && <References order={order + 1} columns={columns} />}
    </div>
  );
}

interface ColumnProps { children: ReactNode; /** Cor cheia: a coluna vira um bloco. */ fill?: string; flat?: boolean; order?: number; kind?: Kind; className?: string; style?: CSSProperties }

/** Coluna de texto que preenche a altura e avisa quando não cabe. */
export function Column({ children, fill, flat, order = 0, kind = "fade", className = "", style }: ColumnProps) {
  const box = `relative flex h-full min-h-0 min-w-0 flex-col justify-center ${className}`;
  const css: CSSProperties = { padding: `${u(84)} ${u(104)}`, gap: gap(30), ...style };
  if (!fill) return <div data-box="" className={box} style={css}>{children}</div>;
  return <Ground fill={fill} flat={flat} order={order} kind={kind} data-box="" className={box} style={css}>{children}</Ground>;
}

interface WordsProps {
  size: number;
  lines?: number;
  order?: number;
  /** Corpo da linha de apoio, do texto e da lista; sem eles, conforme o volume. */
  lead?: number;
  body?: number;
  list?: number;
  /** Largura máxima dos textos corridos. */
  width?: number;
  /** Capa: título no tom do texto, sem lista nem rodapé. */
  cover?: boolean;
  eyebrow?: boolean;
  color?: string;
  foot?: FootProps | false;
}

/** Título, linha de apoio, texto, lista e rodapé, na ordem de leitura. */
export function Words({ size, lines = 4, order = 0, lead = 38, body, list, width, cover, eyebrow = true, color, foot }: WordsProps) {
  const { c, p } = useDeck();
  const { Eyebrow } = useLook();
  const max: CSSProperties | undefined = width ? { maxWidth: u(width) } : undefined;
  return (
    <>
      {eyebrow && <Eyebrow />}
      <Title as={cover ? "h1" : "h2"} size={size} lines={lines} order={order} color={color ?? (cover ? p.ink : undefined)} />
      {cover ? <CoverLead size={lead} order={order + 1} style={max} /> : <><Lead size={lead} order={order + 1} style={max} /><Body size={body} order={order + 2} style={max} /></>}
      {!cover && !!c.bullets?.length && <Bullets items={c.bullets} size={list} order={order + 3} />}
      {!cover && foot !== false && <Foot order={order + 5} {...foot} />}
    </>
  );
}

/** Aspas desenhadas: a do teclado muda de forma em cada fonte. */
export function QuoteMark({ size, color, order = 0, style }: { size: number; color: string; order?: number; style?: CSSProperties }) {
  const enter = useEnter();
  return (
    <motion.svg aria-hidden viewBox="0 0 48 36" {...enter(order, "mark", "pop")} style={{ width: u(size), height: u(size * 0.75), display: "block", flexShrink: 0, ...style }}>
      <path d="M0 36V20C0 8 7 1 19 0v7c-6 1-9 5-9 11h9v18ZM29 36V20C29 8 36 1 48 0v7c-6 1-9 5-9 11h9v18Z" fill={color} />
    </motion.svg>
  );
}

/** Citação com a chamada do slide, quem disse e o rodapé. */
export function QuoteWords({ size, order = 1, author }: { size: number; order?: number; /** Desenho do nome de quem disse. */ author?: (name: ReactNode) => ReactNode }) {
  const { c, p, skin } = useDeck();
  const length = (c.quote_text ?? "").length;
  const name = c.quote_author && <T as="span" size={33} color={p.muted} weight={600}>{c.quote_author}</T>;
  return (
    <>
      {c.headline && c.headline !== c.quote_text && <T as="div" size={32} weight={600} order={order} role="kicker" kind="fade" color={p.accentText}>{c.headline}</T>}
      <T as="blockquote" face="display" size={size * (length > 180 ? 0.78 : length > 100 ? 0.9 : length > 40 ? 1 : 1.5)} order={order} role="quote" style={{ lineHeight: 1.24, textWrap: "balance", letterSpacing: "-0.01em", fontStyle: skin.quoteStyle, fontWeight: skin.quoteWeight ?? skin.strong }}>{tie(c.quote_text ?? "")}</T>
      {name && (author ? author(name) : <T as="div" size={33} color={p.muted} weight={600} order={order + 1} role="author">{c.quote_author}</T>)}
      <Body size={32} order={order + 2} color={p.muted} />
      <Foot order={order + 3} />
    </>
  );
}

/** Título do slide de número, quando ele diz algo além do rótulo. */
export const statTitle = (c: { headline?: string; stat_label?: string }): string | null =>
  c.stat_label && c.headline && c.headline !== c.stat_label ? c.headline : null;

/** O que explica o número: rótulo, apoio, texto, lista e rodapé. */
export function StatWords({ size = 46, order = 2 }: { size?: number; order?: number }) {
  const { c, p } = useDeck();
  return (
    <>
      <T size={size} order={order} role="label" weight={600} style={{ lineHeight: 1.26, textWrap: "balance" }}>{tie(c.stat_label || c.headline || "")}</T>
      <Lead size={34} order={order + 1} />
      <Body size={34} order={order + 2} color={p.muted} />
      {!!c.bullets?.length && <Bullets items={c.bullets} order={order + 2} size={34} />}
      <Foot order={order + 4} columns={1} />
    </>
  );
}

/** Encerramento em duas partes: de um lado o título, do outro o resto. */
export function ClosingHead({ size, lines = 5, lead = 36, order = 1 }: { size: number; lines?: number; lead?: number; order?: number }) {
  return <><Title size={size} lines={lines} order={order} /><Lead size={lead} order={order + 1} /></>;
}
export function ClosingBody({ order = 3, numbered, foot }: { order?: number; numbered?: boolean; foot?: FootProps }) {
  const { c } = useDeck();
  // Recado final sozinho no slide fala mais alto que um texto de apoio.
  const alone = c.bullets?.length ? undefined : bodySize(volumeOf(c)) + 8;
  return <><Body order={order} size={alone} />{!!c.bullets?.length && <Bullets items={c.bullets} order={order} numbered={numbered} />}<Foot order={order + 2} columns={1} {...foot} /></>;
}
