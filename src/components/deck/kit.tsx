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
import { anchorLayoutId } from "@/lib/morphing";
import { useChoreo, type ElementRole } from "@/lib/slideChoreography";
import type { SlideContent } from "@/components/SlideRenderer";
import type { ThemeColors } from "@/lib/slugify";
import type { DesignMark } from "../../../supabase/functions/_shared/designModel.ts";
import type { DeckFields } from "../../../supabase/functions/_shared/deckFields.ts";
import { paletteOn, type DeckPalette, type Tone } from "../../../supabase/functions/_shared/palette.ts";
import { useArrival, useLink, type Link } from "./continuity";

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
  /** Transição dinâmica ativa: título, foto, número e formas viajam entre slides (continuity.ts). */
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
/** Espaço entre textos, respiro e ícone dos blocos: aperta junto com o corpo. */
export const gap = (px: number) => `calc(${u(px)} * var(--fit, 1))`;
/** Altura mínima de um desenho: só cede depois que o texto já passou do piso. */
export const room = (px: number) => `calc(${u(px)} * (0.5 + 0.5 * var(--floor, 1)))`;

// ── Ajuste do texto ──────────────────────────────────────────────────
const STEP = 0.95;

function titleTooBig(el: HTMLElement): boolean {
  if (el.scrollWidth > el.clientWidth + 1) return true;
  const line = parseFloat(getComputedStyle(el).lineHeight);
  return line > 0 && Math.round(el.scrollHeight / line) > Number(el.dataset.title);
}

/**
 * Faz o texto caber: primeiro cada título (palavra longa ou linhas demais),
 * depois o resto do slide junto, até todo texto `data-t` e todo bloco pintado
 * `data-b` (cartão, gráfico) ficarem dentro da sua caixa `data-box`. Mede a
 * posição do texto, e não o `scrollHeight` da caixa, que conta como sobra o
 * que a própria fonte tem acima e abaixo da linha. Com `keep`, parte do
 * tamanho em que o texto já está e só diminui.
 */
export function fitText(root: HTMLElement, keep = false): void {
  if (!root.clientWidth) return;
  // Deslocamentos de entrada das animações não contam na medida.
  root.dataset.measuring = "";
  const read = (el: HTMLElement, name: string) => parseFloat(el.style.getPropertyValue(name)) || 1;
  const set = (el: HTMLElement, name: string, k: number) => el.style.setProperty(name, `${+k.toFixed(3)}`);
  const shrink = (el: HTMLElement, name: string, min: number, tooBig: () => boolean, apply = (k: number) => set(el, name, k)) => {
    let k = keep ? read(el, name) : 1;
    apply(k);
    while (k > min && tooBig()) apply((k *= STEP));
  };
  if (!keep) for (const name of ["--fit", "--floor"]) set(root, name, 1);
  for (const title of root.querySelectorAll<HTMLElement>("[data-title]")) {
    title.style.overflowWrap = "normal";
    shrink(title, "--title", 0.42, () => titleTooBig(title));
    if (title.scrollWidth > title.clientWidth + 1) title.style.overflowWrap = "anywhere";
  }
  // Miniaturas são o slide inteiro com escala: as medidas vêm da tela.
  const scale = root.getBoundingClientRect().width / root.clientWidth;
  const slack = 1.5 * scale;
  const parts = [...root.querySelectorAll<HTMLElement>("[data-t], [data-b]")].map((el) => {
    const text = el.hasAttribute("data-t");
    // O bloco pode ser, ele mesmo, a caixa do que tem dentro.
    return { el, text, box: (text ? el : el.parentElement)?.closest<HTMLElement>("[data-box]") };
  });
  const inside = (box: HTMLElement) => {
    const r = box.getBoundingClientRect(), css = getComputedStyle(box);
    const pad = (side: string) => parseFloat(css.getPropertyValue(`padding-${side}`)) * scale;
    return { top: r.top + pad("top") - slack, bottom: r.bottom - pad("bottom") + slack, left: r.left + pad("left") - slack, right: r.right - pad("right") + slack };
  };
  const overflows = () => {
    const limits = new Map<HTMLElement, ReturnType<typeof inside>>();
    return parts.some(({ el, text, box }) => {
      if (text && el.clientWidth && el.scrollWidth > el.clientWidth + 1) return true;
      if (!box || !el.offsetHeight) return false;
      if (!limits.has(box)) limits.set(box, inside(box));
      const limit = limits.get(box)!, r = el.getBoundingClientRect();
      return r.top < limit.top || r.bottom > limit.bottom || r.left < limit.left || r.right > limit.right;
    });
  };
  shrink(root, "--fit", 0.55, overflows);
  // No extremo, o piso e o que ainda está acima dele cedem juntos.
  const fit = read(root, "--fit") / read(root, "--floor");
  shrink(root, "--floor", 0.5, overflows, (k) => { set(root, "--floor", k); set(root, "--fit", fit * k); });
  delete root.dataset.measuring;
}

