// Peças básicas dos slides com marca de modelo (_shared/designModel.ts).
//
// Regras que valem para os dois modelos de design:
//   • medidas em px de um slide de 1920, convertidas para cqw: a miniatura, o
//     Editor, o celular e a exportação mostram exatamente a mesma composição;
//   • texto sempre em HTML (editável no PPTX, pesquisável no PDF);
//   • o texto encolhe junto, só o necessário para caber (Fit), e só passa do
//     corpo mínimo quando nem assim cabe;
//   • um padrão de movimento: mesma curva, mesma duração, ordem de leitura.
import {
  createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject,
} from "react";
import { motion, type HTMLMotionProps, type MotionStyle } from "framer-motion";
import { formatAnimatedNumber, parseNumberFromString, useAnimatedNumber } from "@/lib/animations";
import { anchorLayoutId, ANCHOR_LAYOUT_TRANSITION } from "@/lib/morphing";
import { useChoreo, type ElementRole } from "@/lib/slideChoreography";
import type { SlideContent } from "@/components/SlideRenderer";
import type { ThemeColors } from "@/lib/slugify";
import type { DesignMark } from "../../../supabase/functions/_shared/designModel.ts";
import type { DeckFields } from "../../../supabase/functions/_shared/deckFields.ts";
import { paletteOn, type DeckPalette, type Tone } from "../../../supabase/functions/_shared/palette.ts";

export type DeckContent = SlideContent & DeckFields;

/** O que um modelo de design (ou um tipo do Estúdio) decide sobre a aparência. */
export interface Skin {
  display: string;
  body: string;
  mono: string;
  title: { color: string; weight: number; tracking?: string; leading?: number; /** Fontes largas pedem menos corpo. */ scale?: number; style?: CSSProperties };
  /** Peso da fonte de destaque fora do título (fonte de um peso só não vira negrito falso). */
  strong: number;
  quoteStyle?: "italic";
  quoteWeight?: number;
  /** Cores do cartão de número `i` numa série. */
  card: (i: number) => Tone;
  cardStyle?: CSSProperties;
  /** Tamanho do ícone do cartão em relação ao rótulo (padrão 1,5). */
  icon?: number;
  /** Espaço entre cartões, fotos e blocos vizinhos (padrão 26); com 0 eles se colam e cobrem a área. */
  space?: number;
  /** Raio dos cartões e das fotos, em px de 1920. */
  radius: number;
  photoRadius: number;
  photoStyle?: CSSProperties;
  /** Marcador das listas. */
  marker: "diamond" | "dot" | "dash" | "square" | "arrow" | "check";
  /** Espessura de conectores e eixos, em px de 1920. */
  stroke: number;
  /** Intensidade do movimento: 1 discreto, 2 médio, 3 forte. */
  energy: 1 | 2 | 3;
}

export interface Deck {
  type: string;
  layout: string;
  c: DeckContent;
  /** Cores do lugar em que o elemento está: as do slide, ou as do bloco cheio (Ground). */
  p: DeckPalette;
  /** Cores do slide, para desenhos que não carregam informação. */
  base: DeckPalette;
  theme: ThemeColors;
  skin: Skin;
  mark: DesignMark;
  index: number;
  /** Quadro final, sem animação (miniatura, exportação, movimento reduzido). */
  still: boolean;
  /** Transição dinâmica ativa: título, foto e número viajam entre slides. */
  dynamic: boolean;
  enableVideo: boolean;
}

const DeckContext = createContext<Deck | null>(null);
export const DeckProvider = DeckContext.Provider;
export function useDeck(): Deck {
  const deck = useContext(DeckContext);
  if (!deck) throw new Error("useDeck fora do DeckSlide");
  return deck;
}

// ── Medidas ──────────────────────────────────────────────────────────
/** px de um slide de 1920 → cqw. */
export const u = (px: number) => `${+(px / 19.2).toFixed(4)}cqw`;
/**
 * Corpo de texto: acompanha o ajuste e para no piso (13 pt) enquanto o texto
 * couber. `--text` compensa fontes de texto miúdas, como a Cormorant.
 */
export const fs = (px: number, floor = 26) => `calc(var(--text, 1) * max(calc(${u(Math.min(px, floor))} * var(--floor, 1)), calc(${u(px)} * var(--fit, 1))))`;
/** Espaço entre textos: aperta junto com o corpo. */
export const gap = (px: number) => `calc(${u(px)} * var(--fit, 1))`;

// ── Ajuste do texto ──────────────────────────────────────────────────
const STEP = 0.95;

function titleTooBig(el: HTMLElement): boolean {
  if (el.scrollWidth > el.clientWidth + 1) return true;
  const line = parseFloat(getComputedStyle(el).lineHeight);
  return line > 0 && Math.round(el.scrollHeight / line) > Number(el.dataset.title);
}

/**
 * Faz o texto caber: primeiro cada título (palavra longa ou linhas demais),
 * depois o resto do slide junto, até todo texto `data-t` ficar dentro da sua
 * caixa `data-box`. Mede a posição do texto, e não o `scrollHeight` da caixa,
 * que conta como sobra o que a própria fonte tem acima e abaixo da linha.
 */
export function fitText(root: HTMLElement): void {
  if (!root.clientWidth) return;
  // Deslocamentos de entrada das animações não contam na medida.
  root.dataset.measuring = "";
  const shrink = (el: HTMLElement, name: string, min: number, tooBig: () => boolean) => {
    let k = 1;
    el.style.setProperty(name, "1");
    while (k > min && tooBig()) el.style.setProperty(name, (k *= STEP).toFixed(3));
  };
  root.style.setProperty("--fit", "1");
  root.style.setProperty("--floor", "1");
  for (const title of root.querySelectorAll<HTMLElement>("[data-title]")) {
    title.style.overflowWrap = "normal";
    shrink(title, "--title", 0.42, () => titleTooBig(title));
    if (title.scrollWidth > title.clientWidth + 1) title.style.overflowWrap = "anywhere";
  }
  // Miniaturas são o slide inteiro com escala: as medidas vêm da tela.
  const scale = root.getBoundingClientRect().width / root.clientWidth;
  const slack = 1.5 * scale;
  const texts = [...root.querySelectorAll<HTMLElement>("[data-t]")].map((el) => ({ el, box: el.closest<HTMLElement>("[data-box]") }));
  const inside = (box: HTMLElement) => {
    const r = box.getBoundingClientRect(), css = getComputedStyle(box);
    const pad = (side: string) => parseFloat(css.getPropertyValue(`padding-${side}`)) * scale;
    return { top: r.top + pad("top") - slack, bottom: r.bottom - pad("bottom") + slack, left: r.left + pad("left") - slack, right: r.right - pad("right") + slack };
  };
  const overflows = () => {
    const limits = new Map<HTMLElement, ReturnType<typeof inside>>();
    return texts.some(({ el, box }) => {
      if (el.clientWidth && el.scrollWidth > el.clientWidth + 1) return true;
      if (!box) return false;
      if (!limits.has(box)) limits.set(box, inside(box));
      const limit = limits.get(box)!, r = el.getBoundingClientRect();
      return r.top < limit.top || r.bottom > limit.bottom || r.left < limit.left || r.right > limit.right;
    });
  };
  shrink(root, "--fit", 0.55, overflows);
  shrink(root, "--floor", 0.5, overflows);
  delete root.dataset.measuring;
}

const RefitContext = createContext<() => void>(() => {});