const RefitContext = createContext<() => void>(() => {});
/** Largura do slide na tela, em px. */
const WidthContext = createContext(0);

/** Raiz do slide: contêiner das medidas e dono do ajuste. */
export function FitRoot({ watch, children, style }: { /** O que, ao mudar, pede nova medida. */ watch: unknown[]; children: ReactNode; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const rounds = useRef(0);
  const [width, setWidth] = useState(0);
  const refit = useCallback(() => {
    rounds.current = 0;
    if (!ref.current) return;
    fitText(ref.current);
    setWidth(ref.current.clientWidth);
  }, []);
  // Pedido de um desenho que mudou de medida. O espaço dele depende do texto, e
  // o texto, do espaço dele: depois de três voltas o texto só diminui, e os
  // dois param em vez de se alternarem para sempre.
  const settle = useCallback(() => { if (ref.current) fitText(ref.current, ++rounds.current > 3); }, []);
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
    <RefitContext.Provider value={settle}>
      <WidthContext.Provider value={width}>
      <div ref={ref} className="deck relative h-full w-full overflow-hidden text-left" style={{ containerType: "size", ...style }}>
        {children}
      </div>
      </WidthContext.Provider>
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

/** Colunas da foto e do conteúdo: ao lado de um desenho, a foto cede espaço a ele. */
export const photoColumns = (left: boolean, share: number, drawing?: boolean): string => {
  const photo = drawing ? 32 : share;
  return left ? `${photo}fr ${100 - photo}fr` : `${100 - photo}fr ${photo}fr`;
};

/**
 * Lugar do desenho (gráfico, cartões, diagrama): ocupa o que sobra do slide.
 * O que vai dentro diz a altura de que precisa (`data-b`); se faltar, o texto em
 * volta diminui, e o desenho não é esmagado nem cobre o que está ao lado.
 */
export function Stage({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div data-box="" className="min-h-0 min-w-0 flex-1" style={style}>{children}</div>;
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

/** Para que lado a peça cresce: a exportação do PowerPoint lê isto no slide parado. */
const GROWS: Partial<Record<Kind, { "data-grow": "x" | "y" }>> = { growX: { "data-grow": "x" }, growY: { "data-grow": "y" } };

/** Chegam logo, sem esperar as formas: é o que ocupa a tela enquanto o slide anterior some. */
const PROMPT = new Set<ElementRole>(["title", "stat", "image"]);

/** Props de entrada e saída de um elemento, na ordem de leitura. */
export function useEnter() {
  const { still, skin } = useDeck();
  const choreo = useChoreo();
  const arrival = useArrival();
  return (order: number, role: ElementRole = "body", kind: Kind = "rise") => still ? GROWS[kind] ?? {} : {
    ...GROWS[kind],
    initial: KINDS[kind][0],
    animate: KINDS[kind][1],
    exit: choreo.exitFor(role, order),
    transition: { duration: durationOf(skin.energy), delay: delayOf(order, skin.energy) + (order >= 1 && !PROMPT.has(role) ? arrival : 0), ease: EASE_OUT, layout: MOVE },
  };
}

/** Bloco que entra animado na sua vez. */
export function Enter({ order, role, kind, ...rest }: { order: number; role?: ElementRole; kind?: Kind } & HTMLMotionProps<"div">) {
  const enter = useEnter();
  return <motion.div {...enter(order, role, kind)} {...rest} />;
}

// ── Formas que continuam de um slide para o outro ────────────────────
// No modo dinâmico a forma (cor, borda, cantos) é separada do texto: ela viaja
// e se transforma, e o texto troca por cima sem esticar. Fora dele, forma e
// texto são um bloco só.

/** Viagem de uma forma: arranca suave e assenta devagar. */
export const MOVE = { duration: 0.75, ease: [0.45, 0, 0.1, 1] as const };

/** Ordem em que aparece o texto que acompanha a forma em que está. */
const RevealContext = createContext<number | null>(null);

const CORNERS = ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomRightRadius", "borderBottomLeftRadius"];
const ORIGIN: Record<string, MotionStyle> = { left: { originX: 0 }, right: { originX: 1 }, top: { originY: 0 }, bottom: { originY: 1 } };

/**
 * Cantos e lado preso no formato da biblioteca. Ela só corrige os cantos de uma
 * forma esticada se o raio vier em px, um por canto, e só mede certo a que ainda
 * cresce se souber de que lado: com o CSS comum a barra saía da linha de base.
 */
function useMeasured() {
  const width = useContext(WidthContext);
  const px = (v: string) => (v === "0" ? 0 : width && v.endsWith("cqw") ? (parseFloat(v) * width) / 100 : v);
  return ({ borderRadius, transformOrigin, ...style }: MotionStyle = {}): MotionStyle => {
    const [a, b = a, c = a, d = b] = typeof borderRadius === "string" && !borderRadius.includes("(") ? borderRadius.split(" ").map(px) : [borderRadius];
    return {
      ...style,
      ...(a === b && a === c && b === d ? { borderRadius: a as MotionStyle["borderRadius"] } : Object.fromEntries([a, b, c, d].map((r, i) => [CORNERS[i], r]))),
      ...(transformOrigin === undefined ? {} : ORIGIN[transformOrigin as string] ?? { transformOrigin }),
    };
  };
}

/** Entrada de uma forma ligada: a que já estava na tela só viaja. */
function useLinked() {
  const enter = useEnter();
  const measured = useMeasured();
  return (link: Link, order: number, role: ElementRole, kind: Kind, style?: MotionStyle) => ({
    layoutId: link.id,
    layoutDependency: link.slide,
    ...(link.kept ? { initial: false as const, transition: { layout: MOVE } } : { ...enter(order, role, kind), exit: undefined }),
    style: measured(style),
  });
}

interface PieceProps extends Omit<HTMLMotionProps<"div">, "children"> {
  /** Lugar da forma no slide (continuity.ts); sem ele, só entra animada. Vai para `data-slot`: a exportação do PowerPoint separa as formas por ele. */
  slot?: string;
  order: number;
  role?: ElementRole;
  kind?: Kind;
  children?: ReactNode;
}

const LINE = /^(\S+) solid (.+)$/;
const lineOf = (border: unknown) => (typeof border === "string" ? border.match(LINE) : null);

/** Forma sem texto: barra, ponto, filete, desenho. */
export function Piece({ slot, order, role = "card", kind = "pop", style, ...rest }: PieceProps) {
  const { still, dynamic } = useDeck();
  // A borda de um anel esticaria na viagem e viraria moldura: ele viaja cheio e se abre ao chegar.
  const [, thick, color] = lineOf(style?.border) ?? [];
  const link = useLink(slot, dynamic && !still, color ?? style?.background);
  const enter = useEnter();
  const linked = useLinked();
  if (!link || !color) return <motion.div aria-hidden data-slot={slot} {...rest} {...(link ? linked(link, order, role, kind, style) : { ...enter(order, role, kind), style })} />;
  return (
    <motion.div aria-hidden {...rest} {...linked(link, order, role, kind, { position: "relative", ...style, border: undefined, background: color })}>
      <motion.div
        className="absolute" initial={link.kept ? { opacity: 0, scale: 0.3 } : false} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.25, delay: 0.55, ease: EASE_OUT }}
        style={{ inset: thick, borderRadius: style?.borderRadius, background: style?.background }}
      />
    </motion.div>
  );
}

/**
 * Lugar de uma linha de texto na sequência: o cartão do slide anterior encolhe
 * até ela e se desfaz; na volta, o cartão nasce dela. Parada, não aparece.
 */
export function Trace({ slot }: { slot?: string }) {
  const { skin, still, dynamic } = useDeck();
  const link = useLink(slot, dynamic && !still);
  const measured = useMeasured();
  if (!link) return null;
  return (
    <motion.div
      aria-hidden className="absolute" layoutId={link.id} layoutDependency={link.slide}
      initial={{ opacity: link.paint ? 1 : 0 }} animate={{ opacity: 0 }} transition={{ duration: 0.3, delay: 0.4, ease: "easeOut", layout: MOVE }}
      style={measured({ inset: 0, zIndex: -1, background: link.paint, borderRadius: u(skin.radius) })}
    />
  );
}

/** Para quem desenha a própria forma (a foto): as mesmas regras do Piece. */
export function useSlot(slot?: string) {
  const { p, still, dynamic } = useDeck();
  const link = useLink(slot, dynamic && !still, p.surface);
  const enter = useEnter();
  const linked = useLinked();
  return { link, place: (order: number, role: ElementRole, kind: Kind, style: MotionStyle) => (link ? linked(link, order, role, kind, style) : { ...enter(order, role, kind), style }) };
}

/** Texto montado à mão dentro de um bloco: entra com ele e, no modo dinâmico, depois da forma. */
export function Shown({ order, children, ...rest }: { order: number; children: ReactNode; "data-t"?: string; "data-title"?: string; className?: string; style?: CSSProperties }) {
  const reveal = useContext(RevealContext);
  const enter = useEnter();
  return reveal === null ? <span {...rest}>{children}</span> : <motion.span {...rest} {...enter(order, "stat", "fade")}>{children}</motion.span>;
}

/** Sinal dentro de um bloco (ícone, número): no modo dinâmico aparece com o texto dele. */
export function Mark({ children }: { children: ReactNode }) {
  const order = useContext(RevealContext);
  const enter = useEnter();
  if (order === null || !children) return <>{children}</>;
  return <motion.span {...enter(order, "mark", "fade")} className="flex flex-shrink-0">{children}</motion.span>;
}

const widthOf = (border: unknown) => lineOf(border)?.[1] ?? "0px";

interface BlockProps extends Omit<HTMLMotionProps<"div">, "children" | "style"> {
  slot?: string;
  order: number;
  role?: ElementRole;
  kind?: Kind;
  style?: CSSProperties;
  /** Desenho no lugar do retângulo de cor (faixa, fatia). */
  art?: ReactNode;
  children?: ReactNode;
}

/** Bloco com texto dentro: cartão, indicador, painel. */
export function Block({ slot, order, role = "card", kind = "rise", style = {}, art, className = "", children, ...rest }: BlockProps) {
  const { still, dynamic } = useDeck();
  const link = useLink(slot, dynamic && !still, style.background);
  const enter = useEnter();
  const linked = useLinked();
  if (!link) return <motion.div data-slot={slot} {...enter(order, role, kind)} className={className} {...rest} style={style as MotionStyle}>{art}{children}</motion.div>;
  const { background, borderRadius, border, borderTop, boxShadow, transformOrigin, ...layout } = style;
  const side = `calc(${widthOf(border)} * -1)`, top = `calc(${widthOf(borderTop ?? border)} * -1)`;
  // Cortar aqui esconderia a forma enquanto ela está maior que o lugar dela.
  const box = className.replace(/\boverflow-hidden\b/, "");
  return (
    <div
      {...(rest as Record<string, unknown>)} className={/\b(absolute|relative)\b/.test(box) || layout.position ? box : `${box} relative`}
      style={{ ...layout, isolation: "isolate", ...(border ? { border } : {}), ...(borderTop ? { borderTop } : {}), ...(border || borderTop ? { borderColor: "transparent" } : {}) }}
    >
      <motion.div
        aria-hidden className="absolute"
        {...linked(link, order, role, kind, { background, borderRadius, transformOrigin, ...(border ? { border } : {}), ...(borderTop ? { borderTop } : {}), boxShadow, zIndex: -1, inset: `${top} ${side} ${side}` } as MotionStyle)}
      >
        {art}
      </motion.div>
      <RevealContext.Provider value={order + 1}>{children}</RevealContext.Provider>
    </div>
  );
}

interface GroundProps extends Omit<HTMLMotionProps<"div">, "children" | "style"> {
  fill: string;
  /** Da cor do fundo do slide: ninguém o vê, e a forma que herdasse o lugar dele sumiria. */
  flat?: boolean;
  /** Com ordem, o bloco entra animado; sem, já está lá (fundo do slide). */
  order?: number;
  role?: ElementRole;
  kind?: Kind;
  style?: CSSProperties;
  children?: ReactNode;
}

/** Bloco de cor cheia: dentro dele, texto, marcador e fio já saem legíveis sobre `fill`. */
export function Ground({ fill, flat, order, role = "card", kind, style, children, ...rest }: GroundProps) {
  const deck = useDeck();
  const inner = useMemo<Deck>(() => {
    const p = paletteOn(fill, deck.p);
    return { ...deck, p, skin: { ...deck.skin, title: { ...deck.skin.title, color: p.ink } } };
  }, [deck, fill]);
  const css = { background: fill, color: inner.p.ink, ...style };
  const content = <DeckProvider value={inner}>{children}</DeckProvider>;
  if (flat) return <div {...(rest as Record<string, unknown>)} style={css}>{content}</div>;
  if (order === undefined && (deck.still || !deck.dynamic)) return <motion.div data-slot="panel" {...rest} style={css as MotionStyle}>{content}</motion.div>;
  return <Block slot="panel" order={order ?? 0} role={role} kind={kind ?? (order === undefined ? "fade" : undefined)} {...rest} style={css}>{content}</Block>;
}

/** Traço de SVG que se desenha. */
export function useDraw() {
  const { still, skin } = useDeck();
  const arrival = useArrival();
  return (order: number, duration = 0.8) => {
    if (still) return {};
    const delay = delayOf(order, skin.energy) + (order >= 2 ? arrival : 0);
    return {
      initial: { pathLength: 0, opacity: 0 },
      animate: { pathLength: 1, opacity: 1 },
      transition: { duration, delay, ease: EASE_OUT, opacity: { duration: 0.1, delay } },
    };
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
  const reveal = useContext(RevealContext);
  // Fonte larga diminui, miúda cresce; o piso continua o mesmo.
  const px = face === "display" ? Math.max(Math.min(size, floor ?? 26), size * (skin.title.scale ?? 1)) : size;
  const css: CSSProperties = {
    fontSize: fs(px, floor), color, fontWeight: face === "display" ? skin.strong : weight, fontFamily: skin[face], lineHeight: 1.4, letterSpacing: "normal", margin: 0, ...style,
  };
  const small = floor !== undefined && floor < 26 ? "" : undefined;
  const turn = order ?? reveal;
  if (turn === null) {
    const Tag = as;
    return <Tag data-t="" className={className} style={css} data-small={small}>{children}</Tag>;
  }
  const Tag = motion[as] as typeof motion.p;
  return <Tag data-t="" className={className} style={css} data-small={small} {...enter(turn, role, order === undefined ? "fade" : kind)}>{children}</Tag>;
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

/** O que viaja com texto passa por cima das formas, e não por trás delas. */
const ABOVE: CSSProperties = { position: "relative", zIndex: 1 };

/** Título do slide: o elemento que viaja de um slide para o outro no modo dinâmico. */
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
        ...(active ? ABOVE : {}), ...skin.title.style, ...style,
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
  // A contagem começa quando o número aparece, e não antes.
  const shown = useAnimatedNumber(parsed?.num ?? 0, 900 + skin.energy * 100, !still && !!parsed, delayOf(order, skin.energy) * 1000);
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
        color: color ?? p.accentText, whiteSpace: "nowrap", fontSize: `calc(${u(px)} * var(--title, 1) * var(--fit, 1))`, ...(active ? ABOVE : {}), ...style,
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