/** Raiz do slide: contêiner das medidas e dono do ajuste. */
export function FitRoot({ watch, children, style }: { /** O que, ao mudar, pede nova medida. */ watch: unknown[]; children: ReactNode; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const refit = useCallback(() => { if (ref.current) fitText(ref.current); }, []);
  // Antes da pintura: o texto nunca aparece no tamanho errado.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(refit, watch);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // O documento do slide pode ser o iframe da exportação.
    const doc = el.ownerDocument;
    const Observer = doc.defaultView?.ResizeObserver;
    const observer = Observer ? new Observer(refit) : null;
    observer?.observe(el);
    doc.fonts?.addEventListener?.("loadingdone", refit);
    void doc.fonts?.ready.then(refit);
    return () => {
      observer?.disconnect();
      doc.fonts?.removeEventListener?.("loadingdone", refit);
    };
  }, [refit]);
  return (
    <RefitContext.Provider value={refit}>
      <div ref={ref} className="deck relative h-full w-full overflow-hidden text-left" style={{ containerType: "size", ...style }}>
        {children}
      </div>
    </RefitContext.Provider>
  );
}

/**
 * Tamanho de uma caixa em px de 1920, para desenhar SVG com a proporção real:
 * traço uniforme em qualquer tamanho de tela, sem esticar.
 */
export function useBox(): [RefObject<HTMLDivElement>, { w: number; h: number }] {
  const ref = useRef<HTMLDivElement>(null);
  const refit = useContext(RefitContext);
  const [box, setBox] = useState({ w: 1000, h: 560 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const slide = el.closest<HTMLElement>(".deck")?.clientWidth;
      if (!slide || !el.clientWidth || !el.clientHeight) return;
      const w = Math.round((el.clientWidth * 1920) / slide);
      const h = Math.round((el.clientHeight * 1920) / slide);
      setBox((b) => (Math.abs(b.w - w) + Math.abs(b.h - h) > 2 ? { w, h } : b));
    };
    measure();
    const Observer = el.ownerDocument.defaultView?.ResizeObserver;
    const observer = Observer ? new Observer(measure) : null;
    observer?.observe(el);
    return () => observer?.disconnect();
  }, []);
  // As colunas de texto do desenho dependem da medida.
  useLayoutEffect(refit, [refit, box]);
  return [ref, box];
}

// ── Movimento ────────────────────────────────────────────────────────
export type Kind = "rise" | "fade" | "pop" | "growX" | "growY" | "slide";

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const KINDS: Record<Kind, [from: Record<string, number>, to: Record<string, number>]> = {
  rise: [{ opacity: 0, y: 26 }, { opacity: 1, y: 0 }],
  fade: [{ opacity: 0 }, { opacity: 1 }],
  pop: [{ opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1 }],
  growX: [{ scaleX: 0 }, { scaleX: 1 }],
  growY: [{ scaleY: 0 }, { scaleY: 1 }],
  slide: [{ opacity: 0, x: -34 }, { opacity: 1, x: 0 }],
};

/** Atraso de entrada do elemento na posição `order` da leitura. */
export const delayOf = (order: number, energy: number) => 0.1 + order * (0.06 + energy * 0.012);
export const durationOf = (energy: number) => 0.4 + energy * 0.06;

/** Props de entrada e saída de um elemento, na ordem de leitura. */
export function useEnter() {
  const { still, skin } = useDeck();
  const choreo = useChoreo();
  return (order: number, role: ElementRole = "body", kind: Kind = "rise") => still ? {} : {
    initial: KINDS[kind][0],
    animate: KINDS[kind][1],
    exit: choreo.exitFor(role, order),
    transition: { duration: durationOf(skin.energy), delay: delayOf(order, skin.energy), ease: EASE_OUT, layout: ANCHOR_LAYOUT_TRANSITION },
  };
}

/** Bloco que entra animado na sua vez. */
export function Enter({ order, role, kind, ...rest }: { order: number; role?: ElementRole; kind?: Kind } & HTMLMotionProps<"div">) {
  const enter = useEnter();
  return <motion.div {...enter(order, role, kind)} {...rest} />;
}

interface GroundProps extends Omit<HTMLMotionProps<"div">, "children"> {
  fill: string;
  /** Com ordem, o bloco entra animado; sem, já está lá (fundo do slide). */
  order?: number;
  role?: ElementRole;
  kind?: Kind;
  children?: ReactNode;
}

/** Bloco de cor cheia: dentro dele, texto, marcador e fio já saem legíveis sobre `fill`. */
export function Ground({ fill, order, role = "card", kind, style, children, ...rest }: GroundProps) {
  const deck = useDeck();
  const enter = useEnter();
  const inner = useMemo<Deck>(() => {
    const p = paletteOn(fill, deck.p);
    return { ...deck, p, skin: { ...deck.skin, title: { ...deck.skin.title, color: p.ink } } };
  }, [deck, fill]);
  return (
    <motion.div {...(order === undefined ? {} : enter(order, role, kind))} {...rest} style={{ background: fill, color: inner.p.ink, ...style }}>
      <DeckProvider value={inner}>{children}</DeckProvider>
    </motion.div>
  );
}

/** Traço de SVG que se desenha. */
export function useDraw() {
  const { still, skin } = useDeck();
  return (order: number, duration = 0.8) => still ? {} : {
    initial: { pathLength: 0, opacity: 0 },
    animate: { pathLength: 1, opacity: 1 },
    transition: { duration, delay: delayOf(order, skin.energy), ease: EASE_OUT, opacity: { duration: 0.1, delay: delayOf(order, skin.energy) } },
  };
}

// ── Texto ────────────────────────────────────────────────────────────
interface TextProps {
  as?: "p" | "div" | "span" | "h3" | "li" | "dt" | "dd" | "figcaption" | "blockquote";
  size: number;
  floor?: number;
  color?: string;
  weight?: number;
  face?: "display" | "body" | "mono";
  /** Com ordem, o texto entra animado sozinho; sem, acompanha o bloco em que está. */
  order?: number;
  role?: ElementRole;
  kind?: Kind;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

export function T({ as = "p", size, floor, color, weight, face = "body", order, role, kind, className, style, children }: TextProps) {
  const { skin } = useDeck();
  const enter = useEnter();
  // Fonte larga diminui, miúda cresce; o piso continua o mesmo.
  const px = face === "display" ? Math.max(Math.min(size, floor ?? 26), size * (skin.title.scale ?? 1)) : size;
  const css: CSSProperties = {
    fontSize: fs(px, floor), color, fontWeight: face === "display" ? skin.strong : weight, fontFamily: skin[face], lineHeight: 1.4, letterSpacing: "normal", margin: 0, ...style,
  };
  const small = floor !== undefined && floor < 26 ? "" : undefined;
  if (order === undefined) {
    const Tag = as;
    return <Tag data-t="" className={className} style={css} data-small={small}>{children}</Tag>;
  }
  const Tag = motion[as] as typeof motion.p;
  return <Tag data-t="" className={className} style={css} data-small={small} {...enter(order, role, kind)}>{children}</Tag>;
}

interface TitleProps {
  size?: number;
  /** Máximo de linhas antes de diminuir o corpo. */
  lines?: number;
  as?: "h1" | "h2";
  order?: number;
  color?: string;
  className?: string;
  style?: MotionStyle;
  children?: ReactNode;
}

/** Título do slide: o elemento que viaja de um slide para o outro no modo dinâmico. */
/**
 * Artigo, preposição e número andam com a palavra seguinte ("da Linha", "3 meses"):
 * o equilíbrio das linhas às vezes os deixava sozinhos numa delas. Só prende
 * o que cabe onde a maior palavra já cabe; palavra de três letras fica livre,
 * porque prender muitas piora o equilíbrio.
 */
export function tie(text: string): string {
  const words = text.split(" ");
  const longest = Math.max(10, ...words.map((w) => w.length));
  let tied = false;
  return words.reduce((out, word, i) => {
    const before = words[i - 1];
    tied = !tied && /^(\p{L}{1,2}|\d{1,3})$/u.test(before) && before.length + 1 + word.length <= longest;
    return `${out}${tied ? "\u00a0" : " "}${word}`;
  });
}

export function Title({ size = 66, lines = 3, as = "h2", order = 0, color, className, style, children }: TitleProps) {
  const { c, skin, dynamic, still } = useDeck();
  const enter = useEnter();
  const text = children ?? c.headline;
  if (!text) return null;
  const active = dynamic && !still;
  // Título curto ganha presença; longo cede espaço ao conteúdo.
  const length = typeof text === "string" ? text.length : 24;
  const volume = length <= 16 ? 1.16 : length <= 30 ? 1.05 : length <= 52 ? 0.94 : 0.84;
  const px = size * (skin.title.scale ?? 1) * volume;
  const Tag = motion[as];
  return (
    <Tag
      data-t="" data-title={lines}
      layoutId={anchorLayoutId("title", active)}
      // Só a posição viaja: animar o tamanho da caixa esticava as letras.
      layout={active ? "position" : undefined}
      className={className}
      {...enter(order, "title")}
      style={{
        fontFamily: skin.display, fontWeight: skin.title.weight, letterSpacing: skin.title.tracking ?? "-0.015em",
        lineHeight: skin.title.leading ?? 1.08, color: color ?? skin.title.color, margin: 0, textWrap: "balance",
        fontSize: `calc(${u(px)} * var(--title, 1) * (0.5 + 0.5 * var(--fit, 1)))`,
        ...skin.title.style, ...style,
      }}
    >
      {typeof text === "string" ? tie(text) : text}
    </Tag>
  );
}

/** Número que conta até o valor; texto sem número aparece como veio. */
export function Count({ value, order = 1 }: { value: string; order?: number }) {
  const { still, skin } = useDeck();
  const parsed = parseNumberFromString(value);
  const shown = useAnimatedNumber(parsed?.num ?? 0, 900 + order * 60 + skin.energy * 120, !still && !!parsed);
  if (!parsed) return <>{value}</>;
  return <>{parsed.prefix}{formatAnimatedNumber(shown, parsed.num, parsed.decimalSep, parsed.groupSep, parsed.decimals)}{parsed.suffix}</>;
}

/** Número em destaque; viaja entre slides no modo dinâmico. */
export function BigNumber({ value, size, lines = 1, color, order = 1, className, style }: { value: string; size: number; lines?: number; color?: string; order?: number; className?: string; style?: CSSProperties }) {
  const { skin, dynamic, still, p } = useDeck();
  const enter = useEnter();
  const active = dynamic && !still;
  const px = size * (skin.title.scale ?? 1) * (value.length > 9 ? 0.72 : value.length > 6 ? 0.86 : 1);
  return (
    <motion.div
      data-t="" data-title={lines}
      layoutId={anchorLayoutId("stat", active)}
      layout={active ? "position" : undefined}
      className={className}
      {...enter(order, "stat", "pop")}
      style={{
        fontFamily: skin.display, fontWeight: skin.strong, letterSpacing: "-0.02em", lineHeight: 1.02, margin: 0,
        color: color ?? p.accentText, whiteSpace: "nowrap", fontSize: `calc(${u(px)} * var(--title, 1) * var(--fit, 1))`, ...style,
      }}
    >
      <Count value={value} order={order} />
    </motion.div>
  );
}

/** Quantas palavras o slide tem para mostrar no miolo. */
export function volumeOf(c: DeckContent): number {
  const count = (s?: string) => (s ? s.trim().split(/\s+/).length : 0);
  return count(c.body_text) + (c.bullets ?? []).reduce((n, b) => n + count(b), 0);
}

/** Corpo do texto corrido conforme o volume: pouco texto não fica perdido no slide. */
export const bodySize = (words: number) => (words <= 9 ? 54 : words <= 16 ? 46 : words <= 40 ? 40 : words <= 70 ? 36 : words <= 110 ? 32 : 29);
